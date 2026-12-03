// Scene triggers: transitions only, never a door move Gladys asked for,
// thresholds crossed once, flat event data.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseDevice } from '../src/omlet.js';
import { detectEvents, snapshotOf, TRIGGERS } from '../src/events.js';
import { DOOR, FEEDER } from './helpers/fixtures.js';

const context = (extra = {}) => ({
  device: 'ext:test-integration:device:OMSD-000123',
  name: 'Coop door',
  batteryLow: 20,
  feedLow: 20,
  isExpected: () => false,
  ...extra,
});
const door = (change = () => {}) => {
  const raw = JSON.parse(JSON.stringify(DOOR));
  change(raw);
  return parseDevice(raw);
};
const keys = (result) => result.events.map((event) => event.key);

test('the first reading sets the baseline only', () => {
  const result = detectEvents(null, door(), context());
  assert.deepEqual(result.events, []);
  assert.equal(result.snapshot.door, 'open');
});

test('closing then closed fires one "door closed", with the data of the device', () => {
  let snapshot = snapshotOf(door());
  const closing = detectEvents(
    snapshot,
    door((d) => (d.state.door.state = 'closing')),
    context(),
  );
  assert.deepEqual(closing.events, []);
  assert.equal(closing.snapshot.door, 'open', 'a move in between keeps the last final state');
  snapshot = closing.snapshot;
  const closed = detectEvents(
    snapshot,
    door((d) => (d.state.door.state = 'closed')),
    context(),
  );
  assert.deepEqual(closed.events, [
    {
      key: TRIGGERS.DOOR_CLOSED,
      data: {
        device: 'ext:test-integration:device:OMSD-000123',
        device_name: 'Coop door',
        battery: 83,
        part: 'door',
        light_level: 42,
      },
    },
  ]);
  const again = detectEvents(
    closed.snapshot,
    door((d) => (d.state.door.state = 'closed')),
    context(),
  );
  assert.deepEqual(again.events, [], 'nothing twice');
  const opened = detectEvents(closed.snapshot, door(), context());
  assert.deepEqual(keys(opened), [TRIGGERS.DOOR_OPENED]);
});

test('a move Gladys asked for never fires', () => {
  const snapshot = snapshotOf(door());
  const result = detectEvents(
    snapshot,
    door((d) => (d.state.door.state = 'closed')),
    context({ isExpected: (part, state) => part === 'door' && state === 'closed' }),
  );
  assert.deepEqual(result.events, []);
  assert.equal(result.snapshot.door, 'closed', 'the baseline moves on');
});

test('the feeder: same triggers with part "feeder", feed low once', () => {
  const feeder = (change = () => {}) => {
    const raw = JSON.parse(JSON.stringify(FEEDER));
    change(raw);
    return parseDevice(raw);
  };
  const snapshot = snapshotOf(feeder());
  const result = detectEvents(
    snapshot,
    feeder((f) => {
      f.state.feeder.state = 'open';
      f.state.feeder.feedLevel = 15;
    }),
    context(),
  );
  assert.deepEqual(keys(result), [TRIGGERS.DOOR_OPENED, TRIGGERS.FEED_LOW]);
  assert.equal(result.events[0].data.part, 'feeder');
  assert.equal(result.events[1].data.feed_level, 15);
  const lower = detectEvents(
    result.snapshot,
    feeder((f) => (f.state.feeder.feedLevel = 10)),
    context(),
  );
  assert.ok(!keys(lower).includes(TRIGGERS.FEED_LOW), 'already below');
});

test('fault, battery low, offline then online', () => {
  const snapshot = snapshotOf(door());
  const bad = detectEvents(
    snapshot,
    door((d) => {
      d.state.door.fault = 'blocked';
      d.state.general.batteryLevel = 19;
      d.overdueConnection = true;
    }),
    context(),
  );
  assert.deepEqual(keys(bad), [TRIGGERS.DOOR_FAULT, TRIGGERS.BATTERY_LOW, TRIGGERS.DEVICE_OFFLINE]);
  assert.equal(bad.events[0].data.fault, 'blocked');
  const back = detectEvents(
    bad.snapshot,
    door((d) => (d.state.general.batteryLevel = 18)),
    context(),
  );
  assert.deepEqual(keys(back), [TRIGGERS.DEVICE_ONLINE]);
});

test('event data: flat scalars, 30 keys at most', () => {
  const snapshot = snapshotOf(door());
  const result = detectEvents(
    snapshot,
    door((d) => {
      d.state.door.state = 'closed';
      d.state.door.fault = 'crush';
      d.state.general.batteryLevel = 5;
      d.state.connectivity.connected = false;
    }),
    context(),
  );
  assert.equal(result.events.length, 4);
  for (const { data } of result.events) {
    assert.ok(Object.keys(data).length <= 30);
    for (const value of Object.values(data)) {
      assert.ok(value === null || ['string', 'number', 'boolean'].includes(typeof value));
    }
  }
});
