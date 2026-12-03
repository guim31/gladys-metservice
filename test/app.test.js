// -----------------------------------------------------------------------------
// The integration against the SDK's fake Gladys and a fake Point Forecast API:
// discovery, states, errors, the connection test and the scene action.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VARIABLES } from '../src/metocean.js';
import {
  API_KEY,
  HOUR,
  NOW,
  createAll,
  createWorld,
  document,
  lastState,
} from './helpers/world.js';

const devicesOf = (world) => world.gladys.fake.discoveredDevices;

test('one device per chosen town, unknown towns ignored, five at most', async () => {
  const world = await createWorld({
    config: {
      api_key: API_KEY,
      towns: [
        'wellington',
        'atlantis',
        'auckland',
        'christchurch',
        'dunedin',
        'napier',
        'hamilton',
      ],
    },
  });
  assert.deepEqual(
    devicesOf(world).map((device) => device.name),
    [
      'MetService Wellington',
      'MetService Auckland',
      'MetService Christchurch',
      'MetService Dunedin',
      'MetService Napier',
    ],
  );
  assert.equal(devicesOf(world)[0].external_id, 'ext:test-integration:town:wellington');
  await world.stop();
});

test('the first connection checks the key with one request, nothing more', async () => {
  const world = await createWorld({
    config: { api_key: API_KEY, towns: ['wellington', 'auckland'] },
  });
  assert.equal(world.api.calls.length, 1);
  const [call] = world.api.calls;
  assert.equal(call.url, 'https://forecast-v2.metoceanapi.com/point/time');
  assert.equal(call.key, API_KEY);
  assert.deepEqual(call.body.points, [{ lat: -41.29, lon: 174.78 }]);
  assert.deepEqual(call.body.variables, VARIABLES);
  assert.deepEqual(call.body.time, {
    from: '2026-12-02T11:00:00Z',
    to: '2026-12-04T11:00:00Z',
    interval: '1h',
  });
  assert.deepEqual(world.gladys.fake.connectionStatus, { connected: true });
  assert.equal(world.gladys.fake.states.length, 0, 'no device added yet');
  await world.stop();
});

test('adding the device publishes every value, from the forecast already received', async () => {
  const world = await createWorld();
  await createAll(world);
  assert.equal(world.api.calls.length, 1, 'the verification request is reused');
  const temperature = lastState(world, 'wellington', 'temperature').state;
  assert.ok(temperature > 10 && temperature < 25);
  assert.equal(lastState(world, 'wellington', 'conditions').text, 'Partiellement nuageux');
  assert.ok(lastState(world, 'wellington', 'tomorrow_max'));
  assert.equal(lastState(world, 'wellington', 'precipitation').state, 0);
  assert.equal(world.gladys.fake.states.length, 13);
  assert.ok(world.gladys.fake.widgetRefreshes.includes('metservice_forecast'));
  await world.stop();
});

test('without a key: not configured, no request', async () => {
  const world = await createWorld({ config: { towns: ['wellington'] } });
  assert.equal(world.api.calls.length, 0);
  assert.equal(world.gladys.fake.connectionStatus.connected, false);
  assert.match(world.gladys.fake.connectionStatus.message.fr, /clé/);
  const ack = await world.gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /Saisissez votre clé/);
  await world.stop();
});

test('a refused key is said in the four languages, and the test action fails in red', async () => {
  const world = await createWorld({ routes: { wellington: 401 } });
  const status = world.gladys.fake.connectionStatus;
  assert.equal(status.connected, false);
  assert.deepEqual(Object.keys(status.message).sort(), ['de', 'en', 'es', 'fr']);
  assert.match(status.message.en, /refused the API key/);
  const ack = await world.gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /a refusé la clé/);
  await world.stop();
});

test('HTTP 403: the plan or the usage limit, said as such', async () => {
  const world = await createWorld({ routes: { wellington: 403 } });
  assert.match(world.gladys.fake.connectionStatus.message.en, /plan and usage limit/);
  await world.stop();
});

test('HTTP 429 pauses every request for one hour', async () => {
  let now = NOW;
  const world = await createWorld({ routes: { wellington: 429 }, now: () => now });
  assert.match(world.gladys.fake.connectionStatus.message.en, /one hour/);
  world.api.routes.wellington = document('wellington');
  await createAll(world);
  assert.equal(world.api.calls.length, 1, 'paused');
  now += HOUR + 1000;
  await world.app.tick();
  assert.equal(world.api.calls.length, 2);
  assert.equal(world.gladys.fake.connectionStatus.connected, true);
  await world.stop();
});

test('MetService unreachable: said once, back when it answers', async () => {
  const world = await createWorld({
    routes: { wellington: new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }) },
  });
  assert.match(world.gladys.fake.connectionStatus.message.en, /does not answer/);
  world.api.routes.wellington = document('wellington');
  const ack = await world.gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  assert.match(ack.data.message.en, /Key accepted\. Wellington now: .* °C, partly cloudy\./);
  assert.match(ack.data.message.fr, /environ 2880 unités d’API par mois/);
  assert.equal(world.gladys.fake.connectionStatus.connected, true);
  await world.stop();
});

test('an answer that is not a forecast fails this town only', async () => {
  const world = await createWorld({
    config: { api_key: API_KEY, towns: ['auckland', 'wellington'] },
    routes: { auckland: { nothing: true }, wellington: document('wellington') },
  });
  await createAll(world);
  assert.ok(lastState(world, 'wellington', 'temperature'));
  assert.equal(lastState(world, 'auckland', 'temperature'), undefined);
  await world.stop();
});

test('features are read-only', async () => {
  const world = await createWorld();
  await createAll(world);
  const [device] = devicesOf(world);
  const ack = await world.gladys.fake.setValue(device, device.features[0], 1);
  assert.equal(ack.success, false);
  await world.stop();
});

// --- Scene action ---------------------------------------------------------------

test('scene action: today’s and tomorrow’s forecast as variables, without a request', async () => {
  const world = await createWorld();
  await createAll(world);
  const device = devicesOf(world)[0].external_id;
  const ack = await world.gladys.fake.sceneAction('metservice_get_forecast', {
    device,
    day: 'tomorrow',
  });
  assert.equal(ack.success, true);
  const outputs = ack.data.outputs ?? ack.data;
  assert.equal(outputs.rain, 12.9);
  assert.equal(outputs.conditions, 'Pluie');
  assert.ok(outputs.min < outputs.max);
  assert.ok(outputs.gust > 50);
  assert.match(
    outputs.summary,
    /^Wellington, demain : pluie, de \d+,\d à \d+,\d °C, 12,9 mm de pluie, rafales/,
  );
  assert.equal(world.api.calls.length, 1);
  await world.stop();
});

test('scene action: an unknown device or a missing forecast fails in red', async () => {
  const world = await createWorld({ routes: { wellington: 503 } });
  await createAll(world);
  let ack = await world.gladys.fake.sceneAction('metservice_get_forecast', {
    device: 'ext:test-integration:town:atlantis',
    day: 'today',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /n’est pas une ville MetService/);
  ack = await world.gladys.fake.sceneAction('metservice_get_forecast', {
    device: devicesOf(world)[0].external_id,
    day: 'today',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /No MetService forecast/);
  await world.stop();
});

test('the connection test respects the one-hour pause after a 429', async () => {
  const world = await createWorld({ routes: { wellington: 429 } });
  const ack = await world.gladys.fake.action('test_connection', {});
  assert.equal(ack.success, false);
  assert.match(ack.error.en, /Too many/);
  assert.equal(world.api.calls.length, 1);
  await world.stop();
});

test('a town removed while its request runs is not written back', async () => {
  const world = await createWorld({ config: { api_key: API_KEY, towns: ['auckland'] } });
  const auckland = world.app.towns[0];
  const run = world.app.refreshTown(auckland);
  await world.gladys.fake.configUpdated?.({ api_key: API_KEY, towns: ['wellington'] });
  if (!world.gladys.fake.configUpdated) {
    await world.app.reconfigure({ api_key: API_KEY, towns: ['wellington'] });
  }
  await run;
  await world.app.store.flush();
  assert.equal(world.app.store.reading('auckland'), null);
  await world.stop();
});

test('a new key after a refused one is tried at once', async () => {
  const world = await createWorld({ routes: { wellington: 401 } });
  assert.equal(world.gladys.fake.connectionStatus.connected, false);
  world.api.routes.wellington = document('wellington');
  await world.app.reconfigure({ api_key: 'a-new-key-456', towns: ['wellington'] });
  assert.equal(world.api.calls.length, 2);
  assert.equal(world.api.calls[1].key, 'a-new-key-456');
  assert.equal(world.gladys.fake.connectionStatus.connected, true);
  await world.stop();
});
