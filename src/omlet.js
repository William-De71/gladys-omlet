// -----------------------------------------------------------------------------
// The Omlet data model: a raw device of `GET /device` -> a plain, tolerant
// object the rest of the integration reads.
//
// The official OpenAPI document describes the Smart Automatic Coop Door
// (`state.door`, `state.light`, `state.general`, `state.connectivity`,
// `configuration.door`…). The Smart Coop Fan (`state.fan`: temperature,
// humidity) and the Smart Feeder (`state.feeder`: feedLevel), `deviceSerial`,
// `connectivity.connected`, `overdueConnection` and the extra door states
// (`openpending`, `closestopped`…) are not in it: they come from what the
// cloud returns, as described by the Home Assistant integration
// s31teg/Omlet-Home-Assitant (MIT, facts only). Every one of them is
// optional here: an absent value is null, an unknown enum value is kept as
// text but never mapped.
// -----------------------------------------------------------------------------

// Door / feeder states: the published ones and those seen in the field.
const DOOR_STATES = [
  'unknown',
  'open',
  'closed',
  'opening',
  'closing',
  'calibrating',
  'openstopped',
  'closestopped',
  'stopping',
  'openpending',
  'closepending',
];
const OPEN_STATES = new Set(['open', 'opening', 'openpending', 'openstopped']);
const CLOSED_STATES = new Set(['closed', 'closing', 'closepending', 'closestopped']);
const MOVING_STATES = new Set(['opening', 'closing', 'stopping', 'calibrating']);
const PENDING_STATES = new Set(['openpending', 'closepending']);
const FAN_ON_STATES = new Set(['on', 'onpending', 'boost']);
const DOOR_FAULTS = ['none', 'blocked', 'crush', 'wiring', 'general'];
const DOOR_MODES = ['light', 'time', 'manual'];
// The Gladys values of a cover (server/utils/constants.js COVER_STATE).
const COVER_STATE = { OPEN: 1, STOP: 0, CLOSE: -1 };
// The actions a user may run from a scene; the others (factory_reset,
// setup_wifi…) are never offered.
const SAFE_ACTIONS = [
  'open',
  'close',
  'stop',
  'on',
  'off',
  'boost',
  'restart',
  'calibrate',
  'detect',
  'firmware_update',
];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const section = (raw, key) => (isObject(raw?.[key]) ? raw[key] : null);

/**
 * @description A finite number, or null ("-60" counts).
 * @param {unknown} value - The value.
 * @returns {number|null} The number.
 */
function num(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * @description A trimmed string, or null.
 * @param {unknown} value - The value.
 * @returns {string|null} The text.
 */
function str(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  return text || null;
}

/**
 * @description A boolean from true / false / 1 / 0 / "on" / "off", or null.
 * @param {unknown} value - The value.
 * @returns {boolean|null} The boolean.
 */
function bool(value) {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'on' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'off' || value === 'false') return false;
  return null;
}

/**
 * @description A lower-case enum value, or null.
 * @param {unknown} value - The value.
 * @returns {string|null} The value.
 */
const lower = (value) => str(value)?.toLowerCase() ?? null;

/**
 * @description A percentage from 0 to 100, or null.
 * @param {unknown} value - The value.
 * @returns {number|null} The percentage.
 */
function percent(value) {
  const n = num(value);
  return n === null ? null : Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * @description An Omlet date ("2023-06-23 06:32", device local time, or an
 * ISO date) as ms; a date without zone is read in the given timezone.
 * @param {unknown} value - The value.
 * @param {string} timezone - IANA timezone of the device (Gladys's).
 * @returns {number|null} The instant.
 */
function parseDate(value, timezone = 'UTC') {
  const text = str(value);
  if (!text) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(text)) {
    const ms = Date.parse(text);
    return Number.isFinite(ms) ? ms : null;
  }
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const [, y, mo, d, h, mi, s = '0'] = match;
  const asUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi, +s);
  // The offset of the timezone at that wall-clock time.
  const offset = zoneOffsetMs(asUtc, timezone);
  const first = asUtc - offset;
  // Once more at the found instant: right across a DST change.
  return asUtc - zoneOffsetMs(first, timezone);
}

/**
 * @description The UTC offset of a timezone at an instant.
 * @param {number} ms - The instant.
 * @param {string} timezone - IANA timezone.
 * @returns {number} The offset in ms (UTC+1 -> 3 600 000).
 */
function zoneOffsetMs(ms, timezone) {
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
        .formatToParts(ms)
        .map((part) => [part.type, part.value]),
    );
    const wall = Date.UTC(
      +parts.year,
      +parts.month - 1,
      +parts.day,
      +parts.hour,
      +parts.minute,
      +parts.second,
    );
    return wall - Math.floor(ms / 1000) * 1000;
  } catch {
    return 0;
  }
}

/**
 * @description The actions a device advertises, by name.
 * @param {unknown} list - `raw.actions`.
 * @returns {Map<string, {name: string, url: string|null, description: string|null}>} The actions.
 */
function parseActions(list) {
  const actions = new Map();
  for (const item of Array.isArray(list) ? list : []) {
    if (!isObject(item)) continue;
    const name = lower(item.name ?? item.actionName);
    if (!name) continue;
    actions.set(name, {
      name,
      url: str(item.url),
      description: str(item.description),
    });
  }
  return actions;
}

/**
 * @description A door-like section (the coop door or the feeder flap).
 * @param {object|null} raw - `state.door` or `state.feeder`.
 * @param {string} timezone - IANA timezone.
 * @returns {object|null} The door.
 */
function parseDoor(raw, timezone) {
  if (!raw) return null;
  return {
    state: lower(raw.state),
    fault: lower(raw.fault),
    lightLevel: percent(raw.lightLevel),
    lastOpenAt: parseDate(raw.lastOpenTime, timezone),
    lastCloseAt: parseDate(raw.lastCloseTime, timezone),
  };
}

/**
 * @description The schedule of the coop door (configuration.door).
 * @param {object|null} raw - `configuration.door`.
 * @returns {object|null} The schedule.
 */
function parseSchedule(raw) {
  if (!raw) return null;
  const time = (value) => (TIME_PATTERN.test(str(value) ?? '') ? str(value) : null);
  const mode = (value) => (DOOR_MODES.includes(lower(value)) ? lower(value) : null);
  return {
    openMode: mode(raw.openMode),
    openTime: time(raw.openTime),
    openLightLevel: num(raw.openLightLevel),
    openDelay: num(raw.openDelay),
    closeMode: mode(raw.closeMode),
    closeTime: time(raw.closeTime),
    closeLightLevel: num(raw.closeLightLevel),
    closeDelay: num(raw.closeDelay),
  };
}

/**
 * @description A raw device of the API -> the model of the integration.
 * @param {object} raw - One item of `GET /device`.
 * @param {string} [timezone] - IANA timezone (dates without zone).
 * @returns {object|null} The device, null without any id.
 */
function parseDevice(raw, timezone = 'UTC') {
  if (!isObject(raw)) return null;
  const deviceId = str(raw.deviceId);
  // The serial survives a new Wi-Fi setup; the deviceId may not.
  const id = str(raw.deviceSerial) ?? deviceId;
  if (!id || !deviceId) return null;
  const state = isObject(raw.state) ? raw.state : {};
  const configuration = isObject(raw.configuration) ? raw.configuration : {};
  const general = section(state, 'general') ?? {};
  const connectivity = section(state, 'connectivity') ?? {};
  const actions = parseActions(raw.actions);
  const fanRaw = section(state, 'fan');
  const lightRaw = section(state, 'light');
  const has = (...names) => names.every((name) => actions.has(name));
  return {
    id,
    deviceId,
    name: str(raw.name),
    type: lower(raw.deviceType) ?? 'unknown',
    deletePending: Boolean(raw.deletePending),
    door: parseDoor(section(state, 'door'), timezone),
    feeder: section(state, 'feeder')
      ? {
          ...parseDoor(section(state, 'feeder'), timezone),
          feedLevel: percent(state.feeder.feedLevel),
        }
      : null,
    // The on / off actions exist only when a Coop Light is attached; the fan
    // has on / off too, hence "no fan section".
    light: lightRaw && !fanRaw && has('on', 'off') ? { on: bool(lightRaw.state) } : null,
    fan: fanRaw
      ? {
          on: lower(fanRaw.state) === null ? null : FAN_ON_STATES.has(lower(fanRaw.state)),
          state: lower(fanRaw.state),
          temperature: num(fanRaw.temperature),
          humidity: num(fanRaw.humidity),
          controllable: has('on', 'off'),
        }
      : null,
    battery: percent(general.batteryLevel),
    powerSource: lower(general.powerSource),
    firmware: str(general.firmwareVersionCurrent),
    wifiDbm: num(connectivity.wifiStrength),
    ssid: str(connectivity.ssid),
    connected: bool(connectivity.connected),
    overdue: typeof raw.overdueConnection === 'boolean' ? raw.overdueConnection : null,
    schedule: parseSchedule(section(configuration, 'door')),
    overnightSleep: isObject(configuration.general)
      ? {
          enabled: bool(configuration.general.overnightSleepEnable),
          start: str(configuration.general.overnightSleepStart),
          end: str(configuration.general.overnightSleepEnd),
        }
      : null,
    actions,
  };
}

/**
 * @description Every device of an answer (duplicates and devices being
 * deleted left out).
 * @param {unknown} list - The answer of `GET /device`.
 * @param {string} [timezone] - IANA timezone.
 * @returns {object[]} The devices.
 */
function parseDevices(list, timezone = 'UTC') {
  const seen = new Set();
  const devices = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const device = parseDevice(raw, timezone);
    if (!device || device.deletePending || seen.has(device.id)) continue;
    seen.add(device.id);
    devices.push(device);
  }
  return devices;
}

/**
 * @description The Gladys cover value of a door state.
 * @param {string|null} state - The door state.
 * @returns {number|null} 1 open, -1 closed, 0 stopped, null unknown.
 */
function coverValue(state) {
  if (state === null || state === 'unknown' || state === 'calibrating') return null;
  if (state === 'openstopped' || state === 'closestopped' || state === 'stopping') {
    return COVER_STATE.STOP;
  }
  if (OPEN_STATES.has(state)) return COVER_STATE.OPEN;
  if (CLOSED_STATES.has(state)) return COVER_STATE.CLOSE;
  return null;
}

/**
 * @description The opening-sensor value of a door: 1 closed, 0 open (the
 * Gladys convention), null while it moves or is unknown.
 * @param {string|null} state - The door state.
 * @returns {number|null} The value.
 */
function closedValue(state) {
  if (state === 'closed') return 1;
  if (state === 'open') return 0;
  return null;
}

/**
 * @description Whether a door has a fault.
 * @param {object|null} door - A parsed door.
 * @returns {boolean} A fault other than "none".
 */
const hasFault = (door) => Boolean(door?.fault) && door.fault !== 'none';

/**
 * @description Whether a device is offline for the cloud.
 * @param {object} device - A parsed device.
 * @returns {boolean|null} Offline (null: unknown).
 */
function isOffline(device) {
  if (device.overdue === true || device.connected === false) return true;
  if (device.overdue === false || device.connected === true) return false;
  return null;
}

/**
 * @description Check an HH:MM time.
 * @param {unknown} value - The value.
 * @returns {string} The time.
 * @throws {RangeError} Not an HH:MM time.
 */
function parseTime(value) {
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) throw new RangeError(`"${text.slice(0, 20)}" is not a time (HH:MM)`);
  const time = `${match[1].padStart(2, '0')}:${match[2]}`;
  if (!TIME_PATTERN.test(time)) throw new RangeError(`"${text.slice(0, 20)}" is not a time`);
  return time;
}

export {
  DOOR_STATES,
  DOOR_FAULTS,
  DOOR_MODES,
  OPEN_STATES,
  CLOSED_STATES,
  MOVING_STATES,
  PENDING_STATES,
  COVER_STATE,
  SAFE_ACTIONS,
  num,
  bool,
  percent,
  parseDate,
  zoneOffsetMs,
  parseActions,
  parseDevice,
  parseDevices,
  coverValue,
  closedValue,
  hasFault,
  isOffline,
  parseTime,
};
