// Widget contents for the generated illustrations, built by the real code of
// the integration: the app itself (src/app.js) wired to the fake Gladys of the
// SDK and the fake Omlet API of the tests (test/helpers/fixtures.js: a coop
// door with its light, a coop fan, a feeder), on a made-up Thursday,
// 3 December 2026 at 16:10 in Paris, with a Gladys Plus webhook event four
// minutes ago. Never real data.
// Written as JSON for render.js: node gen.mjs <repo> <out.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repo, out] = process.argv.slice(2);
const load = (file) => import(pathToFileURL(join(repo, file)).href);
const { createApp } = await load('src/app.js');
const { LANGUAGES } = await load('src/i18n.js');
const { fakeApi } = await load('test/helpers/fixtures.js');
const { createFakeGladys } = await import(
  pathToFileURL(join(repo, 'node_modules/@gladysassistant/integration-sdk/lib/testing.js')).href
);

const manifest = JSON.parse(readFileSync(join(repo, 'gladys-assistant-integration.json'), 'utf8'));
const WIDGET_KEYS = ['coop', 'status'];
const NOW = Date.UTC(2026, 11, 3, 15, 10, 0);
const WEBHOOKS = {
  available: true,
  webhooks: [{ key: 'events', mode: 'fire_and_forget', url: 'https://example.invalid/events' }],
};

/**
 * @description One language: the two widgets.
 * @param {string} language - Language.
 * @returns {Promise<object>} The widget contents.
 */
async function contents(language) {
  const clock = { now: NOW - 4 * 60 * 1000 };
  const gladys = createFakeGladys({ config: { api_key: 'illustration' }, webhooks: WEBHOOKS });
  createApp(gladys, {
    api: fakeApi(),
    now: () => clock.now,
    statePath: null,
    tickMs: 0,
    timezone: 'Europe/Paris',
  });
  await gladys.connect();
  for (const device of gladys.fake.discoveredDevices) await gladys.fake.deviceCreated(device);
  await gladys.fake.webhook('events', { body: {} });
  clock.now = NOW;
  const result = {};
  for (const key of WIDGET_KEYS) {
    result[key] = (await gladys.fake.widgetGet(key, { language, settings: {} })).data.content;
  }
  await gladys.fake.shutdown();
  return result;
}

const all = {};
for (const language of LANGUAGES) {
  all[language] = await contents(language);
}

const card = (key) => {
  const widget = manifest.widgets.find((item) => item.key === key);
  return { icon: widget.icon, label: widget.label };
};
writeFileSync(
  out,
  JSON.stringify({
    contents: all,
    images: {},
    cards: Object.fromEntries(WIDGET_KEYS.map((key) => [key, card(key)])),
  }),
);
