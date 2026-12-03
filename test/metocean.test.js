// -----------------------------------------------------------------------------
// The Point Forecast API client: the request, the error of every status, the
// key kept out of every message. The 401 bodies are real answers of the API.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_ENDPOINT, MetOceanError, buildRequest, fetchForecast } from '../src/metocean.js';
import { townById } from '../src/towns.js';
import { API_KEY, document, fixture } from './helpers/world.js';

const town = townById('wellington');
const window = { from: Date.parse('2026-12-02T11:00:00Z'), to: Date.parse('2026-12-04T11:00:00Z') };

const answering =
  (status, body) =>
  async (...args) => {
    answering.last = args;
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  };

async function failure(fetch) {
  try {
    await fetchForecast({ apiKey: API_KEY, town, ...window, fetch });
  } catch (err) {
    assert.ok(err instanceof MetOceanError);
    assert.ok(!err.message.includes(API_KEY));
    return err;
  }
  assert.fail('no error');
}

test('one POST, the key in the header only', async () => {
  const doc = await fetchForecast({
    apiKey: API_KEY,
    town,
    ...window,
    fetch: answering(200, document('wellington')),
  });
  assert.equal(doc.dimensions.time.data.length, 48);
  const [url, init] = answering.last;
  assert.equal(url, API_ENDPOINT);
  assert.ok(!url.includes(API_KEY));
  assert.equal(init.method, 'POST');
  assert.equal(init.headers['x-api-key'], API_KEY);
  assert.deepEqual(JSON.parse(init.body), buildRequest(town, window.from, window.to));
});

test('every status has its error code', async () => {
  const cases = [
    [401, fixture('401-invalid-key.json'), 'invalid_key'],
    [401, fixture('401-no-key.json'), 'invalid_key'],
    [402, '', 'forbidden'],
    [403, '{"message":"Forbidden"}', 'forbidden'],
    [429, '', 'rate_limit'],
    [400, '["400 bad variable"]', 'request'],
    [500, 'oops', 'http'],
    [200, 'not json', 'decode'],
    [200, { variables: {} }, 'decode'],
  ];
  for (const [status, body, code] of cases) {
    const err = await failure(answering(status, body));
    assert.equal(err.code, code, `${status} ${body}`);
  }
  const refused = await failure(answering(401, fixture('401-invalid-key.json')));
  assert.match(refused.message, /401 Unauthorized/);
});

test('network failures and timeouts', async () => {
  const refused = await failure(async () => {
    throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
  });
  assert.equal(refused.code, 'network');
  assert.match(refused.message, /ENOTFOUND/);
  const slow = await failure(async () => {
    throw new DOMException('timeout', 'TimeoutError');
  });
  assert.equal(slow.code, 'timeout');
});
