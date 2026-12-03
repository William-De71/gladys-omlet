// -----------------------------------------------------------------------------
// Client of the official Omlet Smart Coop API
// (https://smart.omlet.com/developers/api, OpenAPI document at
// https://smart.omlet.com/developers/api-yaml), with an API key the user
// generates in the Omlet developer console (same e-mail and password as the
// Omlet app) and sends as a Bearer token.
//
//   GET   https://x107.omlet.co.uk/api/v1/whoami                   the account
//   GET   .../device                                              every device, state + configuration + actions
//   POST  .../device/{deviceId}/action/{action}                   queue an action (the URL the device advertises)
//   PATCH .../device/{deviceId}/configuration                     queue a (partial) configuration
//
// - Omlet documents no rate limit; requests still go one at a time, 2 s
//   apart, so a burst of commands never hammers the cloud. A 429 is reported
//   as a RateLimitError for the caller to slow down.
// - 401 `{"message": "Authorization information is missing or invalid…"}`
//   means a wrong or revoked key (KeyError).
// - An action or a configuration is QUEUED by the cloud (200 / 204): the
//   battery-powered device applies it at its next check-in, every 2 to
//   10 minutes, or in the morning after its overnight sleep.
// - The key is never logged nor put in an error message.
// -----------------------------------------------------------------------------

const API_URL = 'https://x107.omlet.co.uk/api/v1';
// Two requests to the API are this far apart at least.
const MIN_INTERVAL_MS = 2 * 1000;
const TIMEOUT_MS = 20 * 1000;
// A 429 asks to wait this long before the next request.
const RATE_LIMIT_WAIT_MS = 5 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
// The only paths an advertised action URL may take (an absolute URL of
// another host is never followed: the key would leave for it).
const ACTION_PATH = /^\/?device\/[A-Za-z0-9_-]+\/action\/[A-Za-z0-9_-]+$/;

/** The API key is missing, wrong or revoked (401). */
class KeyError extends Error {
  /** @param {string} reason - MISSING or REFUSED. */
  constructor(reason) {
    super(`Omlet refused the API key (${reason})`);
    this.name = 'KeyError';
    this.reason = reason;
  }
}

/** Omlet asks to slow down (429). */
class RateLimitError extends Error {
  /** @param {number} retryAfterMs - The wait before the next request. */
  constructor(retryAfterMs) {
    super('Omlet limits the requests');
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/** Any other HTTP error of the API. */
class ApiError extends Error {
  /**
   * @param {number} status - HTTP status.
   * @param {string} [detail] - The message of the API, free of any secret.
   */
  constructor(status, detail = '') {
    super(`Omlet API error ${status}${detail ? ` (${detail})` : ''}`);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

/** The API cannot be reached (DNS, timeout, connection refused). */
class NetworkError extends Error {
  /** @param {string} message - What failed. */
  constructor(message) {
    super(`Omlet API unreachable: ${message}`);
    this.name = 'NetworkError';
  }
}

/**
 * @description The path of an action URL as a device advertises it
 * (`/device/NsAKflxaCkDLkiO9/action/open`, sometimes absolute).
 * @param {string} url - The advertised URL.
 * @returns {string|null} `/device/<id>/action/<name>`, null when it is not one.
 */
function actionPath(url) {
  if (typeof url !== 'string' || !url) return null;
  let path = url.trim();
  if (/^https?:\/\//i.test(path)) {
    let parsed;
    try {
      parsed = new URL(path);
    } catch {
      return null;
    }
    if (parsed.origin !== new URL(API_URL).origin) return null;
    path = parsed.pathname.replace(/^\/api\/v1/, '');
  }
  path = path.replace(/^\/+/, '/');
  if (!path.startsWith('/')) path = `/${path}`;
  return ACTION_PATH.test(path) ? path : null;
}

/**
 * @description Create an Omlet API client.
 * @param {object} [options] - Options.
 * @param {Function} [options.fetchImpl] - `fetch` (tests).
 * @param {Function} [options.now] - `() => ms` (tests).
 * @param {Function} [options.sleep] - `(ms) => Promise` (tests).
 * @param {number} [options.minIntervalMs] - Spacing of two API requests.
 * @param {number} [options.timeoutMs] - Timeout of a request.
 * @param {string} [options.userAgent] - User-Agent header.
 * @returns {object} The client.
 * @example
 * const api = createOmletApi();
 * api.setKey('key');
 * const devices = await api.getDevices();
 */
function createOmletApi({
  fetchImpl = (...args) => fetch(...args),
  now = () => Date.now(),
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  minIntervalMs = MIN_INTERVAL_MS,
  timeoutMs = TIMEOUT_MS,
  userAgent = 'gladys-omlet',
} = {}) {
  let key = '';
  let queue = Promise.resolve();
  let nextSlot = 0;
  const sentAt = [];

  /** @description Forget the requests older than an hour. */
  function prune() {
    const limit = now() - HOUR_MS;
    while (sentAt.length && sentAt[0] < limit) sentAt.shift();
  }

  /**
   * @description Run a task in the queue, spaced from the previous one.
   * @param {Function} task - `() => Promise`.
   * @returns {Promise<unknown>} Its result.
   */
  function enqueue(task) {
    const run = async () => {
      const wait = nextSlot - now();
      if (wait > 0) await sleep(wait);
      try {
        return await task();
      } finally {
        nextSlot = now() + minIntervalMs;
      }
    };
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  }

  /**
   * @description One call to the API (in the queue).
   * @param {string} method - GET, POST or PATCH.
   * @param {string} path - The path, from /api/v1.
   * @param {object} [payload] - The JSON body.
   * @returns {Promise<unknown>} The parsed answer (null without body).
   */
  function call(method, path, payload) {
    return enqueue(async () => {
      if (!key) throw new KeyError('MISSING');
      sentAt.push(now());
      prune();
      let response;
      try {
        response = await fetchImpl(`${API_URL}${path}`, {
          method,
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${key}`,
            'User-Agent': userAgent,
            ...(payload ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(payload ? { body: JSON.stringify(payload) } : {}),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (err) {
        const reason = err?.name === 'TimeoutError' ? 'timeout' : (err?.cause?.code ?? 'network');
        throw new NetworkError(reason);
      }
      const text = await response.text().catch(() => '');
      let body = null;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = null;
        }
      }
      if (response.status === 401) throw new KeyError('REFUSED');
      if (response.status === 429) throw new RateLimitError(RATE_LIMIT_WAIT_MS);
      if (response.status >= 400) {
        const detail = typeof body?.message === 'string' ? body.message.slice(0, 120) : '';
        throw new ApiError(response.status, detail);
      }
      return body;
    });
  }

  return {
    /**
     * @description Use this API key from now on.
     * @param {string} value - The key.
     */
    setKey(value) {
      key = typeof value === 'string' ? value.trim() : '';
    },
    hasKey: () => Boolean(key),
    /** @returns {Promise<object>} The account (`firstName`, `lastName`…). */
    whoami: () => call('GET', '/whoami'),
    /** @returns {Promise<object[]>} Every device of the account. */
    async getDevices() {
      const body = await call('GET', '/device');
      if (!Array.isArray(body)) throw new ApiError(200, 'unexpected device list');
      return body.filter((item) => item && typeof item === 'object');
    },
    /**
     * @description Queue an action, through the URL the device advertises.
     * @param {string} url - The `url` of the action.
     * @returns {Promise<void>} Resolved once the cloud queued it.
     */
    async performAction(url) {
      const path = actionPath(url);
      if (!path) throw new ApiError(400, 'unexpected action URL');
      await call('POST', path);
    },
    /**
     * @description Queue a partial configuration.
     * @param {string} deviceId - The current Omlet deviceId.
     * @param {object} patch - `{ door: { openTime: '07:30' } }`.
     * @returns {Promise<void>} Resolved once the cloud queued it.
     */
    async updateConfiguration(deviceId, patch) {
      await call('PATCH', `/device/${encodeURIComponent(deviceId)}/configuration`, patch);
    },
    /** @returns {number} Requests sent during the last hour. */
    requestsLastHour() {
      prune();
      return sentAt.length;
    },
  };
}

export {
  API_URL,
  MIN_INTERVAL_MS,
  RATE_LIMIT_WAIT_MS,
  KeyError,
  RateLimitError,
  ApiError,
  NetworkError,
  actionPath,
  createOmletApi,
};
