// -----------------------------------------------------------------------------
// Made-up Omlet answers, shaped like the official OpenAPI document
// (https://smart.omlet.com/developers/api-yaml: Device, State, Configuration,
// Action) for the coop door, and like what the cloud returns for the fan and
// the feeder (state.fan, state.feeder, deviceSerial, connectivity.connected,
// overdueConnection). Never a real account.
// -----------------------------------------------------------------------------

import { createOmletApi } from '../../src/omlet-api.js';

const T0 = Date.parse('2026-12-03T17:10:00Z');

const actions = (id, names) =>
  names.map((name) => ({
    name,
    description: `${name} action`,
    value: name,
    url: `/device/${id}/action/${name}`,
  }));

const DOOR = {
  deviceId: 'NsAKflxaCkDLkiO9',
  deviceSerial: 'OMSD-000123',
  name: 'Coop door',
  deviceType: 'Autodoor',
  state: {
    general: {
      firmwareVersionCurrent: '1.4.2',
      batteryLevel: 83,
      powerSource: 'internal',
      uptime: 3600,
    },
    connectivity: { ssid: 'Garden', wifiStrength: '-61', connected: true },
    door: {
      state: 'open',
      lastOpenTime: '2026-12-03 08:02',
      lastCloseTime: '2026-12-02 17:21',
      fault: 'none',
      lightLevel: 42,
    },
    light: { state: 'off' },
  },
  configuration: {
    general: {
      overnightSleepEnable: true,
      overnightSleepStart: '22:00',
      overnightSleepEnd: '06:00',
    },
    door: {
      doorType: 'sliding',
      openMode: 'light',
      openLightLevel: 15,
      openDelay: 10,
      openTime: '08:30',
      closeMode: 'time',
      closeTime: '17:45',
      closeLightLevel: 8,
      closeDelay: 10,
    },
    light: { mode: 'manual', maxOnTime: 30 },
  },
  overdueConnection: false,
  actions: actions('NsAKflxaCkDLkiO9', [
    'open',
    'close',
    'stop',
    'on',
    'off',
    'restart',
    'calibrate',
    'factory_reset',
  ]),
};

const FAN = {
  deviceId: 'Fn7tQ2bWm1RkPz0a',
  deviceSerial: 'OMSF-000456',
  name: 'Coop fan',
  deviceType: 'Fan',
  state: {
    general: { batteryLevel: 64, powerSource: 'external' },
    connectivity: { connected: true },
    fan: { state: 'off', temperature: 21.5, humidity: 68 },
  },
  configuration: { fan: { mode: 'manual' } },
  actions: actions('Fn7tQ2bWm1RkPz0a', ['on', 'off', 'boost', 'restart']),
};

const FEEDER = {
  deviceId: 'Fd3cR9kLp2XyVb7e',
  deviceSerial: 'OMSN-000789',
  name: '',
  deviceType: 'Feeder',
  state: {
    general: { batteryLevel: 55 },
    connectivity: { connected: true },
    feeder: { state: 'closed', fault: 'none', feedLevel: 46, lightLevel: 10 },
  },
  actions: actions('Fd3cR9kLp2XyVb7e', ['open', 'close', 'stop']),
};

const DEVICES = [DOOR, FAN, FEEDER];

/**
 * @description A deep copy of the device list, changed by a function.
 * @param {Function} [change] - `([door, fan, feeder]) => void`.
 * @returns {object[]} The copy.
 */
function variant(change = () => {}) {
  const copy = JSON.parse(JSON.stringify(DEVICES));
  change(copy);
  return copy;
}

/**
 * @description A fake Omlet API (no network): the devices it serves, the
 * actions and configurations it receives, an error to throw once.
 * @param {object[]} [devices] - The devices.
 * @returns {object} The fake API.
 */
function fakeApi(devices = DEVICES) {
  const fake = {
    devices: JSON.parse(JSON.stringify(devices)),
    calls: [],
    actions: [],
    configurations: [],
    key: '',
    failNext: null,
    setKey(value) {
      fake.key = value ?? '';
    },
    hasKey: () => Boolean(fake.key),
    async whoami() {
      fake.calls.push('whoami');
      fake.throwIfAsked();
      return { firstName: 'Barbara', lastName: 'Hutch' };
    },
    async getDevices() {
      fake.calls.push('getDevices');
      fake.throwIfAsked();
      return JSON.parse(JSON.stringify(fake.devices));
    },
    async performAction(url) {
      fake.calls.push('performAction');
      fake.throwIfAsked();
      fake.actions.push(url);
    },
    async updateConfiguration(deviceId, patch) {
      fake.calls.push('updateConfiguration');
      fake.throwIfAsked();
      fake.configurations.push({ deviceId, patch });
    },
    requestsLastHour: () => fake.calls.length,
    throwIfAsked() {
      if (fake.failNext) {
        const error = fake.failNext;
        fake.failNext = null;
        throw error;
      }
    },
  };
  return fake;
}

/**
 * @description A fake `fetch` answering from a handler.
 * @param {Function} handler - `(url, init, n) => { status, body }`.
 * @returns {Function & { requests: object[] }} The fetch.
 */
function fakeFetch(handler) {
  const requests = [];
  const impl = async (url, init = {}) => {
    requests.push({ url, ...init });
    const answer = await handler(url, init, requests.length);
    const text =
      answer.body === undefined
        ? ''
        : typeof answer.body === 'string'
          ? answer.body
          : JSON.stringify(answer.body);
    return { status: answer.status ?? 200, text: async () => text };
  };
  impl.requests = requests;
  return impl;
}

/**
 * @description A real API client on a fake fetch and a fake clock.
 * @param {Function} handler - The fetch handler.
 * @returns {{ api: object, fetch: Function, clock: object }} The client.
 */
function apiWithFetch(handler) {
  const clock = { now: 1_800_000_000_000, slept: [] };
  const fetchImpl = fakeFetch(handler);
  const api = createOmletApi({
    fetchImpl,
    now: () => clock.now,
    sleep: async (ms) => {
      clock.slept.push(ms);
      clock.now += ms;
    },
  });
  return { api, fetch: fetchImpl, clock };
}

// Ids of the fake Gladys (selector "test-integration").
const fakeGladys = {
  externalIds: (type, id) => {
    const device = `ext:test-integration:${type}:${id}`;
    return { device, feature: (key) => `${device}:${key}` };
  },
};

export { T0, DOOR, FAN, FEEDER, DEVICES, variant, fakeApi, fakeFetch, apiWithFetch, fakeGladys };
