// -----------------------------------------------------------------------------
// Dashboard widget "MetService forecast": within the core budget, every
// referenced feature exists, the optional blocks can be hidden, and showing
// it never spends a request.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createAll, createWorld } from './helpers/world.js';

const get = (world, settings, language = 'en') =>
  world.gladys.fake.widgetGet('metservice_forecast', { settings, language });

test('the full widget: heading, four values, the coming hours, today and tomorrow', async () => {
  const world = await createWorld();
  await createAll(world);
  const [device] = world.gladys.fake.discoveredDevices;
  const ack = await get(world, { device: device.external_id });
  assert.equal(ack.success, true);
  const { content } = ack.data;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.length <= 8);
  assert.ok(content.components.filter((c) => c.type === 'text').length <= 2);
  assert.deepEqual(
    content.components.map((c) => c.type),
    ['text', 'value', 'value', 'value', 'value', 'card-list', 'status'],
  );
  assert.equal(content.components[0].text, 'MetService Wellington · Partly cloudy');
  const featureIds = new Set(device.features.map((f) => f.external_id));
  for (const component of content.components.filter((c) => c.device_feature)) {
    assert.ok(featureIds.has(component.device_feature), component.device_feature);
  }
  const hours = content.components[5].items;
  assert.equal(hours.length, 4);
  assert.match(hours[0].title, /^16:00 · /);
  const days = content.components[6].items;
  assert.match(days[0].label, /^Today/);
  assert.match(days[1].label, /^Tomorrow · Rain/);
  assert.match(days[1].value, /12\.9 mm/);
  for (const item of days) {
    assert.ok(item.value.length <= 40);
  }
  assert.equal(world.api.calls.length, 1, 'no request for the widget');
  await world.stop();
});

test('the blocks can be hidden, and the texts follow the language', async () => {
  const world = await createWorld();
  await createAll(world);
  const [device] = world.gladys.fake.discoveredDevices;
  const ack = await get(
    world,
    { device: device.external_id, show_hours: false, show_days: false },
    'fr',
  );
  const types = ack.data.content.components.map((c) => c.type);
  assert.deepEqual(types, ['text', 'value', 'value', 'value', 'value']);
  assert.equal(ack.data.content.components[2].label, 'Ressenti');
  await world.stop();
});

test('the name given in Gladys is the heading', async () => {
  const world = await createWorld();
  await createAll(world);
  const [device] = world.gladys.fake.discoveredDevices;
  const refreshes = world.gladys.fake.widgetRefreshes.length;
  await world.gladys.fake.deviceUpdated({ ...device, name: 'Météo Welly' });
  assert.ok(world.gladys.fake.widgetRefreshes.length > refreshes, 'refresh asked');
  const ack = await get(world, { device: device.external_id });
  assert.match(ack.data.content.components[0].text, /^Météo Welly · /);
  await world.stop();
});

test('no town picked, an unknown town, no forecast yet: a short message', async () => {
  const world = await createWorld({ routes: { wellington: 503 } });
  let ack = await get(world, {}, 'de');
  assert.match(ack.data.content.components[0].text, /Wähle/);
  ack = await get(world, { device: 'ext:test-integration:town:atlantis' });
  assert.match(ack.data.content.components[0].text, /no longer configured/);
  ack = await get(world, { device: 'ext:test-integration:town:wellington' }, 'es');
  assert.match(ack.data.content.components[0].text, /A la espera/);
  await world.stop();
});
