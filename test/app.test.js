// The whole integration against the fake Gladys of the SDK and a fake Omlet
// API: readings, discovery, states, commands queued by the cloud and their
// follow-up readings, scene triggers and actions, widgets, the Gladys Plus
// webhook, errors, persistence.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { createApp, FOLLOW_UPS_MS, REFUSED_RETRY_MS, MIN_MANUAL_GAP_MS } from '../src/app.js';
import { KeyError, RateLimitError, NetworkError } from '../src/omlet-api.js';
import { T0, DOOR, FAN, FEEDER, fakeApi, variant } from './helpers/fixtures.js';

const CONFIG = { api_key: 'the-key', language: 'en' };
const ext = (raw) => `ext:test-integration:device:${raw.deviceSerial}`;
const feature = (raw, key) => `${ext(raw)}:${key}`;
const WEBHOOKS = {
  available: true,
  webhooks: [{ key: 'events', mode: 'fire_and_forget', url: 'https://plus.example/w/abc/events' }],
};

/**
 * @description A connected integration on a fake clock.
 * @param {object} [options] - Options.
 * @returns {Promise<object>} The handles.
 */
async function start({
  config = CONFIG,
  api = fakeApi(),
  statePath = null,
  created = true,
  devices = [],
  webhooks,
} = {}) {
  const clock = { now: T0 };
  const gladys = createFakeGladys({
    config: { ...config },
    devices,
    ...(webhooks ? { webhooks } : {}),
  });
  const app = createApp(gladys, {
    api,
    now: () => clock.now,
    statePath,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  if (created && devices.length === 0) {
    for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
  }
  const advance = async (ms) => {
    clock.now += ms;
    await app.tick();
  };
  const device = (raw) => gladys.fake.devices.find((d) => d.external_id === ext(raw));
  const featureOf = (raw, key) =>
    device(raw).features.find((f) => f.external_id === feature(raw, key));
  const state = (raw, key) => gladys.fake.lastState(feature(raw, key));
  return { gladys, app, api, clock, advance, device, featureOf, state };
}

test('without a key: nothing is requested, the configuration says what to do', async () => {
  const { gladys, api } = await start({ config: {} });
  assert.deepEqual(api.calls, []);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /console développeur Omlet/);
  assert.deepEqual(gladys.fake.discoveredDevices, []);
});

test('one request reads every device, the devices are offered, the states published', async () => {
  const { gladys, api, state } = await start();
  assert.deepEqual(api.calls, ['getDevices']);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => [d.name, d.features.length]),
    [
      ['Coop door', 7],
      ['Coop fan', 4],
      ['Omlet Smart No Waste Feeder', 5],
    ],
  );
  assert.equal(state(DOOR, 'door'), 1);
  assert.equal(state(DOOR, 'door_closed'), 0);
  assert.equal(state(DOOR, 'door_state'), 'Open');
  assert.equal(state(FAN, 'temperature'), 21.5);
  assert.equal(state(FEEDER, 'feed_level'), 46);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.match(gladys.fake.connectionStatus.message.en, /3 Omlet device\(s\), 1 door\(s\) open/);
});

test('the clock reads again at the interval, never before', async () => {
  const { api, advance } = await start({ config: { ...CONFIG, refresh_minutes: '10' } });
  await advance(9 * 60 * 1000);
  assert.equal(api.calls.length, 1);
  await advance(60 * 1000);
  assert.equal(api.calls.length, 2);
});

test('closing the door: queued at once, "on its way", follow-up readings show the result', async () => {
  const { gladys, api, advance, device, featureOf, state } = await start();
  const ack = await gladys.fake.setValue(device(DOOR), featureOf(DOOR, 'door'), -1);
  assert.equal(ack.success, true);
  assert.deepEqual(api.actions, ['/device/NsAKflxaCkDLkiO9/action/close']);
  const widget = await gladys.fake.widgetGet('coop', { language: 'en' });
  const row = widget.data.content.components.find((c) => c.type === 'card-list').items[0];
  assert.equal(row.badge.text, 'On its way');
  // The door checks in: the next follow-up reading sees it closed, and no
  // "door closed" trigger fires (Gladys asked for it).
  api.devices = variant(([d]) => {
    d.state.door.state = 'closed';
    d.state.door.lastCloseTime = '2026-12-03 18:12';
  });
  await advance(FOLLOW_UPS_MS[0]);
  assert.equal(api.calls.filter((c) => c === 'getDevices').length, 2, 'the 30 s follow-up');
  assert.equal(state(DOOR, 'door'), -1);
  assert.equal(state(DOOR, 'door_closed'), 1);
  assert.deepEqual(gladys.fake.sceneEvents, []);
  const after = await gladys.fake.widgetGet('coop', { language: 'en' });
  assert.equal(
    after.data.content.components.find((c) => c.type === 'card-list').items[0].badge.text,
    'Closed',
  );
});

test('light and fan: on / off through their advertised actions; read-only features refused', async () => {
  const { gladys, api, device, featureOf } = await start();
  await gladys.fake.setValue(device(DOOR), featureOf(DOOR, 'light'), 1);
  await gladys.fake.setValue(device(FAN), featureOf(FAN, 'fan'), 0);
  await gladys.fake.setValue(device(FEEDER), featureOf(FEEDER, 'feeder'), 0);
  assert.deepEqual(api.actions, [
    '/device/NsAKflxaCkDLkiO9/action/on',
    '/device/Fn7tQ2bWm1RkPz0a/action/off',
    '/device/Fd3cR9kLp2XyVb7e/action/stop',
  ]);
  const refused = await gladys.fake.setValue(device(DOOR), featureOf(DOOR, 'battery'), 50);
  assert.equal(refused.success, false);
});

test('scene triggers: the schedule of the door fires, once per transition', async () => {
  const { gladys, api, advance } = await start();
  api.devices = variant(([d]) => (d.state.door.state = 'closing'));
  await advance(5 * 60 * 1000);
  assert.deepEqual(gladys.fake.sceneEvents, []);
  api.devices = variant(([d]) => (d.state.door.state = 'closed'));
  await advance(5 * 60 * 1000);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => [e.key, e.data.device, e.data.part]),
    [['door_closed', ext(DOOR), 'door']],
  );
  await advance(5 * 60 * 1000);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'nothing twice');
});

test('no trigger for a device the user did not add', async () => {
  const { gladys, api, advance } = await start({ created: false });
  api.devices = variant(([d]) => (d.state.door.state = 'closed'));
  await advance(5 * 60 * 1000);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('scene action run_action: a safe action only, through the advertised URL', async () => {
  const { gladys, api } = await start();
  const ok = await gladys.fake.sceneAction('run_action', { device: ext(FAN), action: 'boost' });
  assert.deepEqual(ok.data.outputs, { device_name: 'Coop fan', action: 'boost' });
  assert.deepEqual(api.actions, ['/device/Fn7tQ2bWm1RkPz0a/action/boost']);
  const destructive = await gladys.fake.sceneAction('run_action', {
    device: ext(DOOR),
    action: 'factory_reset',
  });
  assert.equal(destructive.success, false);
  const missing = await gladys.fake.sceneAction('run_action', {
    device: ext(FEEDER),
    action: 'on',
  });
  assert.equal(missing.success, false, 'the feeder has no light');
  assert.match(missing.error, /available: open, close, stop/);
  assert.equal(api.actions.length, 1);
});

test('scene action set_schedule: only the given fields, checked, sent as a patch', async () => {
  const { gladys, api } = await start();
  const result = await gladys.fake.sceneAction('set_schedule', {
    device: ext(DOOR),
    open_mode: 'keep',
    close_mode: 'time',
    close_time: '18:5',
  });
  assert.equal(result.success, false, '18:5 is not a time');
  const ok = await gladys.fake.sceneAction('set_schedule', {
    device: ext(DOOR),
    open_mode: 'keep',
    close_mode: 'time',
    close_time: '18:05',
  });
  assert.deepEqual(ok.data.outputs, {
    open_mode: 'light',
    open_time: '08:30',
    close_mode: 'time',
    close_time: '18:05',
  });
  assert.deepEqual(api.configurations, [
    { deviceId: 'NsAKflxaCkDLkiO9', patch: { door: { closeMode: 'time', closeTime: '18:05' } } },
  ]);
  const nothing = await gladys.fake.sceneAction('set_schedule', { device: ext(DOOR) });
  assert.equal(nothing.success, false);
  const fan = await gladys.fake.sceneAction('set_schedule', {
    device: ext(FAN),
    open_time: '07:00',
  });
  assert.equal(fan.success, false, 'a fan has no door schedule');
});

test('scene action refresh, and the "Test the connection" button', async () => {
  const { gladys, api, clock } = await start();
  clock.now += MIN_MANUAL_GAP_MS;
  const result = await gladys.fake.sceneAction('refresh', {});
  assert.deepEqual(result.data.outputs, { devices: 3, doors_open: 1, lowest_battery: 55 });
  assert.equal(api.calls.filter((c) => c === 'getDevices').length, 2);
  const test = await gladys.fake.action('test_connection', {});
  assert.match(
    test.data.message.en,
    /^Connected as Barbara Hutch\. 3 device\(s\): Coop door \(Open, 7 features\)/,
  );
  assert.match(test.data.message.fr, /Coop fan \(éteint, 4 fonctionnalités\)/);
});

test('widget buttons: "Close" closes every door shown, the toast tells the delay', async () => {
  const { gladys, api } = await start();
  const toast = await gladys.fake.widgetAction('coop', 'close_all', {}, { settings: {} });
  assert.match(toast.data.message.en, /Closing sent to 2 door\(s\)/);
  assert.deepEqual(api.actions, [
    '/device/NsAKflxaCkDLkiO9/action/close',
    '/device/Fd3cR9kLp2XyVb7e/action/close',
  ]);
  const one = await gladys.fake.widgetAction(
    'coop',
    'open_all',
    {},
    {
      settings: { devices: [ext(FEEDER)] },
    },
  );
  assert.match(one.data.message.fr, /Ouverture envoyée à 1 trappe/);
  const none = await gladys.fake.widgetAction(
    'coop',
    'open_all',
    {},
    {
      settings: { devices: [ext(FAN)] },
    },
  );
  assert.match(none.data.message.en, /No door/);
});

test('a refused key: the status says so, retried after 30 min or a new key', async () => {
  const api = fakeApi();
  api.failNext = new KeyError('REFUSED');
  const { gladys, advance } = await start({ api });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /refuses the API key/);
  await advance(10 * 60 * 1000);
  assert.deepEqual(api.calls, ['getDevices'], 'not before 30 min');
  await advance(REFUSED_RETRY_MS);
  assert.equal(api.calls.length, 2);
  await gladys.fake.configUpdated({ ...CONFIG, api_key: 'new-key' });
  assert.equal(api.calls.length, 3, 'a new key is tried at once');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('429: the readings slow down; an unreachable API: an error status, next reading retries', async () => {
  const api = fakeApi();
  api.failNext = new RateLimitError(5 * 60 * 1000);
  const { gladys, advance } = await start({ api });
  assert.match(gladys.fake.connectionStatus.message.en, /slow down/);
  await advance(5 * 60 * 1000);
  assert.equal(api.calls.length, 1, 'paused 10 min: twice the interval');
  await advance(5 * 60 * 1000);
  assert.equal(api.calls.length, 2);
  api.failNext = new NetworkError('ENOTFOUND');
  await advance(5 * 60 * 1000);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.en, /does not answer/);
  await advance(5 * 60 * 1000);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('Gladys Plus webhook: an event only brings the reading forward, never a state', async () => {
  const { gladys, api, clock } = await start({ webhooks: WEBHOOKS });
  const before = await gladys.fake.widgetGet('status', { language: 'en' });
  const row = (content) =>
    content.data.content.components.find((c) => c.type === 'status').items[3].value;
  assert.equal(row(before), 'waiting');
  api.devices = variant(([d]) => (d.state.door.state = 'closed'));
  clock.now += MIN_MANUAL_GAP_MS;
  // A forged payload claiming "open": ignored, the API says closed.
  await gladys.fake.webhook('events', {
    body: { deviceId: 'NsAKflxaCkDLkiO9', parameterName: 'state', newValue: 'open' },
  });
  assert.equal(api.calls.filter((c) => c === 'getDevices').length, 2);
  assert.equal(gladys.fake.lastState(feature(DOOR, 'door')), -1);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['door_closed'],
  );
  // A burst of events: one reading.
  await gladys.fake.webhook('events', { body: {} });
  await gladys.fake.webhook('events', { body: {} });
  assert.equal(api.calls.filter((c) => c === 'getDevices').length, 2);
  const after = await gladys.fake.widgetGet('status', { language: 'en' });
  assert.equal(row(after), 'just now');
});

test('the language of the configuration names the features and writes the door state', async () => {
  const { gladys, state } = await start({ config: { ...CONFIG, language: 'fr' } });
  assert.deepEqual(gladys.fake.discoveredDevices[0].features.map((f) => f.name).slice(0, 3), [
    'Trappe',
    'Trappe fermée',
    'État de la trappe',
  ]);
  assert.equal(state(DOOR, 'door_state'), 'Ouverte');
});

test('the state survives a restart: no trigger for what was already known, file mode 0600', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omlet-'));
  const statePath = join(dir, 'state.json');
  const first = await start({ statePath });
  const devices = first.gladys.fake.devices;
  await first.gladys.fake.shutdown('SIGTERM');
  assert.equal(statSync(statePath).mode & 0o777, 0o600);
  assert.ok(JSON.parse(readFileSync(statePath, 'utf8')).snapshots['OMSD-000123']);
  // Closed while the integration was down: fires once at the restart.
  const api = fakeApi(variant(([d]) => (d.state.door.state = 'closed')));
  const second = await start({ statePath, devices, api });
  assert.deepEqual(
    second.gladys.fake.sceneEvents.map((e) => e.key),
    ['door_closed'],
  );
});
