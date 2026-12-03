// The data model: tolerant parsing of the devices, door states, dates
// without a zone, the HH:MM times of the schedule.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseDevice,
  parseDevices,
  parseDate,
  coverValue,
  closedValue,
  isOffline,
  parseTime,
  COVER_STATE,
} from '../src/omlet.js';
import { DOOR, FAN, FEEDER, DEVICES, variant } from './helpers/fixtures.js';

test('the coop door: serial as id, state, schedule, light, actions by name', () => {
  const door = parseDevice(DOOR, 'Europe/Paris');
  assert.equal(door.id, 'OMSD-000123');
  assert.equal(door.deviceId, 'NsAKflxaCkDLkiO9');
  assert.equal(door.type, 'autodoor');
  assert.deepEqual([door.door.state, door.door.fault, door.door.lightLevel], ['open', 'none', 42]);
  // "2026-12-03 08:02" in Paris (UTC+1) is 07:02 UTC.
  assert.equal(door.door.lastOpenAt, Date.parse('2026-12-03T07:02:00Z'));
  assert.deepEqual(door.light, { on: false });
  assert.equal(door.fan, null);
  assert.equal(door.feeder, null);
  assert.deepEqual(
    [door.battery, door.powerSource, door.wifiDbm, door.connected, door.overdue],
    [83, 'internal', -61, true, false],
  );
  assert.deepEqual(
    [
      door.schedule.openMode,
      door.schedule.openTime,
      door.schedule.closeMode,
      door.schedule.closeTime,
    ],
    ['light', '08:30', 'time', '17:45'],
  );
  assert.equal(door.actions.get('open').url, '/device/NsAKflxaCkDLkiO9/action/open');
  assert.equal(door.overnightSleep.enabled, true);
});

test('the fan and the feeder: their own sections; no coop light on a fan', () => {
  const fan = parseDevice(FAN);
  assert.deepEqual(
    [fan.fan.on, fan.fan.temperature, fan.fan.humidity, fan.fan.controllable],
    [false, 21.5, 68, true],
  );
  assert.equal(fan.light, null, 'the on / off actions are the fan, not a light');
  const feeder = parseDevice(FEEDER);
  assert.deepEqual([feeder.feeder.state, feeder.feeder.feedLevel], ['closed', 46]);
  assert.equal(feeder.name, null, 'an empty name');
});

test('no light without its on / off actions; boost counts as on', () => {
  const [door, fan] = variant(([d, f]) => {
    d.actions = d.actions.filter((a) => !['on', 'off'].includes(a.name));
    f.state.fan.state = 'boost';
  });
  assert.equal(parseDevice(door).light, null);
  assert.equal(parseDevice(fan).fan.on, true);
});

test('tolerant: no id, no serial, a device being deleted, duplicates, odd values', () => {
  assert.equal(parseDevice({ name: 'x' }), null);
  assert.equal(parseDevice(null), null);
  const withoutSerial = parseDevice({ deviceId: 'abc', deviceType: 'Autodoor' });
  assert.equal(withoutSerial.id, 'abc');
  assert.equal(withoutSerial.door, null);
  const list = variant((devices) => {
    devices[1].deletePending = true;
    devices.push(JSON.parse(JSON.stringify(devices[0])));
    devices[0].state.general.batteryLevel = '120';
    devices[0].state.connectivity.wifiStrength = 'n/a';
  });
  const parsed = parseDevices(list);
  assert.deepEqual(
    parsed.map((d) => d.id),
    ['OMSD-000123', 'OMSN-000789'],
  );
  assert.equal(parsed[0].battery, 100);
  assert.equal(parsed[0].wifiDbm, null);
  assert.deepEqual(parseDevices('nope'), []);
  assert.equal(parseDevices(DEVICES).length, 3);
});

test('door states -> cover value (1, 0, -1) and opening sensor (1 closed, 0 open)', () => {
  const cases = {
    open: [COVER_STATE.OPEN, 0],
    opening: [COVER_STATE.OPEN, null],
    openpending: [COVER_STATE.OPEN, null],
    closed: [COVER_STATE.CLOSE, 1],
    closing: [COVER_STATE.CLOSE, null],
    closepending: [COVER_STATE.CLOSE, null],
    openstopped: [COVER_STATE.STOP, null],
    closestopped: [COVER_STATE.STOP, null],
    stopping: [COVER_STATE.STOP, null],
    calibrating: [null, null],
    unknown: [null, null],
    weird: [null, null],
  };
  for (const [state, [cover, closed]] of Object.entries(cases)) {
    assert.deepEqual([coverValue(state), closedValue(state)], [cover, closed], state);
  }
});

test('dates: local times read in the timezone, across DST, ISO kept', () => {
  assert.equal(parseDate('2026-07-01 08:00', 'Europe/Paris'), Date.parse('2026-07-01T06:00:00Z'));
  assert.equal(parseDate('2026-01-01 08:00', 'Europe/Paris'), Date.parse('2026-01-01T07:00:00Z'));
  assert.equal(parseDate('2023-11-08T09:30:10+00:00'), Date.parse('2023-11-08T09:30:10Z'));
  assert.equal(parseDate('soon'), null);
  assert.equal(parseDate(''), null);
});

test('offline: overdue or not connected; unknown when neither is told', () => {
  assert.equal(isOffline({ overdue: true, connected: true }), true);
  assert.equal(isOffline({ overdue: null, connected: false }), true);
  assert.equal(isOffline({ overdue: false, connected: null }), false);
  assert.equal(isOffline({ overdue: null, connected: null }), null);
});

test('schedule times: HH:MM, padded, seconds dropped, nonsense refused', () => {
  assert.equal(parseTime('7:05'), '07:05');
  assert.equal(parseTime('21:30:00'), '21:30');
  for (const bad of ['25:00', '12:61', 'sunset', '', null]) {
    assert.throws(() => parseTime(bad), RangeError, String(bad));
  }
});
