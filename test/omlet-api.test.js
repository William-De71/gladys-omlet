// The HTTP client on a fake fetch: Bearer key, errors, the action URL
// guard, spacing of the requests. Never the network.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  API_URL,
  MIN_INTERVAL_MS,
  KeyError,
  RateLimitError,
  ApiError,
  NetworkError,
  actionPath,
} from '../src/omlet-api.js';
import { apiWithFetch, DEVICES } from './helpers/fixtures.js';

test('reads the devices with the key as a Bearer token', async () => {
  const { api, fetch } = apiWithFetch(() => ({ body: DEVICES }));
  api.setKey('  the-key  ');
  assert.equal(api.hasKey(), true);
  const devices = await api.getDevices();
  assert.equal(devices.length, 3);
  const [request] = fetch.requests;
  assert.equal(request.url, `${API_URL}/device`);
  assert.equal(request.method, 'GET');
  assert.equal(request.headers.Authorization, 'Bearer the-key');
  assert.equal(api.requestsLastHour(), 1);
});

test('no key: nothing is sent', async () => {
  const { api, fetch } = apiWithFetch(() => ({ body: [] }));
  await assert.rejects(
    api.getDevices(),
    (err) => err instanceof KeyError && err.reason === 'MISSING',
  );
  assert.equal(fetch.requests.length, 0);
});

test('401 -> KeyError, 429 -> RateLimitError, 5xx -> ApiError, network -> NetworkError', async () => {
  const answers = [
    { status: 401, body: { message: 'Authorization information is missing or invalid.' } },
    { status: 429 },
    { status: 503, body: { message: 'Maintenance' } },
  ];
  const { api } = apiWithFetch((url, init, n) => answers[n - 1]);
  api.setKey('k');
  await assert.rejects(
    api.getDevices(),
    (err) => err instanceof KeyError && err.reason === 'REFUSED',
  );
  await assert.rejects(api.getDevices(), RateLimitError);
  await assert.rejects(
    api.getDevices(),
    (err) => err instanceof ApiError && err.status === 503 && /Maintenance/.test(err.message),
  );
  const broken = apiWithFetch(() => {
    throw Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  });
  broken.api.setKey('k');
  await assert.rejects(broken.api.getDevices(), (err) => err instanceof NetworkError);
});

test('the key never appears in an error', async () => {
  const { api } = apiWithFetch(() => ({ status: 401, body: { message: 'bad key' } }));
  api.setKey('super-secret-key');
  const err = await api.getDevices().catch((e) => e);
  assert.doesNotMatch(`${err.message} ${err.stack}`, /super-secret-key/);
});

test('an action goes to the advertised URL, only on the Omlet API', async () => {
  const { api, fetch } = apiWithFetch(() => ({ status: 204 }));
  api.setKey('k');
  await api.performAction('/device/NsAKflxaCkDLkiO9/action/open');
  await api.performAction('https://x107.omlet.co.uk/api/v1/device/NsAKflxaCkDLkiO9/action/close');
  assert.deepEqual(
    fetch.requests.map((r) => [r.method, r.url]),
    [
      ['POST', `${API_URL}/device/NsAKflxaCkDLkiO9/action/open`],
      ['POST', `${API_URL}/device/NsAKflxaCkDLkiO9/action/close`],
    ],
  );
  await assert.rejects(api.performAction('https://evil.example/device/x/action/open'), ApiError);
  await assert.rejects(api.performAction('/account'), ApiError);
  assert.equal(fetch.requests.length, 2, 'the key never leaves for another host');
  assert.equal(actionPath('device/abc/action/on'), '/device/abc/action/on');
  assert.equal(actionPath('//device/abc/action/on'), '/device/abc/action/on');
  assert.equal(actionPath('/device/../action/on'), null);
});

test('a configuration is a PATCH of the given part only', async () => {
  const { api, fetch } = apiWithFetch(() => ({ status: 204 }));
  api.setKey('k');
  await api.updateConfiguration('NsAKflxaCkDLkiO9', { door: { closeTime: '18:00' } });
  const [request] = fetch.requests;
  assert.equal(request.method, 'PATCH');
  assert.equal(request.url, `${API_URL}/device/NsAKflxaCkDLkiO9/configuration`);
  assert.deepEqual(JSON.parse(request.body), { door: { closeTime: '18:00' } });
});

test('requests are spaced, one at a time', async () => {
  const { api, clock } = apiWithFetch(() => ({ body: [] }));
  api.setKey('k');
  await Promise.all([api.getDevices(), api.getDevices(), api.getDevices()]);
  assert.deepEqual(clock.slept, [MIN_INTERVAL_MS, MIN_INTERVAL_MS]);
});

test('an unexpected device list is an error', async () => {
  const { api } = apiWithFetch(() => ({ body: { devices: [] } }));
  api.setKey('k');
  await assert.rejects(api.getDevices(), ApiError);
});
