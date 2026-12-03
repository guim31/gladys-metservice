// -----------------------------------------------------------------------------
// A complete test world: the SDK's fake Gladys, a fake Point Forecast API
// serving the fixtures (test/fixtures/metocean), a temporary /data, and the
// integration wired on top through registerHandlers — the very wiring of
// index.js. The clock is fixed in the fixtures' window: 3 December 2026,
// 15:30 New Zealand time.
// -----------------------------------------------------------------------------

import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../../src/app.js';
import { Store } from '../../src/store.js';

// LOG_LEVEL is read on every log call: keep the test output readable
// (LOG_LEVEL=debug npm test shows the integration's lines).
process.env.LOG_LEVEL ??= 'silent';

export const API_KEY = 'test-key-0123456789';
// 2026-12-03 15:30 NZDT (UTC+13).
export const NOW = Date.parse('2026-12-03T02:30:00Z');
export const HOUR = 3_600_000;

export function fixture(name) {
  return readFileSync(new URL(`../fixtures/metocean/${name}`, import.meta.url), 'utf8');
}

export const document = (name) => JSON.parse(fixture(`${name}.json`));

/**
 * A fake Point Forecast API: `routes` maps a town id (by its coordinates) to
 * a document, a status number, an Error, or a function returning one.
 */
export function createFakeApi(routes = {}) {
  const calls = [];
  const byPoint = {
    '-41.29,174.78': 'wellington',
    '-36.85,174.76': 'auckland',
    '-43.53,172.64': 'christchurch',
    '-45.87,170.5': 'dunedin',
    '-37.79,175.28': 'hamilton',
    '-39.49,176.91': 'napier',
  };
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const point = body.points[0];
    const town = byPoint[`${point.lat},${point.lon}`] ?? 'unknown';
    calls.push({ url, town, key: init.headers['x-api-key'], body });
    let answer = routes[town] ?? routes['*'];
    if (typeof answer === 'function') {
      answer = answer(town);
    }
    if (answer instanceof Error) {
      throw answer;
    }
    if (answer === undefined) {
      return new Response('["404 Not Found"]', { status: 404 });
    }
    if (typeof answer === 'number') {
      return new Response(answer === 401 ? fixture('401-invalid-key.json') : 'error', {
        status: answer,
      });
    }
    return new Response(JSON.stringify(answer), { status: 200 });
  };
  return { fetch, calls, routes };
}

/**
 * @param {object} [options]
 * @param {object} [options.config] raw integration config
 * @param {object} [options.routes] fake API routes
 * @param {Array} [options.devices] devices already created in Gladys
 * @param {string} [options.dataDir]
 * @param {boolean} [options.timers]
 * @param {boolean} [options.connect]
 * @param {() => number} [options.now]
 */
export async function createWorld({
  config = { api_key: API_KEY, towns: ['wellington'] },
  routes = { wellington: document('wellington'), auckland: document('auckland') },
  devices = [],
  dataDir = mkdtempSync(join(tmpdir(), 'gladys-metservice-')),
  timers = false,
  connect = true,
  now = () => NOW,
} = {}) {
  const api = createFakeApi(routes);
  const gladys = createFakeGladys({ config, devices });
  const integration = registerHandlers(gladys, {
    store: new Store(dataDir),
    fetch: api.fetch,
    timers,
    now,
  });
  if (connect) {
    await gladys.connect();
    await integration.ready;
  }
  return { gladys, api, ...integration, dataDir };
}

/** The user adds every discovered device in Gladys. */
export async function createAll(world) {
  for (const device of world.gladys.fake.discoveredDevices) {
    await world.gladys.fake.deviceCreated(device);
  }
}

/** Let the work started by a fired timer run to its end (requests, writes under /data). */
export async function settle(app) {
  for (let i = 0; i < 20; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
    await Promise.allSettled([...app.inFlight.values()]);
    await app.store.flush();
  }
}

/** The last state published for a feature key of a town. */
export function lastState(world, town, key) {
  return world.gladys.fake.states
    .filter((state) => state.device_feature_external_id.endsWith(`:town:${town}:${key}`))
    .at(-1);
}
