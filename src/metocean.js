// -----------------------------------------------------------------------------
// MetService Point Forecast API client (MetOcean Solutions, a MetService
// company): https://forecast-docs.metoceanapi.com/docs/
//
// One POST /point/time per town: hourly values of VARIABLES over the window
// asked (local midnight today to local midnight after tomorrow, New Zealand
// time). The API picks the best model for the point (the 4 km New Zealand
// models first). Pricing is per variable and point of a request, whatever the
// number of hours: one request per town costs VARIABLES.length "API units".
//
// The key travels in the `x-api-key` header only: never in a URL, a log or an
// error message.
// -----------------------------------------------------------------------------

export const API_ENDPOINT = 'https://forecast-v2.metoceanapi.com/point/time';
export const REQUEST_TIMEOUT_MS = 15_000;

// Wind comes as its two components (charged as such): speed and direction
// are computed here, as the API documentation explains.
export const VARIABLES = [
  'air.temperature.at-2m',
  'air.humidity.at-2m',
  'air.pressure.at-sea-level',
  'wind.speed.eastward.at-10m',
  'wind.speed.northward.at-10m',
  'wind.speed.gust.at-10m',
  'precipitation.rate',
  'cloud.cover',
];

export class MetOceanError extends Error {
  /**
   * @param {'invalid_key'|'forbidden'|'rate_limit'|'request'|'http'|'network'|'timeout'|'decode'} code
   * @param {string} message never contains the key
   */
  constructor(code, message) {
    super(message);
    this.name = 'MetOceanError';
    this.code = code;
  }
}

/** The request body for one town. */
export function buildRequest(town, from, to) {
  return {
    points: [{ lat: town.latitude, lon: town.longitude }],
    variables: VARIABLES,
    time: { from: iso(from), to: iso(to), interval: '1h' },
  };
}

// "2026-12-03T11:00:00Z": the API wants whole seconds.
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/** A short, key-free reason from an error body (`["401 Unauthorized"]`, `{"message": ...}`). */
function reason(body, apiKey) {
  let text = body;
  try {
    const parsed = JSON.parse(body);
    text = Array.isArray(parsed) ? parsed.join(' ') : (parsed?.message ?? parsed?.error ?? body);
  } catch {
    // not JSON: keep the text
  }
  const clean = String(text).replace(/\s+/g, ' ').trim();
  return (apiKey ? clean.replaceAll(apiKey, '***') : clean).slice(0, 120);
}

/**
 * One request for one town.
 * @param {object} options
 * @param {string} options.apiKey
 * @param {{ latitude, longitude }} options.town
 * @param {number} options.from ms, start of the window (UTC instant)
 * @param {number} options.to ms, end of the window (excluded)
 * @param {typeof fetch} [options.fetch]
 * @param {number} [options.timeoutMs]
 * @returns {Promise<object>} the raw API answer
 */
export async function fetchForecast({
  apiKey,
  town,
  from,
  to,
  fetch = globalThis.fetch,
  timeoutMs = REQUEST_TIMEOUT_MS,
}) {
  let response;
  try {
    response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(buildRequest(town, from, to)),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new MetOceanError('timeout', `MetService did not answer within ${timeoutMs / 1000} s`);
    }
    const cause = err?.cause?.code ?? err?.cause?.message ?? err?.name ?? 'error';
    throw new MetOceanError('network', `MetService is unreachable (${cause})`);
  }
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    const status = response.status;
    if (status === 401) {
      throw new MetOceanError('invalid_key', `the API key was refused (${reason(body, apiKey)})`);
    }
    if (status === 402 || status === 403) {
      throw new MetOceanError('forbidden', `the API key may not ask this (HTTP ${status})`);
    }
    if (status === 429) {
      throw new MetOceanError('rate_limit', 'too many requests (HTTP 429)');
    }
    if (status >= 400 && status < 500) {
      throw new MetOceanError(
        'request',
        `the request was refused (HTTP ${status}: ${reason(body, apiKey)})`,
      );
    }
    throw new MetOceanError('http', `MetService answered HTTP ${status}`);
  }
  let document;
  try {
    document = JSON.parse(await response.text());
  } catch {
    throw new MetOceanError('decode', 'MetService sent an answer that is not JSON');
  }
  if (!Array.isArray(document?.dimensions?.time?.data) || !document?.variables) {
    throw new MetOceanError('decode', 'MetService sent no time series');
  }
  return document;
}
