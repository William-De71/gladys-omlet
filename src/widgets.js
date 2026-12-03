// -----------------------------------------------------------------------------
// Dashboard widgets, built from the last reading (no request to Omlet).
//
//   - coop:   every Omlet device (or the ones chosen in the widget settings)
//             as a list: door open / closed with the time of the last move, a
//             badge (open, closed, on its way, fault, offline), the details on
//             tap (schedule, light level, battery, Wi-Fi…), and the buttons
//             "Open" / "Close" for every door shown, and "Refresh";
//   - status: the connection to the Omlet API, the doors open, the lowest
//             battery, the instant updates through Gladys Plus, and "Refresh".
//
// The content stays within the budget of the core (8 components, 1 focal,
// 2 texts, 1 status, 4 buttons) and every text exists in the four languages
// (test/widgets.test.js runs validateWidgetContent on them).
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { hasFault, isOffline, MOVING_STATES, PENDING_STATES } from './omlet.js';
import { doorStateText, faultText } from './device.js';
import { t, ago, formatNumber } from './i18n.js';

const WIDGETS = { COOP: 'coop', STATUS: 'status' };
const WIDGET_ACTIONS = { OPEN_ALL: 'open_all', CLOSE_ALL: 'close_all', REFRESH: 'refresh' };
// A list card holds 8 rows at most.
const MAX_ITEMS = 8;
const TTL_SECONDS = 60;

const isFahrenheit = (units) => units === 'us' || units === 'imperial';

/**
 * @description A temperature in the unit of the user: "20.5 °C", "68.9 °F".
 * @param {number|null} celsius - The temperature.
 * @param {string} units - metric or us.
 * @param {string} language - The language.
 * @returns {string} The text ("—" when unknown).
 */
function formatTemperature(celsius, units, language) {
  if (celsius === null || celsius === undefined) return '—';
  if (isFahrenheit(units)) return `${formatNumber((celsius * 9) / 5 + 32, language)} °F`;
  return `${formatNumber(celsius, language)} °C`;
}

/**
 * @description The day of an instant in a timezone ("2026-12-03").
 * @param {number} ms - The instant.
 * @param {string} timezone - IANA timezone.
 * @returns {string} The day.
 */
function dayOf(ms, timezone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(ms);
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/**
 * @description An instant as the user reads it: "07:12" today, "Tue 20:41"
 * within a week, "28 Nov 20:41" before.
 * @param {number|null} ms - The instant.
 * @param {object} options - Options.
 * @param {string} options.language - The language.
 * @param {string} options.timezone - IANA timezone.
 * @param {number} options.now - Now (ms).
 * @returns {string} The text ("—" when unknown).
 */
function formatWhen(ms, { language, timezone, now }) {
  if (!ms) return '—';
  const locale = ['en', 'fr', 'de', 'es'].includes(language) ? language : 'en';
  const options = { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  try {
    if (dayOf(ms, timezone) === dayOf(now, timezone)) {
      return new Intl.DateTimeFormat(locale, options).format(ms);
    }
    if (now - ms < 6 * 24 * 60 * 60 * 1000 && ms <= now) {
      return new Intl.DateTimeFormat(locale, { ...options, weekday: 'short' }).format(ms);
    }
    return new Intl.DateTimeFormat(locale, { ...options, day: 'numeric', month: 'short' }).format(
      ms,
    );
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

/**
 * @description The main door-like part of a device (the coop door, else the
 * feeder flap).
 * @param {object} model - A parsed device.
 * @returns {object|null} The part.
 */
const mainDoor = (model) => model.door ?? model.feeder ?? null;

/**
 * @description The badge of a device: what it does now.
 * @param {object} model - A parsed device.
 * @param {string|null} waiting - A command not applied yet (open, close…).
 * @param {string} language - The language.
 * @returns {{text: string, color: string}|undefined} The badge.
 */
function badgeOf(model, waiting, language) {
  const door = mainDoor(model);
  if (isOffline(model) === true) {
    return { text: t('badgeOffline', language), color: WIDGET_COLORS.DANGER };
  }
  if (door && hasFault(door)) {
    return { text: t('badgeFault', language), color: WIDGET_COLORS.DANGER };
  }
  if (waiting || (door && (PENDING_STATES.has(door.state) || MOVING_STATES.has(door.state)))) {
    return { text: t('badgeWaiting', language), color: WIDGET_COLORS.WARNING };
  }
  if (door?.state === 'open')
    return { text: t('badgeOpen', language), color: WIDGET_COLORS.SUCCESS };
  if (door?.state === 'closed') {
    return { text: t('badgeClosed', language), color: WIDGET_COLORS.NEUTRAL };
  }
  if (model.fan?.on === true) return { text: t('badgeOn', language), color: WIDGET_COLORS.INFO };
  if (model.fan?.on === false) {
    return { text: t('badgeOff', language), color: WIDGET_COLORS.NEUTRAL };
  }
  return undefined;
}

/**
 * @description The way a door opens or closes: "07:30", "light 15 (≤ 21:00)",
 * "manual".
 * @param {string|null} mode - light, time or manual.
 * @param {string|null} time - HH:MM.
 * @param {number|null} level - Light level.
 * @param {string} language - The language.
 * @returns {string|null} The text.
 */
function scheduleText(mode, time, level, language) {
  if (mode === 'time') return time ?? t('modeTime', language);
  if (mode === 'manual') return t('modeManual', language);
  if (mode === 'light') {
    const light = t('modeLight', language, { level: level ?? '—' });
    return time ? `${light} (${t('modeLatest', language, { time })})` : light;
  }
  return null;
}

/**
 * @description The one-line summary of a device.
 * @param {object} model - A parsed device.
 * @param {object} options - Options (language, timezone, now, units).
 * @returns {string} The summary.
 */
function summaryOf(model, options) {
  const { language } = options;
  const door = mainDoor(model);
  if (door) {
    // The badge tells open / closed: the line tells since when.
    const at = door.state === 'closed' ? door.lastCloseAt : door.lastOpenAt;
    const parts = [
      (door.state === 'open' || door.state === 'closed') && at
        ? t('since', language, { when: formatWhen(at, options) })
        : (doorStateText(door.state, language) ?? '—'),
    ];
    if (model.feeder && model.feeder.feedLevel !== null) {
      parts.push(t('feedShort', language, { n: model.feeder.feedLevel }));
    }
    const line = parts.join(' · ');
    return line.charAt(0).toUpperCase() + line.slice(1);
  }
  if (model.fan) {
    return [
      formatTemperature(model.fan.temperature, options.units, language),
      model.fan.humidity === null ? null : `${formatNumber(model.fan.humidity, language)} %`,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return model.type;
}

/**
 * @description The details of a device, shown when its row is tapped.
 * @param {object} model - A parsed device.
 * @param {object} options - Options (language, timezone, now, units).
 * @returns {string} One fact per line.
 */
function detailsOf(model, options) {
  const { language } = options;
  const lines = [];
  // French typography: a space before the colon.
  const separator = language === 'fr' ? ' : ' : ': ';
  const line = (key, value) => {
    if (value === null || value === undefined || value === '') return;
    lines.push(`${t(key, language)}${separator}${value}`);
  };
  for (const part of ['door', 'feeder']) {
    const door = model[part];
    if (!door) continue;
    const prefix = part === 'door' ? 'detailDoor' : 'detailFeeder';
    line(prefix, doorStateText(door.state, language));
    if (hasFault(door)) line('detailFault', faultText(door.fault, language));
    line('detailLastOpen', door.lastOpenAt ? formatWhen(door.lastOpenAt, options) : null);
    line('detailLastClose', door.lastCloseAt ? formatWhen(door.lastCloseAt, options) : null);
    if (part === 'feeder' && door.feedLevel !== null) line('detailFeed', `${door.feedLevel} %`);
  }
  if (model.schedule) {
    const s = model.schedule;
    line('detailOpens', scheduleText(s.openMode, s.openTime, s.openLightLevel, language));
    line('detailCloses', scheduleText(s.closeMode, s.closeTime, s.closeLightLevel, language));
  }
  if (model.door && model.door.lightLevel !== null) line('detailLight', model.door.lightLevel);
  if (model.light) {
    line('detailCoopLight', t(model.light.on ? 'stateOn' : 'stateOff', language));
  }
  if (model.fan) {
    line(
      'detailFan',
      model.fan.on === null ? null : t(model.fan.on ? 'stateOn' : 'stateOff', language),
    );
    line('detailTemperature', formatTemperature(model.fan.temperature, options.units, language));
    line(
      'detailHumidity',
      model.fan.humidity === null ? null : `${formatNumber(model.fan.humidity, language)} %`,
    );
  }
  line('detailBattery', model.battery === null ? null : `${model.battery} %`);
  line('detailPower', model.powerSource ? t(`power_${model.powerSource}`, language) : null);
  line('detailWifi', model.wifiDbm === null || model.wifiDbm === 0 ? null : `${model.wifiDbm} dBm`);
  if (model.overnightSleep?.enabled && model.overnightSleep.start && model.overnightSleep.end) {
    line('detailSleep', `${model.overnightSleep.start} – ${model.overnightSleep.end}`);
  }
  line('detailFirmware', model.firmware);
  return lines.join('\n');
}

/**
 * @description The coop widget.
 * @param {object} options - Options.
 * @param {Array<{model: object, name: string, waiting: string|null}>} options.devices - The devices to show.
 * @param {number} options.hidden - Devices left out (more than 8).
 * @param {string} options.connection - ok, unconfigured, refused, rate_limited, error, unknown.
 * @param {number} options.lastSuccessAt - Last successful reading (ms, 0: never).
 * @param {string} options.language - The language.
 * @param {string} [options.units] - metric or us.
 * @param {string} options.timezone - IANA timezone.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildCoopWidget({
  devices,
  hidden = 0,
  connection,
  lastSuccessAt,
  language,
  units = 'metric',
  timezone,
  now,
}) {
  const options = { language, units, timezone, now };
  const components = [];
  if (lastSuccessAt) {
    components.push({
      type: 'text',
      variant: 'caption',
      text:
        hidden > 0
          ? t('captionUpdatedHidden', language, {
              ago: ago(lastSuccessAt, now, language),
              n: hidden,
            })
          : t('captionUpdated', language, { ago: ago(lastSuccessAt, now, language) }),
    });
  }
  if (devices.length > 0) {
    components.push({
      type: 'card-list',
      display: 'list',
      items: devices.slice(0, MAX_ITEMS).map(({ model, name, waiting }) => {
        const badge = badgeOf(model, waiting, language);
        return {
          title: name.slice(0, 60),
          subtitle: summaryOf(model, options),
          ...(badge ? { badge } : {}),
          description: detailsOf(model, options),
        };
      }),
    });
    if (devices.some(({ model }) => model.door || model.feeder)) {
      components.push(
        {
          type: 'button',
          label: t('buttonOpen', language),
          icon: 'sunrise',
          style: 'primary',
          action: { key: WIDGET_ACTIONS.OPEN_ALL, confirm: true },
        },
        {
          type: 'button',
          label: t('buttonClose', language),
          icon: 'sunset',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.CLOSE_ALL, confirm: true },
        },
      );
    }
  } else {
    const key = connection === 'ok' ? 'emptyDevices' : `connection_${connection}_hint`;
    components.push({ type: 'text', variant: 'body', text: t(key, language) });
  }
  components.push({
    type: 'button',
    label: t('buttonRefresh', language),
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.REFRESH },
  });
  return { ttl_seconds: TTL_SECONDS, components };
}

const CONNECTION_COLOR = {
  ok: WIDGET_COLORS.SUCCESS,
  unconfigured: WIDGET_COLORS.WARNING,
  refused: WIDGET_COLORS.DANGER,
  rate_limited: WIDGET_COLORS.WARNING,
  error: WIDGET_COLORS.DANGER,
  unknown: WIDGET_COLORS.NEUTRAL,
};

/**
 * @description The connection widget.
 * @param {object} options - Options.
 * @param {string} options.connection - ok, unconfigured, refused, rate_limited, error, unknown.
 * @param {object[]} options.models - Every parsed device.
 * @param {number} options.lastSuccessAt - Last successful reading (ms, 0: never).
 * @param {number} options.refreshMinutes - The reading interval.
 * @param {{available: boolean, lastEventAt: number}} options.webhook - Gladys Plus webhook.
 * @param {number} options.pausedUntil - End of a slow-down (ms, 0: none).
 * @param {string} options.language - The language.
 * @param {number} options.now - Now (ms).
 * @returns {object} The content.
 */
function buildStatusWidget({
  connection,
  models,
  lastSuccessAt,
  refreshMinutes,
  webhook = { available: false, lastEventAt: 0 },
  pausedUntil = 0,
  language,
  now,
}) {
  const doors = models.map(mainDoor).filter(Boolean);
  const open = doors.filter((door) => door.state === 'open').length;
  const batteries = models.map((model) => model.battery).filter((value) => value !== null);
  const lowest = batteries.length ? Math.min(...batteries) : null;
  const components = [
    {
      type: 'value',
      value: `${open}/${doors.length}`,
      label: t('tileOpen', language),
      icon: 'sunrise',
      color: open > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
    {
      type: 'value',
      value: lowest === null ? '—' : lowest,
      ...(lowest === null ? {} : { unit: '%' }),
      label: t('tileBattery', language),
      icon: 'battery',
      color:
        lowest === null
          ? WIDGET_COLORS.NEUTRAL
          : lowest < 20
            ? WIDGET_COLORS.DANGER
            : lowest < 40
              ? WIDGET_COLORS.WARNING
              : WIDGET_COLORS.SUCCESS,
    },
  ];
  const rows = [
    {
      label: t('rowConnection', language),
      value: t(`connection_${connection}`, language),
      color: CONNECTION_COLOR[connection] ?? WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowLastReading', language),
      value: ago(lastSuccessAt, now, language),
      color: WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowInterval', language),
      value: t('everyMinutes', language, { n: refreshMinutes }),
      color: WIDGET_COLORS.NEUTRAL,
    },
    {
      label: t('rowWebhook', language),
      value: !webhook.available
        ? t('webhookOff', language)
        : webhook.lastEventAt
          ? t('webhookLast', language, { ago: ago(webhook.lastEventAt, now, language) })
          : t('webhookWaiting', language),
      color: webhook.lastEventAt ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
    },
  ];
  if (pausedUntil > now) {
    rows.push({
      label: t('rowPaused', language),
      value: t('inMinutes', language, { n: Math.ceil((pausedUntil - now) / 60000) }),
      color: WIDGET_COLORS.WARNING,
    });
  }
  components.push({ type: 'status', items: rows });
  if (connection !== 'ok' && connection !== 'unknown') {
    components.push({
      type: 'text',
      variant: 'body',
      text: t(`connection_${connection}_hint`, language),
    });
  }
  components.push({
    type: 'button',
    label: t('buttonRefresh', language),
    icon: 'refresh-cw',
    style: 'secondary',
    action: { key: WIDGET_ACTIONS.REFRESH },
  });
  return { ttl_seconds: TTL_SECONDS, components };
}

export {
  WIDGETS,
  WIDGET_ACTIONS,
  MAX_ITEMS,
  formatTemperature,
  formatWhen,
  dayOf,
  badgeOf,
  scheduleText,
  summaryOf,
  detailsOf,
  buildCoopWidget,
  buildStatusWidget,
};
