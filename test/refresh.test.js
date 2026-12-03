// -----------------------------------------------------------------------------
// The container's own refresh (Gladys#3198): a one-minute tick requests a
// town once per period, moves the values on every hour from the forecast
// kept, fires "Rain expected" once per rainy spell, and survives a restart.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_KEY, HOUR, NOW, createAll, createWorld, lastState, settle } from './helpers/world.js';

const MINUTE = 60_000;

async function running(t, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: options.start ?? NOW });
  const world = await createWorld({ timers: true, now: () => Date.now(), ...options });
  t.after(() => world.stop());
  await createAll(world);
  await settle(world.app);
  return world;
}

async function tick(t, world, minutes) {
  for (let i = 0; i < minutes; i += 1) {
    t.mock.timers.tick(MINUTE);
    await settle(world.app);
  }
}

test('one request per period; the hour moves on without any request', async (t) => {
  const world = await running(t);
  const first = lastState(world, 'wellington', 'temperature').state;
  assert.equal(world.api.calls.length, 1);
  await tick(t, world, 60);
  assert.equal(world.api.calls.length, 1, 'the 120-minute period is not over');
  const second = lastState(world, 'wellington', 'temperature').state;
  assert.notEqual(second, first, 'the 16:00 value replaced the 15:00 one');
  await tick(t, world, 60);
  assert.equal(world.api.calls.length, 2);
});

test('the core poll is a fallback: no request while the forecast is recent', async (t) => {
  const world = await running(t);
  const [device] = world.gladys.fake.discoveredDevices;
  await world.gladys.fake.poll(device);
  assert.equal(world.api.calls.length, 1);
});

test('"Rain expected" fires once when rain enters the 3-hour window, not at the first look', async (t) => {
  // 09:30 on the 4th (NZDT): dry for the next 3 hours.
  const world = await running(t, {
    start: NOW + 18 * HOUR,
    config: { api_key: API_KEY, towns: ['wellington'], refresh_minutes: '360' },
  });
  assert.equal(world.gladys.fake.sceneEvents.length, 0);
  await tick(t, world, 4 * 60);
  const events = world.gladys.fake.sceneEvents;
  assert.equal(events.length, 1, JSON.stringify(events));
  const [{ key, data }] = events;
  assert.equal(key, 'metservice_rain_expected');
  assert.equal(data.device, 'ext:test-integration:town:wellington');
  assert.equal(data.town, 'Wellington');
  assert.equal(data.starts_at, '2026-12-04T02:00:00.000Z');
  assert.ok(data.minutes > 150 && data.minutes <= 180, `${data.minutes}`);
  assert.equal(data.horizon_hours, 3);
  await tick(t, world, 60);
  assert.equal(world.gladys.fake.sceneEvents.length, 1, 'once per rainy spell');
});

test('a restart neither requests again nor repeats the trigger', async (t) => {
  const world = await running(t, {
    start: NOW + 21 * HOUR,
    config: { api_key: API_KEY, towns: ['wellington'], refresh_minutes: '360' },
  });
  // First look while rain is already expected: recorded, not fired.
  assert.equal(world.gladys.fake.sceneEvents.length, 0);
  await world.stop();
  const again = await createWorld({
    dataDir: world.dataDir,
    devices: world.gladys.fake.discoveredDevices,
    config: { api_key: API_KEY, towns: ['wellington'], refresh_minutes: '360' },
    now: () => Date.now(),
  });
  t.after(() => again.stop());
  await again.app.tick();
  assert.equal(again.api.calls.length, 0, 'the forecast kept in /data is recent');
  assert.equal(again.gladys.fake.sceneEvents.length, 0);
  assert.ok(lastState(again, 'wellington', 'temperature'), 'values published from /data');
});

test('a refused key is retried every 15 minutes, not at every tick', async (t) => {
  const world = await running(t, { routes: { wellington: 401 } });
  const before = world.api.calls.length;
  await tick(t, world, 60);
  const retries = world.api.calls.length - before;
  assert.ok(retries >= 3 && retries <= 5, `${retries} requests in one hour`);
});

test('a new New Zealand day asks for the new window, whatever the period', async (t) => {
  // 23:50 on the 3rd, 6-hour period.
  const world = await running(t, {
    start: NOW + 8 * HOUR + 20 * MINUTE,
    config: { api_key: API_KEY, towns: ['wellington'], refresh_minutes: '360' },
  });
  assert.equal(world.api.calls.length, 1);
  await tick(t, world, 15);
  assert.equal(world.api.calls.length, 2, 'past midnight');
  assert.equal(world.api.calls[1].body.time.from, '2026-12-03T11:00:00Z');
});
