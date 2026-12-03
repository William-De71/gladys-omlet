// -----------------------------------------------------------------------------
// Scene triggers and scene actions.
//
// Triggers fire on a TRANSITION between two readings of a device, never on a
// snapshot: the first reading of a device only sets its baseline. The last
// values are kept in /data across restarts (state.js), so a change made while
// the integration restarted still fires once, and nothing fires twice.
// A door move the integration itself asked for (a feature, a scene action, a
// widget button) never fires: a scene bound to it would loop. These triggers
// tell what the door did on its own (its light or time schedule), or what was
// done in the Omlet app or on the control panel.
// -----------------------------------------------------------------------------

import { hasFault, isOffline } from './omlet.js';

const TRIGGERS = {
  DOOR_OPENED: 'door_opened',
  DOOR_CLOSED: 'door_closed',
  DOOR_FAULT: 'door_fault',
  BATTERY_LOW: 'battery_low',
  FEED_LOW: 'feed_low',
  DEVICE_OFFLINE: 'device_offline',
  DEVICE_ONLINE: 'device_online',
};

const SCENE_ACTIONS = {
  RUN_ACTION: 'run_action',
  SET_SCHEDULE: 'set_schedule',
  REFRESH: 'refresh',
};

// The two door-like parts of an Omlet device.
const PARTS = ['door', 'feeder'];

/**
 * @description What is remembered of a device between two readings.
 * @param {object} model - A parsed device.
 * @param {object|null} [previous] - The previous snapshot.
 * @returns {object} The snapshot.
 */
function snapshotOf(model, previous = null) {
  // The last FINAL state of each part: a transient reading ("opening",
  // "closepending") keeps the previous one, so open -> closing -> closed
  // fires once, at "closed".
  const final = (part) => {
    const state = model[part]?.state ?? null;
    if (state === 'open' || state === 'closed') return state;
    return previous?.[part] ?? null;
  };
  return {
    door: final('door'),
    feeder: final('feeder'),
    doorFault: model.door ? hasFault(model.door) : null,
    feederFault: model.feeder ? hasFault(model.feeder) : null,
    battery: model.battery,
    feed: model.feeder?.feedLevel ?? null,
    offline: isOffline(model),
  };
}

/**
 * @description The scene events of a new reading of a device.
 * @param {object|null} previous - The snapshot of the previous reading (null:
 *   first reading, nothing fires).
 * @param {object} model - The parsed device.
 * @param {object} context - Context.
 * @param {string} context.device - The Gladys external id of the device.
 * @param {string} context.name - The device name.
 * @param {number} context.batteryLow - Battery threshold (%).
 * @param {number} context.feedLow - Feed threshold (%).
 * @param {Function} context.isExpected - `(part, state) => boolean`: the
 *   integration asked for this door state.
 * @returns {{ events: Array<{key: string, data: object}>, snapshot: object }} The events.
 */
function detectEvents(previous, model, context) {
  const snapshot = snapshotOf(model, previous);
  const events = [];
  if (!previous) return { events, snapshot };
  const base = {
    device: context.device,
    device_name: context.name,
    battery: model.battery,
  };

  for (const part of PARTS) {
    const before = previous[part];
    const after = snapshot[part];
    const door = model[part];
    if (!door) continue;
    if (before !== null && after !== null && before !== after && !context.isExpected(part, after)) {
      events.push({
        key: after === 'open' ? TRIGGERS.DOOR_OPENED : TRIGGERS.DOOR_CLOSED,
        data: { ...base, part, light_level: door.lightLevel ?? null },
      });
    }
    const faultKey = part === 'door' ? 'doorFault' : 'feederFault';
    if (previous[faultKey] === false && snapshot[faultKey] === true) {
      events.push({
        key: TRIGGERS.DOOR_FAULT,
        data: { ...base, part, fault: door.fault },
      });
    }
  }

  if (
    previous.battery !== null &&
    snapshot.battery !== null &&
    previous.battery >= context.batteryLow &&
    snapshot.battery < context.batteryLow
  ) {
    events.push({ key: TRIGGERS.BATTERY_LOW, data: base });
  }

  if (
    previous.feed !== null &&
    snapshot.feed !== null &&
    previous.feed >= context.feedLow &&
    snapshot.feed < context.feedLow
  ) {
    events.push({ key: TRIGGERS.FEED_LOW, data: { ...base, feed_level: snapshot.feed } });
  }

  if (previous.offline === false && snapshot.offline === true) {
    events.push({ key: TRIGGERS.DEVICE_OFFLINE, data: base });
  } else if (previous.offline === true && snapshot.offline === false) {
    events.push({ key: TRIGGERS.DEVICE_ONLINE, data: base });
  }
  return { events, snapshot };
}

export { TRIGGERS, SCENE_ACTIONS, PARTS, snapshotOf, detectEvents };
