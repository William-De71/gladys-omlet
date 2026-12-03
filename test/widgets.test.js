import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import { parseDevices } from '../src/omlet.js';
import {
  buildCoopWidget,
  buildStatusWidget,
  formatWhen,
  summaryOf,
  detailsOf,
  badgeOf,
  scheduleText,
  WIDGET_ACTIONS,
} from '../src/widgets.js';
import { LANGUAGES } from '../src/i18n.js';
import { DEVICES, variant } from './helpers/fixtures.js';

const NOW = Date.parse('2026-12-03T17:10:00Z');
const TZ = 'Europe/Paris';
const STATES = ['ok', 'unknown', 'unconfigured', 'refused', 'rate_limited', 'error'];
const models = parseDevices(DEVICES, TZ);
const [DOOR, FAN, FEEDER] = models;
const entry = (model, waiting = null) => ({ model, name: model.name ?? 'Feeder', waiting });
const coop = (overrides = {}) =>
  buildCoopWidget({
    devices: models.map((model) => entry(model)),
    connection: 'ok',
    lastSuccessAt: NOW - 60000,
    language: 'en',
    timezone: TZ,
    now: NOW,
    ...overrides,
  });
const status = (overrides = {}) =>
  buildStatusWidget({
    connection: 'ok',
    models,
    lastSuccessAt: NOW - 30000,
    refreshMinutes: 5,
    webhook: { available: true, lastEventAt: NOW - 120000 },
    language: 'en',
    now: NOW,
    ...overrides,
  });
const byType = (content, type) => content.components.filter((c) => c.type === type);
const options = (language = 'en') => ({ language, timezone: TZ, now: NOW, units: 'metric' });

test('every content is rendered exactly as sent, in every language and state', () => {
  for (const language of LANGUAGES) {
    for (const units of ['metric', 'us']) {
      assert.deepEqual(validateWidgetContent(coop({ language, units })), [], language);
    }
    const many = Array.from({ length: 8 }, (_, i) =>
      entry({ ...DOOR, id: `${i}`, name: `Coop door with a rather long name number ${i}` }, 'open'),
    );
    assert.deepEqual(validateWidgetContent(coop({ language, devices: many, hidden: 4 })), []);
    for (const connection of STATES) {
      assert.deepEqual(validateWidgetContent(coop({ language, connection, devices: [] })), []);
      for (const webhook of [
        { available: false, lastEventAt: 0 },
        { available: true, lastEventAt: 0 },
      ]) {
        assert.deepEqual(
          validateWidgetContent(
            status({ language, connection, webhook, pausedUntil: NOW + 120000 }),
          ),
          [],
          `${language} ${connection}`,
        );
      }
    }
    assert.deepEqual(validateWidgetContent(status({ language, models: [] })), []);
  }
});

test('coop: a row per device, "Open" / "Close" asking first, Refresh', () => {
  const content = coop();
  const [list] = byType(content, 'card-list');
  assert.deepEqual(
    list.items.map((item) => [item.title, item.badge?.text]),
    [
      ['Coop door', 'Open'],
      ['Coop fan', 'Off'],
      ['Feeder', 'Closed'],
    ],
  );
  // Opened at 08:02 Paris time today.
  assert.equal(list.items[0].subtitle, 'Since 08:02');
  assert.equal(list.items[1].subtitle, '21.5 °C · 68 %');
  assert.equal(list.items[2].subtitle, 'Closed · feed 46 %', 'no move time known: the state');
  const buttons = byType(content, 'button');
  assert.deepEqual(
    buttons.map((b) => [b.action.key, b.action.confirm ?? false]),
    [
      [WIDGET_ACTIONS.OPEN_ALL, true],
      [WIDGET_ACTIONS.CLOSE_ALL, true],
      [WIDGET_ACTIONS.REFRESH, false],
    ],
  );
  const fanOnly = coop({ devices: [entry(FAN)] });
  assert.deepEqual(
    byType(fanOnly, 'button').map((b) => b.action.key),
    [WIDGET_ACTIONS.REFRESH],
    'no door: no Open / Close',
  );
});

test('badges: offline, fault, on its way, open, closed', () => {
  const [offline, fault, pendingDoor] = [
    parseDevices(variant(([d]) => (d.overdueConnection = true)))[0],
    parseDevices(variant(([d]) => (d.state.door.fault = 'blocked')))[0],
    parseDevices(variant(([d]) => (d.state.door.state = 'closepending')))[0],
  ];
  assert.equal(badgeOf(offline, null, 'fr').text, 'Hors ligne');
  assert.equal(badgeOf(fault, null, 'de').text, 'Fehler');
  assert.equal(badgeOf(pendingDoor, null, 'es').text, 'En curso');
  assert.equal(badgeOf(DOOR, 'close', 'en').text, 'On its way', 'a command not applied yet');
  for (const language of LANGUAGES) {
    for (const model of [DOOR, FAN, FEEDER, offline]) {
      const badge = badgeOf(model, null, language);
      if (badge) assert.ok(badge.text.length <= 16, `${language}: ${badge.text}`);
    }
  }
});

test('details: the schedule, the light, the battery, the overnight sleep', () => {
  const fr = detailsOf(DOOR, options('fr')).split('\n');
  assert.ok(fr.includes('Trappe : Ouverte'), fr.join(' | '));
  assert.ok(fr.includes('Ouverture : luminosité 15 (au plus tard 08:30)'), fr.join(' | '));
  assert.ok(fr.includes('Fermeture : 17:45'));
  assert.ok(fr.includes('Lampe : éteint'));
  assert.ok(fr.includes('Batterie : 83 %'));
  assert.ok(fr.includes('Veille de nuit : 22:00 – 06:00'));
  assert.ok(fr.includes('Wi-Fi : -61 dBm'));
  const en = detailsOf(FAN, { ...options('en'), units: 'us' });
  assert.match(en, /Temperature: 70.7 °F/);
  assert.match(en, /Power: mains adapter/);
  assert.equal(scheduleText('manual', null, null, 'en'), 'manual');
  assert.equal(scheduleText(null, null, null, 'en'), null);
});

test('times: today as HH:MM, then the weekday, then the date', () => {
  const opts = options('en');
  assert.equal(formatWhen(Date.parse('2026-12-03T07:02:00Z'), opts), '08:02');
  assert.match(formatWhen(Date.parse('2026-12-01T16:21:00Z'), opts), /^Tue,? 17:21$/);
  assert.match(formatWhen(Date.parse('2026-11-20T16:21:00Z'), opts), /20 Nov|Nov 20/);
  assert.equal(formatWhen(null, opts), '—');
  assert.equal(summaryOf(DOOR, options('de')), 'Seit 08:02');
});

test('status: doors open, lowest battery, webhook, connection, slow-down', () => {
  const content = status();
  const tiles = byType(content, 'value');
  assert.deepEqual(
    tiles.map((tile) => [tile.label, tile.value]),
    [
      ['Doors open', '1/2'],
      ['Lowest battery', 55],
    ],
  );
  const [rows] = byType(content, 'status');
  assert.deepEqual(
    rows.items.map((row) => row.value),
    ['Connected', 'just now', 'every 5 min', '2 min ago'],
  );
  const off = byType(status({ webhook: { available: false, lastEventAt: 0 } }), 'status')[0];
  assert.equal(off.items[3].value, 'no Gladys Plus');
  const paused = status({ connection: 'rate_limited', pausedUntil: NOW + 180000 });
  assert.equal(byType(paused, 'status')[0].items.at(-1).value, 'in 3 min');
  assert.equal(byType(paused, 'text').length, 1, 'the hint');
  assert.equal(byType(status({ models: [] }), 'value')[1].value, '—');
});
