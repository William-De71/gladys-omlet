// The traps of the Gladys core that the fake Gladys does not catch
// (community feedback, thread 11005): a device is only polled with
// should_poll AND poll_frequency, every feature needs min / max / read_only /
// has_feedback, a wrong category / type pair shows no icon nor label, a unit
// outside its category is refused, and a single invalid field rejects the
// whole discovery batch.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';

import { parseDevices } from '../src/omlet.js';
import { buildDevice, buildStates, isPublishable, deviceName } from '../src/device.js';
import { LANGUAGES } from '../src/i18n.js';
import { DEVICES, variant, fakeGladys } from './helpers/fixtures.js';

const models = parseDevices(DEVICES, 'Europe/Paris');
const [DOOR, FAN, FEEDER] = models;
const devices = (language) => models.map((model) => buildDevice(fakeGladys, model, language));
const keysOf = (model) =>
  buildDevice(fakeGladys, model).features.map((f) => f.external_id.split(':').pop());
const statesOf = (model, language = 'en') =>
  Object.fromEntries(
    buildStates(fakeGladys, model, language).map((s) => [
      s.device_feature_external_id.split(':').pop(),
      s.text ?? s.state,
    ]),
  );

// DEVICE_FEATURE_UNITS_BY_CATEGORY of the Gladys core (server/utils/
// constants.js); the categories absent from it carry no unit. The light
// sensor accepts lux only: the Omlet 0-100 scale goes without a unit.
const UNITS_OF = {
  [CATEGORIES.TEMPERATURE_SENSOR]: [UNITS.CELSIUS, UNITS.FAHRENHEIT, UNITS.KELVIN],
  [CATEGORIES.HUMIDITY_SENSOR]: [UNITS.PERCENT],
  [CATEGORIES.BATTERY]: [UNITS.PERCENT],
  [CATEGORIES.LEVEL_SENSOR]: [UNITS.PERCENT],
};
const PAIRS = [
  [CATEGORIES.SHUTTER, TYPES.SHUTTER.STATE],
  [CATEGORIES.OPENING_SENSOR, TYPES.SENSOR.BINARY],
  [CATEGORIES.TEXT, TYPES.TEXT.TEXT],
  [CATEGORIES.LIGHT_SENSOR, TYPES.SENSOR.INTEGER],
  [CATEGORIES.LIGHT, TYPES.LIGHT.BINARY],
  [CATEGORIES.LEVEL_SENSOR, TYPES.LEVEL_SENSOR.LIQUID_LEVEL_PERCENT],
  [CATEGORIES.SWITCH, TYPES.SWITCH.BINARY],
  [CATEGORIES.TEMPERATURE_SENSOR, TYPES.SENSOR.DECIMAL],
  [CATEGORIES.HUMIDITY_SENSOR, TYPES.SENSOR.DECIMAL],
  [CATEGORIES.BATTERY, TYPES.BATTERY.INTEGER],
];
const WRITABLE = ['door', 'light', 'feeder', 'fan'];

test('devices are never polled by Gladys: the integration has its own clock', () => {
  for (const device of devices('en')) {
    assert.equal(device.should_poll, false, device.external_id);
    assert.equal(device.poll_frequency, undefined);
  }
});

test('every feature carries min, max, read_only and has_feedback, in every language', () => {
  for (const language of LANGUAGES) {
    for (const device of devices(language)) {
      for (const feature of device.features) {
        for (const key of ['min', 'max']) {
          assert.equal(typeof feature[key], 'number', `${feature.external_id}.${key}`);
        }
        assert.ok(feature.min <= feature.max, feature.external_id);
        const key = feature.external_id.split(':').pop();
        assert.equal(feature.read_only, !WRITABLE.includes(key), feature.external_id);
        assert.equal(feature.has_feedback, WRITABLE.includes(key), feature.external_id);
        assert.ok(feature.name, feature.external_id);
        for (const field of ['present', 'value', 'key']) assert.equal(feature[field], undefined);
      }
    }
  }
});

test('every category / type pair is a known one, every unit belongs to its category', () => {
  for (const device of devices('en')) {
    for (const feature of device.features) {
      assert.ok(
        PAIRS.some(([category, type]) => feature.category === category && feature.type === type),
        `${feature.external_id}: ${feature.category} / ${feature.type}`,
      );
      if (UNITS_OF[feature.category]) {
        assert.ok(UNITS_OF[feature.category].includes(feature.unit), feature.external_id);
      } else {
        assert.equal(feature.unit, undefined, feature.external_id);
      }
    }
  }
});

test('the features follow the device: door with its light, fan, feeder', () => {
  assert.deepEqual(keysOf(DOOR), [
    'door',
    'door_closed',
    'door_state',
    'door_fault',
    'light_level',
    'light',
    'battery',
  ]);
  assert.deepEqual(keysOf(FAN), ['fan', 'temperature', 'humidity', 'battery']);
  assert.deepEqual(keysOf(FEEDER), [
    'feeder',
    'feeder_closed',
    'feed_level',
    'feeder_fault',
    'battery',
  ]);
  const [noLight] = parseDevices(
    variant(([door]) => {
      delete door.state.light;
      delete door.state.general.batteryLevel;
    }),
  );
  assert.deepEqual(keysOf(noLight), [
    'door',
    'door_closed',
    'door_state',
    'door_fault',
    'light_level',
  ]);
  assert.equal(isPublishable(parseDevices([{ deviceId: 'x', deviceType: 'Hub' }])[0]), false);
});

test('the states: cover, opening sensor, texts in the language, levels', () => {
  assert.deepEqual(statesOf(DOOR, 'fr'), {
    door: 1,
    door_closed: 0,
    door_state: 'Ouverte',
    door_fault: 'Aucun',
    light_level: 42,
    light: 0,
    battery: 83,
  });
  assert.deepEqual(statesOf(FAN), { fan: 0, temperature: 21.5, humidity: 68, battery: 64 });
  assert.deepEqual(statesOf(FEEDER, 'de'), {
    feeder: -1,
    feeder_closed: 1,
    feed_level: 46,
    feeder_fault: 'Keiner',
    battery: 55,
  });
  const [moving] = parseDevices(variant(([door]) => (door.state.door.state = 'closepending')));
  const states = statesOf(moving, 'es');
  assert.equal(states.door, -1);
  assert.equal(states.door_closed, undefined, 'not closed yet');
  assert.equal(states.door_state, 'Cierre pendiente');
  const [odd] = parseDevices(variant(([door]) => (door.state.door.state = 'jammed')));
  assert.equal(statesOf(odd).door_state, 'jammed', 'an unknown state is shown as is');
});

test('external ids come from the serial, never from the name', () => {
  const [door] = devices('en');
  assert.equal(door.external_id, 'ext:test-integration:device:OMSD-000123');
  const [renamed] = parseDevices(variant(([d]) => (d.name = 'Hen house')));
  assert.equal(buildDevice(fakeGladys, renamed).external_id, door.external_id);
  assert.equal(buildDevice(fakeGladys, renamed).name, 'Hen house');
  assert.equal(deviceName(FEEDER), 'Omlet Smart No Waste Feeder', 'no name: the product');
  const [odd] = parseDevices([{ ...DEVICES[0], deviceSerial: 'A:B/C' }]);
  assert.equal(buildDevice(fakeGladys, odd).external_id, 'ext:test-integration:device:A%3AB%2FC');
});

test('the whole Discovery batch and the states are accepted by the fake Gladys', async () => {
  for (const language of LANGUAGES) {
    const gladys = createFakeGladys();
    await gladys.connect();
    await gladys.publishDiscoveredDevices(models.map((m) => buildDevice(gladys, m, language)));
    assert.equal(gladys.fake.discoveredDevices.length, 3);
    await gladys.publishStates(models.flatMap((m) => buildStates(gladys, m, language)));
    assert.equal(gladys.fake.requests.filter((r) => r.status >= 400).length, 0);
    await gladys.disconnect();
  }
});
