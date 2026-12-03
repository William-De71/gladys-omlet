// -----------------------------------------------------------------------------
// The Omlet integration: every handler, registered on a Gladys client.
//
//   - one request, `GET /device`, reads every device of the account (state,
//     configuration, actions) at the chosen interval (1 to 15 minutes) on the
//     integration's own clock: the devices are never polled by Gladys
//     (`should_poll: false`);
//   - one Gladys device per Omlet device (device.js), only the changed states
//     are published (publishChangedStates, with a 30-minute heartbeat);
//   - a command (door, feeder, light, fan, scene action, widget button) is
//     QUEUED by the Omlet cloud: the battery-powered device applies it at its
//     next check-in (2 to 10 minutes). The device shows "on its way" meanwhile,
//     and extra readings follow (30 s, 2, 5 and 10 minutes later) so the
//     result shows up early;
//   - optional instant updates: with Gladys Plus, the webhook URL Gladys
//     builds is pasted in the Omlet developer console ("Manage Webhooks");
//     an event never carries a state for Gladys, it only triggers a reading
//     (the payload is not authenticated, the API stays the truth);
//   - scene triggers on transitions (events.js), scene actions, two widgets
//     (widgets.js), one configuration button ("Test the connection").
//
// Transport: cloud (Omlet API). index.js only creates the SDK client; the
// tests drive this module with the fake Gladys of the SDK and a fake API.
// -----------------------------------------------------------------------------

import { logger as sdkLogger } from '@gladysassistant/integration-sdk';
import {
  normalizeConfig,
  readLanguage,
  guessLanguage,
  resolveTimezone,
  INTERNAL_KEYS,
  AUTO_LANGUAGE,
} from './config.js';
import { parseDevices, isOffline, parseTime, SAFE_ACTIONS, DOOR_MODES } from './omlet.js';
import { createOmletApi, KeyError, RateLimitError, ApiError } from './omlet-api.js';
import {
  buildDevice,
  buildStates,
  isPublishable,
  featuresOf,
  idsOf,
  deviceName,
  doorStateText,
  discoverySignature,
} from './device.js';
import { TRIGGERS, SCENE_ACTIONS, detectEvents } from './events.js';
import {
  WIDGETS,
  WIDGET_ACTIONS,
  MAX_ITEMS,
  buildCoopWidget,
  buildStatusWidget,
} from './widgets.js';
import { createState, DEFAULT_PATH } from './state.js';
import { t, all, isLanguage } from './i18n.js';

const ACTIONS = { TEST: 'test_connection' };
const WEBHOOK_KEY = 'events';
// The clock: the due readings are checked this often.
const TICK_MS = 10 * 1000;
// Readings after a command, to show its result early (the device applies it
// at its next check-in, every 2 to 10 minutes).
const FOLLOW_UPS_MS = [30 * 1000, 2 * 60 * 1000, 5 * 60 * 1000, 10 * 60 * 1000];
// A command shows "on its way" this long at most.
const PENDING_MS = 15 * 60 * 1000;
// A door move the integration asked for never fires a trigger within this delay.
const EXPECTED_MS = 20 * 60 * 1000;
// A refresh button, action or webhook event reads again only past this delay.
const MIN_MANUAL_GAP_MS = 15 * 1000;
// A refused key is tried again this often (or as soon as it changes).
const REFUSED_RETRY_MS = 30 * 60 * 1000;
// Slow-down after a 429: the interval doubles each time, up to this.
const MAX_PAUSE_MS = 30 * 60 * 1000;
// requestWidgetRefresh: at most once every 10 s per widget.
const WIDGET_REFRESH_GAP_MS = 10 * 1000;
// publishChangedStates also re-sends an unchanged value this old.
const HEARTBEAT_MS = 30 * 60 * 1000;
// onSetValue is acknowledged within 5 s: the API call is awaited this long.
const SET_VALUE_WAIT_MS = 4 * 1000;

/**
 * @description Register every handler of the integration on a Gladys client.
 * @param {object} gladys - A GladysIntegration (or the fake Gladys of the SDK).
 * @param {object} [options] - Options.
 * @param {object} [options.api] - An Omlet API client (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {string|null} [options.statePath] - File of the state (null: memory).
 * @param {number} [options.tickMs] - Clock period, 0 for none (tests).
 * @param {string} [options.timezone] - IANA timezone (dates, language guess).
 * @param {object} [options.logger] - Logger.
 * @returns {object} Handles for the tests.
 */
function createApp(
  gladys,
  {
    api = createOmletApi(),
    now = () => Date.now(),
    statePath = DEFAULT_PATH,
    tickMs = TICK_MS,
    timezone = resolveTimezone(),
    logger = sdkLogger,
  } = {},
) {
  const state = createState({ path: statePath, logger });
  let config = normalizeConfig({});
  let language = null;
  // id (serial) -> parsed device as the cloud returned it.
  let cloud = new Map();
  let account = null;
  let lastDiscovery = null;
  let connection = 'unknown';
  let connectionDetail = null;
  let lastSuccessAt = 0;
  let lastAttemptAt = 0;
  let nextPollAt = 0;
  let pausedUntil = 0;
  let backoff = 0;
  let lastStatus = null;
  let polling = null;
  let timer = null;
  let running = Promise.resolve();
  let followUps = [];
  const webhook = { available: false, lastEventAt: 0 };
  // id -> { action, until } — a command not applied yet.
  const pending = new Map();
  // id -> { door?, feeder?, until } — door states the integration asked for.
  const expected = new Map();
  const widgetRefreshedAt = new Map();

  const textLanguage = () =>
    config.language !== AUTO_LANGUAGE ? config.language : (language ?? guessLanguage(timezone));
  const intervalMs = () => config.refreshMinutes * 60 * 1000;
  const models = () => [...cloud.values()];
  const publishable = () => models().filter(isPublishable);
  const createdIds = () => new Set((gladys.devices ?? []).map((device) => device.external_id));
  const externalIdOf = (id) => idsOf(gladys, id).device;
  const byExternalId = (externalId) =>
    models().find((model) => externalIdOf(model.id) === externalId) ?? null;
  const doors = (list) => list.filter((model) => model.door || model.feeder);

  // --- Publishing ---------------------------------------------------------------

  /** @description Offer every device on the Discovery screen. */
  async function publishDiscovery({ force = false } = {}) {
    if (!gladys.connected) return;
    const list = publishable();
    const signature = discoverySignature(gladys, list, textLanguage());
    if (!force && signature === lastDiscovery) return;
    try {
      await gladys.publishDiscoveredDevices(
        list.map((model) => buildDevice(gladys, model, textLanguage())),
      );
      lastDiscovery = signature;
    } catch (err) {
      logger.error('Unable to publish the discovered devices', err);
    }
  }

  /**
   * @description Publish the changed states of the devices the user created.
   * @param {object[]} list - Parsed devices.
   */
  async function publishStates(list) {
    if (!gladys.connected) return;
    const created = createdIds();
    const states = list
      .filter((model) => created.has(externalIdOf(model.id)))
      .flatMap((model) => buildStates(gladys, model, textLanguage()));
    if (states.length === 0) return;
    try {
      await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });
    } catch (err) {
      logger.error('Unable to publish the states', err);
    }
  }

  /** @description Ask Gladys to fetch the widgets again (10 s apart at least). */
  function refreshWidgets() {
    if (!gladys.connected) return;
    Object.values(WIDGETS).forEach((key) => {
      const last = widgetRefreshedAt.get(key) ?? -Infinity;
      if (now() - last < WIDGET_REFRESH_GAP_MS) return;
      widgetRefreshedAt.set(key, now());
      try {
        gladys.requestWidgetRefresh(key);
      } catch (err) {
        logger.warn(`Unable to refresh the widget ${key}: ${err.message}`);
      }
    });
  }

  /**
   * @description The message of the current connection state.
   * @returns {{connected: boolean, message: object}|null} The status (null: unknown yet).
   */
  function statusMessage() {
    if (connection === 'unconfigured') {
      return { connected: false, message: all('statusUnconfigured') };
    }
    if (connection === 'refused') return { connected: false, message: all('statusRefused') };
    if (connection === 'rate_limited') {
      return {
        connected: true,
        message: all('statusRateLimited', {
          n: Math.max(1, Math.ceil((pausedUntil - now()) / 60000)),
        }),
      };
    }
    if (connection === 'error') {
      return {
        connected: false,
        message: all('statusError', { error: connectionDetail ?? 'network' }),
      };
    }
    if (connection === 'ok' && publishable().length === 0) {
      return { connected: true, message: all('statusNoDevice') };
    }
    if (connection === 'ok') {
      const list = publishable();
      return {
        connected: true,
        message: all('statusOk', {
          count: list.length,
          open: list.filter((model) => (model.door ?? model.feeder)?.state === 'open').length,
          minutes: config.refreshMinutes,
        }),
      };
    }
    return null;
  }

  /** @description Show the state of the connection in the Configuration screen. */
  async function reportStatus() {
    const status = statusMessage();
    if (!status) return;
    const signature = JSON.stringify(status);
    if (!gladys.connected || signature === lastStatus) return;
    lastStatus = signature;
    try {
      await gladys.setConnectionStatus(status.connected, status.message);
    } catch (err) {
      lastStatus = null;
      logger.error('Unable to report the status', err);
    }
  }

  /**
   * @description Fire a scene event; a refusal is logged, never thrown.
   * @param {string} key - The trigger.
   * @param {object} data - Its data.
   */
  async function fire(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  // --- Readings -----------------------------------------------------------------

  /**
   * @description Whether the integration asked for this door state.
   * @param {string} id - The device id.
   * @param {string} part - door or feeder.
   * @param {string} value - open or closed.
   * @returns {boolean} Asked for.
   */
  function isExpected(id, part, value) {
    const entry = expected.get(id);
    if (!entry) return false;
    if (now() >= entry.until) {
      expected.delete(id);
      return false;
    }
    return entry[part] === value;
  }

  /**
   * @description Drop a pending command once the device shows its result (or
   * when it is too old).
   * @param {object} model - The parsed device.
   */
  function settlePending(model) {
    const entry = pending.get(model.id);
    if (!entry) return;
    if (now() >= entry.until) {
      pending.delete(model.id);
      return;
    }
    const door = model.door ?? model.feeder;
    const done = {
      open: door?.state === 'open',
      close: door?.state === 'closed',
      stop: door ? !['opening', 'closing', 'stopping'].includes(door.state) : true,
      on: model.light ? model.light.on === true : model.fan?.on === true,
      off: model.light ? model.light.on === false : model.fan?.on === false,
    };
    if (done[entry.action] ?? true) pending.delete(model.id);
  }

  /**
   * @description Take a new answer in: parse, detect the scene events,
   * remember the snapshots.
   * @param {object[]} raw - The answer of the API.
   * @returns {Promise<object[]>} The parsed devices.
   */
  async function ingest(raw) {
    const parsed = parseDevices(raw, timezone);
    const events = [];
    const created = createdIds();
    const next = new Map();
    for (const model of parsed) {
      settlePending(model);
      next.set(model.id, model);
      const result = detectEvents(state.snapshot(model.id), model, {
        device: externalIdOf(model.id),
        name: deviceName(model),
        batteryLow: config.batteryLow,
        feedLow: config.feedLow,
        isExpected: (part, value) => isExpected(model.id, part, value),
      });
      state.setSnapshot(model.id, result.snapshot);
      if (created.has(externalIdOf(model.id))) events.push(...result.events);
    }
    cloud = next;
    // An empty answer never wipes the trigger baselines.
    if (cloud.size > 0) state.keep([...cloud.keys()]);
    state.save();
    for (const event of events) await fire(event.key, event.data);
    return models();
  }

  /**
   * @description Read every device (one request).
   * @param {string} reason - timer, manual, scan, connected, webhook, follow-up.
   * @returns {Promise<boolean>} The reading worked.
   */
  function poll(reason = 'timer') {
    if (polling) return polling;
    polling = (async () => {
      lastAttemptAt = now();
      nextPollAt = now() + intervalMs();
      if (!api.hasKey()) {
        connection = 'unconfigured';
        await reportStatus();
        refreshWidgets();
        return false;
      }
      try {
        const raw = await api.getDevices();
        connection = 'ok';
        connectionDetail = null;
        backoff = 0;
        pausedUntil = 0;
        lastSuccessAt = now();
        nextPollAt = now() + intervalMs();
        const parsed = await ingest(raw);
        logger.debug?.(`Read ${parsed.length} device(s) (${reason})`);
        await publishDiscovery();
        await publishStates(parsed);
        return true;
      } catch (err) {
        handleError(err);
        return false;
      } finally {
        await reportStatus();
        refreshWidgets();
      }
    })().finally(() => {
      polling = null;
    });
    return polling;
  }

  /**
   * @description Record an API failure: refused key, slow-down or unreachable API.
   * @param {Error} err - The error.
   */
  function handleError(err) {
    if (err instanceof KeyError) {
      connection = err.reason === 'MISSING' ? 'unconfigured' : 'refused';
      pausedUntil = now() + REFUSED_RETRY_MS;
      nextPollAt = pausedUntil;
      logger.warn(`Omlet refused the API key (${err.reason})`);
    } else if (err instanceof RateLimitError) {
      backoff += 1;
      const pause = Math.min(MAX_PAUSE_MS, Math.max(err.retryAfterMs, intervalMs() * 2 ** backoff));
      connection = 'rate_limited';
      pausedUntil = now() + pause;
      nextPollAt = pausedUntil;
      logger.warn(`Omlet limits the requests: next reading in ${Math.round(pause / 60000)} min`);
    } else {
      connection = 'error';
      connectionDetail = err instanceof ApiError ? `HTTP ${err.status}` : err.message?.slice(0, 80);
      logger.warn(`Omlet reading failed: ${err.message}`);
    }
  }

  /** @description The clock: the due reading (timer or follow-up of a command). */
  async function tick() {
    if (!gladys.connected || now() < pausedUntil) return;
    const due = followUps.some((at) => at <= now());
    if (due) followUps = followUps.filter((at) => at > now());
    if (due || now() >= nextPollAt) await poll(due ? 'follow-up' : 'timer');
  }

  /** @description Plan the readings that follow a command. */
  function planFollowUps() {
    const at = now();
    followUps = [...new Set([...followUps, ...FOLLOW_UPS_MS.map((delay) => at + delay)])].sort(
      (a, b) => a - b,
    );
  }

  /**
   * @description Read now, unless a reading was just made.
   * @param {string} reason - The reason.
   * @returns {Promise<boolean>} The reading worked (or a recent one did).
   */
  async function readSoon(reason) {
    if (now() - lastAttemptAt < MIN_MANUAL_GAP_MS && lastSuccessAt) return true;
    if (now() < pausedUntil && connection === 'rate_limited') return false;
    return poll(reason);
  }

  // --- Commands -----------------------------------------------------------------

  /**
   * @description Queue an action on a device (open, close, stop, on, off…),
   * through the URL the device advertises.
   * @param {object} model - The parsed device.
   * @param {string} action - The action name.
   * @returns {Promise<void>} Resolved once the cloud queued it.
   */
  async function perform(model, action) {
    if (!api.hasKey()) throw new Error('Omlet is not configured');
    const advertised = model.actions.get(action);
    if (!advertised?.url) {
      const available = [...model.actions.keys()].join(', ') || 'none';
      throw new Error(`${deviceName(model)} cannot "${action}" (available: ${available})`);
    }
    await api.performAction(advertised.url);
    pending.set(model.id, { action, until: now() + PENDING_MS });
    if (action === 'open' || action === 'close') {
      const part = model.door ? 'door' : 'feeder';
      expected.set(model.id, {
        ...(expected.get(model.id) ?? {}),
        [part]: action === 'open' ? 'open' : 'closed',
        until: now() + EXPECTED_MS,
      });
    }
    planFollowUps();
    refreshWidgets();
  }

  /**
   * @description The same action on several devices.
   * @param {object[]} list - Parsed devices.
   * @param {string} action - The action.
   * @returns {Promise<{count: number, failed: number}>} The outcome.
   */
  async function performMany(list, action) {
    let count = 0;
    let failed = 0;
    for (const model of list) {
      try {
        await perform(model, action);
        count += 1;
      } catch (err) {
        failed += 1;
        logger.warn(`Omlet ${action} failed for ${deviceName(model)}: ${err.message}`);
        if (err instanceof KeyError || err instanceof RateLimitError) handleError(err);
      }
    }
    return { count, failed };
  }

  /**
   * @description A device chosen in a scene action or a widget.
   * @param {string} externalId - The Gladys external id.
   * @returns {object} The parsed device.
   */
  function requireDevice(externalId) {
    const model = byExternalId(externalId);
    if (!model) throw new Error('Unknown Omlet device: read the devices again');
    return model;
  }

  gladys.onSetValue(async (device, deviceFeature, value) => {
    const model = requireDevice(device.external_id);
    const key = String(deviceFeature.external_id).slice(device.external_id.length + 1);
    const n = Number(value);
    let action;
    switch (key) {
      case 'door':
      case 'feeder':
        action = n > 0 ? 'open' : n < 0 ? 'close' : 'stop';
        break;
      case 'light':
      case 'fan':
        action = n > 0 ? 'on' : 'off';
        break;
      default:
        throw new Error(`The feature ${key} is read-only`);
    }
    // Gladys waits 5 s for the answer: past 4 s the request goes on alone.
    const sending = perform(model, action);
    sending.catch((err) => logger.warn(`Omlet ${action} failed: ${err.message}`));
    await Promise.race([
      sending,
      new Promise((resolve) => setTimeout(resolve, SET_VALUE_WAIT_MS).unref?.()),
    ]);
  });

  // --- Scene actions ----------------------------------------------------------------

  gladys.onSceneAction(SCENE_ACTIONS.RUN_ACTION, async (fields = {}) => {
    const model = requireDevice(fields.device);
    const action = String(fields.action ?? '')
      .trim()
      .toLowerCase();
    if (!SAFE_ACTIONS.includes(action)) throw new Error(`Unknown action "${action.slice(0, 20)}"`);
    await perform(model, action);
    return { device_name: deviceName(model), action };
  });

  gladys.onSceneAction(SCENE_ACTIONS.SET_SCHEDULE, async (fields = {}) => {
    const model = requireDevice(fields.device);
    if (!model.schedule) throw new Error(`${deviceName(model)} has no door schedule`);
    const patch = {};
    const mode = (value) => {
      const text = String(value ?? '')
        .trim()
        .toLowerCase();
      if (!text || text === 'keep') return null;
      if (!DOOR_MODES.includes(text)) throw new RangeError(`Unknown mode "${text.slice(0, 20)}"`);
      return text;
    };
    const openMode = mode(fields.open_mode);
    const closeMode = mode(fields.close_mode);
    if (openMode) patch.openMode = openMode;
    if (closeMode) patch.closeMode = closeMode;
    if (String(fields.open_time ?? '').trim()) patch.openTime = parseTime(fields.open_time);
    if (String(fields.close_time ?? '').trim()) patch.closeTime = parseTime(fields.close_time);
    if (Object.keys(patch).length === 0) throw new Error('Nothing to change in the schedule');
    if (!api.hasKey()) throw new Error('Omlet is not configured');
    await api.updateConfiguration(model.deviceId, { door: patch });
    planFollowUps();
    return {
      open_mode: patch.openMode ?? model.schedule.openMode ?? '',
      open_time: patch.openTime ?? model.schedule.openTime ?? '',
      close_mode: patch.closeMode ?? model.schedule.closeMode ?? '',
      close_time: patch.closeTime ?? model.schedule.closeTime ?? '',
    };
  });

  gladys.onSceneAction(SCENE_ACTIONS.REFRESH, async () => {
    const ok = await readSoon('manual');
    if (!ok) throw new Error(`Omlet reading failed (${connection})`);
    const list = publishable();
    const batteries = list.map((model) => model.battery).filter((value) => value !== null);
    return {
      devices: list.length,
      doors_open: list.filter((model) => (model.door ?? model.feeder)?.state === 'open').length,
      lowest_battery: batteries.length ? Math.min(...batteries) : -1,
    };
  });

  // --- Configuration button ----------------------------------------------------------

  gladys.onAction(ACTIONS.TEST, async () => {
    if (!api.hasKey()) return all('statusUnconfigured');
    try {
      const me = await api.whoami();
      account =
        [me?.firstName, me?.lastName].filter((part) => typeof part === 'string').join(' ') ||
        'Omlet';
    } catch (err) {
      handleError(err);
      await reportStatus();
      return statusMessage()?.message ?? all('statusError', { error: 'network' });
    }
    const ok = await poll('manual');
    if (!ok) return statusMessage()?.message ?? all('statusError', { error: 'network' });
    if (publishable().length === 0) return all('statusNoDevice');
    return all((lang) => {
      const list = publishable()
        .map((model) =>
          t('testDevice', lang, {
            name: deviceName(model),
            state:
              doorStateText((model.door ?? model.feeder)?.state ?? null, lang) ??
              (model.fan ? t(model.fan.on ? 'stateOn' : 'stateOff', lang) : model.type),
            features: featuresOf(model).length,
          }),
        )
        .join(' · ');
      return t('testOk', lang, { account, count: publishable().length, list }).slice(0, 2000);
    });
  });

  // --- Widgets ------------------------------------------------------------------------

  /**
   * @description Remember the language of the last widget request (the
   * feature names follow it when the configuration says "automatic").
   * @param {string} lang - The language of the request.
   */
  function rememberLanguage(lang) {
    if (!isLanguage(lang) || lang === language) return;
    const before = textLanguage();
    language = lang;
    gladys
      .setConfig({ [INTERNAL_KEYS.language]: lang })
      .catch((err) => logger.warn(`Unable to store the language: ${err.message}`));
    if (textLanguage() !== before) {
      publishDiscovery();
      publishStates(models());
    }
  }

  /**
   * @description The devices chosen in the settings of a widget (all when empty).
   * @param {object} settings - The widget settings.
   * @returns {object[]} The devices, sorted by name.
   */
  function chosenDevices(settings = {}) {
    const wanted = Array.isArray(settings.devices) ? settings.devices : [];
    const list = publishable().sort((a, b) => deviceName(a).localeCompare(deviceName(b)));
    return wanted.length > 0
      ? list.filter((model) => wanted.includes(externalIdOf(model.id)))
      : list;
  }

  gladys.onWidgetGet(WIDGETS.COOP, async ({ settings = {}, language: lang, units } = {}) => {
    rememberLanguage(lang);
    const list = chosenDevices(settings);
    return buildCoopWidget({
      devices: list.slice(0, MAX_ITEMS).map((model) => ({
        model,
        name: deviceName(model),
        waiting:
          pending.has(model.id) && now() < pending.get(model.id).until
            ? pending.get(model.id).action
            : null,
      })),
      hidden: Math.max(0, list.length - MAX_ITEMS),
      connection,
      lastSuccessAt,
      language: isLanguage(lang) ? lang : textLanguage(),
      units,
      timezone,
      now: now(),
    });
  });

  gladys.onWidgetGet(WIDGETS.STATUS, async ({ language: lang } = {}) => {
    rememberLanguage(lang);
    return buildStatusWidget({
      connection,
      models: publishable(),
      lastSuccessAt,
      refreshMinutes: config.refreshMinutes,
      webhook,
      pausedUntil,
      language: isLanguage(lang) ? lang : textLanguage(),
      now: now(),
    });
  });

  /**
   * @description The buttons of the widgets.
   * @param {string} actionKey - The button.
   * @param {object} [_params] - Its params (none).
   * @param {object} [context] - `{ settings }` of the widget.
   * @returns {Promise<object>} The toast.
   */
  async function widgetAction(actionKey, _params = {}, { settings } = {}) {
    if (actionKey === WIDGET_ACTIONS.OPEN_ALL || actionKey === WIDGET_ACTIONS.CLOSE_ALL) {
      const action = actionKey === WIDGET_ACTIONS.OPEN_ALL ? 'open' : 'close';
      const list = doors(chosenDevices(settings)).filter((model) => model.actions.has(action));
      if (list.length === 0) return all('toastNoDoor');
      const { count, failed } = await performMany(list, action);
      if (failed > 0) return all('toastPartial', { n: count, failed });
      return all(action === 'open' ? 'toastOpen' : 'toastClose', { n: count });
    }
    if (actionKey === WIDGET_ACTIONS.REFRESH) {
      const ok = await readSoon('manual');
      if (!ok) {
        return all((lang) =>
          t('toastFailed', lang, { error: t(`connection_${connection}`, lang) }),
        );
      }
      return all('toastRefreshed', { n: publishable().length });
    }
    throw new Error(`Unknown button ${actionKey}`);
  }
  gladys.onWidgetAction(WIDGETS.COOP, widgetAction);
  gladys.onWidgetAction(WIDGETS.STATUS, widgetAction);

  // --- Instant updates through Gladys Plus ---------------------------------------------

  /** @description Whether Gladys Plus relays the webhook (for the status widget). */
  async function readWebhooks() {
    if (typeof gladys.getWebhooks !== 'function') return;
    try {
      const { available, webhooks } = await gladys.getWebhooks();
      webhook.available = Boolean(available && webhooks?.some((w) => w.key === WEBHOOK_KEY));
    } catch (err) {
      webhook.available = false;
      logger.debug?.(`No Gladys Plus webhook: ${err.message}`);
    }
    refreshWidgets();
  }

  if (typeof gladys.onWebhook === 'function') {
    // "Trigger, not data": the payload is never trusted nor applied (it is
    // not authenticated); any event only brings the next reading forward.
    gladys.onWebhook(WEBHOOK_KEY, async () => {
      webhook.lastEventAt = now();
      webhook.available = true;
      await readSoon('webhook');
    });
  }
  if (typeof gladys.onWebhookUpdated === 'function') {
    gladys.onWebhookUpdated(async ({ available, webhooks } = {}) => {
      webhook.available = Boolean(available && webhooks?.some((w) => w.key === WEBHOOK_KEY));
      refreshWidgets();
    });
  }

  // --- Devices and configuration --------------------------------------------------

  gladys.onScanRequest(async () => {
    await poll('scan');
    await publishDiscovery({ force: true });
  });

  gladys.onDeviceCreated(async (device) => {
    const model = byExternalId(device.external_id);
    if (model) await publishStates([model]);
    refreshWidgets();
  });

  gladys.onDeviceUpdated(async (device) => {
    const model = byExternalId(device.external_id);
    if (model) await publishStates([model]);
  });

  gladys.onConfigUpdated(async (raw) => {
    const previous = { ...config, language: textLanguage() };
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    api.setKey(config.apiKey);
    const keyChanged = config.apiKey !== previous.apiKey;
    if (keyChanged) {
      connection = 'unknown';
      connectionDetail = null;
      pausedUntil = 0;
      backoff = 0;
      lastStatus = null;
      account = null;
    }
    if (textLanguage() !== previous.language) {
      await publishDiscovery();
      await publishStates(models());
    }
    if (keyChanged || config.refreshMinutes !== previous.refreshMinutes) {
      nextPollAt = 0;
      await tick();
    } else {
      refreshWidgets();
    }
  });

  gladys.on('connected', async () => {
    const raw = gladys.config ?? {};
    config = normalizeConfig(raw);
    language = readLanguage(raw, language);
    api.setKey(config.apiKey);
    lastStatus = null;
    lastDiscovery = null;
    nextPollAt = 0;
    running = (async () => {
      await poll('connected');
      await readWebhooks();
    })();
    await running;
    if (tickMs > 0 && timer === null) {
      timer = setInterval(() => {
        running = tick().catch((err) => logger.error('Tick failed', err));
      }, tickMs);
      timer.unref?.();
    }
  });

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  gladys.handleShutdown(async (signal) => {
    logger.info(`Received ${signal} -> graceful shutdown`);
    stop();
    await running;
    state.save();
  });

  return {
    poll,
    tick,
    stop,
    state,
    devices: () => models(),
    connection: () => connection,
    pending,
    followUps: () => [...followUps],
    webhook,
    isOffline,
  };
}

export {
  ACTIONS,
  WEBHOOK_KEY,
  TICK_MS,
  FOLLOW_UPS_MS,
  PENDING_MS,
  EXPECTED_MS,
  MIN_MANUAL_GAP_MS,
  REFUSED_RETRY_MS,
  MAX_PAUSE_MS,
  TRIGGERS,
  createApp,
};
