// -----------------------------------------------------------------------------
// One Gladys device per Omlet device, with the features its state has:
//
//   key            category / type                        unit     writable   when
//   door           shutter / state                        -        yes        coop door (open, close, stop)
//   door_closed    opening-sensor / binary                -        no         coop door (1 closed, 0 open)
//   door_state     text / text                            -        no         coop door (opening, waiting…)
//   door_fault     text / text                            -        no         coop door (none, blocked…)
//   light_level    light-sensor / integer                 -        no         coop door (0-100, no unit)
//   light          light / binary                         -        yes        Coop Light attached
//   feeder         shutter / state                        -        yes        feeder (open, close, stop)
//   feeder_closed  opening-sensor / binary                -        no         feeder
//   feed_level     level-sensor / liquid-level-percent    percent  no         feeder
//   feeder_fault   text / text                            -        no         feeder
//   fan            switch / binary                        -        yes        coop fan
//   temperature    temperature-sensor / decimal           celsius  no         coop fan
//   humidity       humidity-sensor / decimal              percent  no         coop fan
//   battery        battery / integer                      percent  no         a battery level is reported
//
// The light level of the door is Omlet's own 0-100 scale, not lux: Gladys
// only accepts lux for a light sensor, so the feature has no unit.
// The text features are written in the language of the configuration.
//
// The feature keys, categories, types, units and bounds are forever (the
// Discovery "Update" button compares them): see test/structure.test.js.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES as CATEGORIES,
  DEVICE_FEATURE_TYPES as TYPES,
  DEVICE_FEATURE_UNITS as UNITS,
} from '@gladysassistant/integration-sdk';
import { COVER_STATE, coverValue, closedValue } from './omlet.js';
import { t } from './i18n.js';

const DEVICE_TYPE = 'device';

const writable = { read_only: false, has_feedback: true };
const readOnly = { read_only: true, has_feedback: false };
const text = { category: CATEGORIES.TEXT, type: TYPES.TEXT.TEXT, min: 0, max: 0, ...readOnly };

/**
 * @description A door state in words ("Opening", "Waiting to close").
 * @param {string|null} state - The door state.
 * @param {string} language - The language.
 * @returns {string|null} The text.
 */
function doorStateText(state, language) {
  if (!state) return null;
  const key = `door_${state}`;
  const value = t(key, language);
  return value === key ? state : value;
}

/**
 * @description A door fault in words ("None", "Blocked").
 * @param {string|null} fault - The fault.
 * @param {string} language - The language.
 * @returns {string|null} The text.
 */
function faultText(fault, language) {
  if (!fault) return null;
  const key = `fault_${fault}`;
  const value = t(key, language);
  return value === key ? fault : value;
}

const coverFeature = {
  category: CATEGORIES.SHUTTER,
  type: TYPES.SHUTTER.STATE,
  min: COVER_STATE.CLOSE,
  max: COVER_STATE.OPEN,
  ...writable,
};
const closedFeature = {
  category: CATEGORIES.OPENING_SENSOR,
  type: TYPES.SENSOR.BINARY,
  min: 0,
  max: 1,
  ...readOnly,
};

// Order = order of the features in Gladys. `present` decides from the parsed
// device; `value` gives the state (null: nothing to publish).
const FEATURES = [
  {
    key: 'door',
    ...coverFeature,
    present: (m) => Boolean(m.door),
    value: (m) => coverValue(m.door.state),
  },
  {
    key: 'door_closed',
    ...closedFeature,
    present: (m) => Boolean(m.door),
    value: (m) => closedValue(m.door.state),
  },
  {
    key: 'door_state',
    ...text,
    present: (m) => Boolean(m.door),
    value: (m, language) => doorStateText(m.door.state, language),
  },
  {
    key: 'door_fault',
    ...text,
    present: (m) => Boolean(m.door),
    value: (m, language) => faultText(m.door.fault, language),
  },
  {
    key: 'light_level',
    category: CATEGORIES.LIGHT_SENSOR,
    type: TYPES.SENSOR.INTEGER,
    min: 0,
    max: 100,
    ...readOnly,
    present: (m) => Boolean(m.door),
    value: (m) => m.door.lightLevel,
  },
  {
    key: 'light',
    category: CATEGORIES.LIGHT,
    type: TYPES.LIGHT.BINARY,
    min: 0,
    max: 1,
    ...writable,
    present: (m) => Boolean(m.light),
    value: (m) => (m.light.on === null ? null : m.light.on ? 1 : 0),
  },
  {
    key: 'feeder',
    ...coverFeature,
    present: (m) => Boolean(m.feeder),
    value: (m) => coverValue(m.feeder.state),
  },
  {
    key: 'feeder_closed',
    ...closedFeature,
    present: (m) => Boolean(m.feeder),
    value: (m) => closedValue(m.feeder.state),
  },
  {
    key: 'feed_level',
    category: CATEGORIES.LEVEL_SENSOR,
    type: TYPES.LEVEL_SENSOR.LIQUID_LEVEL_PERCENT,
    unit: UNITS.PERCENT,
    min: 0,
    max: 100,
    ...readOnly,
    present: (m) => Boolean(m.feeder),
    value: (m) => m.feeder.feedLevel,
  },
  {
    key: 'feeder_fault',
    ...text,
    present: (m) => Boolean(m.feeder),
    value: (m, language) => faultText(m.feeder.fault, language),
  },
  {
    key: 'fan',
    category: CATEGORIES.SWITCH,
    type: TYPES.SWITCH.BINARY,
    min: 0,
    max: 1,
    ...writable,
    present: (m) => Boolean(m.fan),
    value: (m) => (m.fan.on === null ? null : m.fan.on ? 1 : 0),
  },
  {
    key: 'temperature',
    category: CATEGORIES.TEMPERATURE_SENSOR,
    type: TYPES.SENSOR.DECIMAL,
    unit: UNITS.CELSIUS,
    min: -40,
    max: 80,
    ...readOnly,
    present: (m) => Boolean(m.fan),
    value: (m) => m.fan.temperature,
  },
  {
    key: 'humidity',
    category: CATEGORIES.HUMIDITY_SENSOR,
    type: TYPES.SENSOR.DECIMAL,
    unit: UNITS.PERCENT,
    min: 0,
    max: 100,
    ...readOnly,
    present: (m) => Boolean(m.fan),
    value: (m) => m.fan.humidity,
  },
  {
    key: 'battery',
    category: CATEGORIES.BATTERY,
    type: TYPES.BATTERY.INTEGER,
    unit: UNITS.PERCENT,
    min: 0,
    max: 100,
    ...readOnly,
    present: (m) => m.battery !== null,
    value: (m) => m.battery,
  },
];
const FEATURE_KEYS = FEATURES.map((feature) => feature.key);

// The model names of the Omlet products, by deviceType.
const MODELS = {
  autodoor: 'Smart Automatic Coop Door',
  fan: 'Smart Coop Fan',
  feeder: 'Smart No Waste Feeder',
};

/**
 * @description The ids of an Omlet device (from its serial, URI-encoded).
 * @param {object} gladys - The Gladys client (externalIds).
 * @param {string} id - The serial (or deviceId).
 * @returns {{ device: string, feature: Function }} The ids.
 */
function idsOf(gladys, id) {
  return gladys.externalIds(DEVICE_TYPE, encodeURIComponent(id));
}

/**
 * @description The features a device has.
 * @param {object} model - A parsed device.
 * @returns {object[]} The feature specs.
 */
function featuresOf(model) {
  return FEATURES.filter((feature) => feature.present(model));
}

/**
 * @description The name of a device: its Omlet name, or its product name.
 * @param {object} model - A parsed device.
 * @returns {string} The name.
 */
function deviceName(model) {
  if (model.name) return model.name;
  return `Omlet ${MODELS[model.type] ?? model.type}`;
}

/**
 * @description The Discovery payload of a device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - A parsed device.
 * @param {string} language - Language of the feature names.
 * @returns {object} The device.
 */
function buildDevice(gladys, model, language = 'en') {
  const ids = idsOf(gladys, model.id);
  return {
    name: deviceName(model),
    external_id: ids.device,
    model: `Omlet ${MODELS[model.type] ?? model.type}`,
    should_poll: false,
    params: [
      { name: 'OMLET_DEVICE_TYPE', value: model.type },
      ...(model.firmware ? [{ name: 'OMLET_FIRMWARE', value: model.firmware }] : []),
    ],
    features: featuresOf(model).map((feature) => {
      // eslint-disable-next-line no-unused-vars
      const { key, present, value, ...fields } = feature;
      return {
        ...fields,
        name: t(`feature_${key}`, language),
        external_id: ids.feature(key),
      };
    }),
  };
}

/**
 * @description Whether a device is offered in Discovery: it has a feature.
 * @param {object} model - A parsed device.
 * @returns {boolean} Publishable.
 */
const isPublishable = (model) => featuresOf(model).length > 0;

/**
 * @description The states of a device.
 * @param {object} gladys - The Gladys client.
 * @param {object} model - A parsed device.
 * @param {string} language - Language of the text features.
 * @returns {Array<{device_feature_external_id: string, state?: number, text?: string}>} The states.
 */
function buildStates(gladys, model, language = 'en') {
  const ids = idsOf(gladys, model.id);
  return featuresOf(model).flatMap((feature) => {
    const state = feature.value(model, language);
    if (state === null || state === undefined) return [];
    const id = ids.feature(feature.key);
    // A text feature takes `text` (the host API refuses a string `state`).
    return [
      typeof state === 'string'
        ? { device_feature_external_id: id, text: state.slice(0, 200) }
        : { device_feature_external_id: id, state },
    ];
  });
}

/**
 * @description What Discovery would compare: a change republishes the list.
 * @param {object} gladys - The Gladys client.
 * @param {object[]} models - Parsed devices.
 * @param {string} language - Language of the feature names.
 * @returns {string} A signature.
 */
function discoverySignature(gladys, models, language) {
  return JSON.stringify(
    models.map((model) => {
      const device = buildDevice(gladys, model, language);
      return [device.external_id, device.name, device.features.map((f) => f.name)];
    }),
  );
}

export {
  DEVICE_TYPE,
  FEATURES,
  FEATURE_KEYS,
  MODELS,
  idsOf,
  featuresOf,
  deviceName,
  doorStateText,
  faultText,
  buildDevice,
  isPublishable,
  buildStates,
  discoverySignature,
};
