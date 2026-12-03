// -----------------------------------------------------------------------------
// Consistency checks between `gladys-assistant-integration.json` and the code.
// The manifest is validated by the store indexer, but nothing there can know
// which handlers the code actually registers — these tests keep both in sync.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACTION_KEYS, SCENE_ACTION_KEYS, SCENE_TRIGGER_KEYS, WIDGET_KEYS } from '../src/app.js';
import { DEFAULT_CONFIG, LANGUAGES, REFRESH_MINUTES } from '../src/config.js';
import { VARIABLES } from '../src/metocean.js';
import { rainEventData } from '../src/rain.js';
import { TOWNS } from '../src/towns.js';
import { NOW, createAll, createWorld } from './helpers/world.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

function isAtLeast(version, required) {
  for (let i = 0; i < required.length; i += 1) {
    if (version[i] !== required[i]) {
      return version[i] > required[i];
    }
  }
  return true;
}

test('identity: MetService, weather (environment), cloud only, New Zealand', () => {
  assert.equal(manifest.type, 'device');
  assert.equal(manifest.name, 'MetService');
  assert.deepEqual(manifest.categories, ['environment']);
  assert.deepEqual(manifest.transports, ['cloud']);
  assert.deepEqual(manifest.countries, ['NZ']);
  assert.ok(isAtLeast(minGladysVersion(), [5, 3, 0]), 'countries needs Gladys 5.3.0');
  assert.equal(manifest.docker_image, `ghcr.io/guim31/gladys-metservice:${manifest.version}`);
  assert.equal(
    manifest.cover_image,
    'https://raw.githubusercontent.com/guim31/gladys-metservice/main/cover.png',
  );
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  assert.equal(manifest.version, pkg.version, 'manifest version must match package.json');
  assert.ok(manifest.docker_image.endsWith(`:${manifest.version}`));
});

test('every action, trigger, scene action and widget has its handler, and vice versa', () => {
  assert.deepEqual(keysOf(manifest.actions), ACTION_KEYS);
  assert.deepEqual(keysOf(manifest.scene_triggers), SCENE_TRIGGER_KEYS);
  assert.deepEqual(keysOf(manifest.scene_actions), SCENE_ACTION_KEYS);
  assert.deepEqual(keysOf(manifest.widgets), WIDGET_KEYS);
});

test('the handlers are registered on the Gladys client', async () => {
  const world = await createWorld();
  await createAll(world);
  const device = world.gladys.fake.discoveredDevices[0].external_id;
  assert.equal((await world.gladys.fake.widgetGet('metservice_forecast', {})).success, true);
  assert.equal((await world.gladys.fake.action('test_connection', {})).success, true);
  const ack = await world.gladys.fake.sceneAction('metservice_get_forecast', {
    device,
    day: 'today',
  });
  assert.equal(ack.success, true);
  await world.stop();
});

test('config_schema defaults and options match the code', () => {
  const fields = Object.fromEntries(manifest.config_schema.map((field) => [field.key, field]));
  for (const field of manifest.config_schema) {
    if (field.default !== undefined) {
      assert.deepEqual(DEFAULT_CONFIG[field.key], field.default, field.key);
    }
  }
  assert.deepEqual(
    fields.towns.options.map((option) => option.value),
    TOWNS.map((town) => town.id),
  );
  for (const option of fields.towns.options) {
    const town = TOWNS.find((candidate) => candidate.id === option.value);
    assert.deepEqual(Object.values(option.label), [town.label, town.label, town.label, town.label]);
  }
  assert.deepEqual(
    fields.refresh_minutes.options.map((option) => option.value),
    REFRESH_MINUTES.map(String),
  );
  assert.deepEqual(
    fields.language.options.map((option) => option.value),
    LANGUAGES,
  );
  assert.equal(fields.api_key.type, 'secret');
  assert.match(fields.intro.description.en, new RegExp(`costs ${VARIABLES.length} units per town`));
  assert.match(fields.intro.description.en, /Not affiliated with MetService/);
});

test('the trigger filter and variables match the event data', () => {
  const [trigger] = manifest.scene_triggers;
  const data = rainEventData({
    deviceExternalId: 'ext:x:town:a',
    townLabel: 'A',
    event: { startsAt: NOW + 3_600_000, rate: 1.2 },
    now: NOW,
  });
  assert.deepEqual(
    Object.keys(data).sort(),
    [...new Set([...keysOf(trigger.fields), ...keysOf(trigger.variables)])].sort(),
  );
  for (const variable of trigger.variables) {
    assert.equal(typeof data[variable.key], variable.type, variable.key);
  }
});

test('the scene action outputs match what the handler returns', async () => {
  const world = await createWorld();
  await createAll(world);
  const [action] = manifest.scene_actions;
  const outputs = world.app.forecastAction({
    device: world.gladys.fake.discoveredDevices[0].external_id,
    day: 'today',
  });
  assert.deepEqual(Object.keys(outputs).sort(), keysOf(action.outputs).sort());
  for (const output of action.outputs) {
    assert.equal(typeof outputs[output.key], output.type, output.key);
  }
  await world.stop();
});

test('dynamic selects declare a source and no static options', () => {
  const allFields = [
    ...manifest.config_schema,
    ...[...manifest.actions, ...manifest.scene_triggers, ...manifest.scene_actions].flatMap(
      (item) => item.fields ?? [],
    ),
    ...manifest.widgets.flatMap((widget) => widget.settings ?? []),
  ];
  for (const field of allFields.filter((f) => f.source !== undefined)) {
    assert.equal(field.source, 'devices');
    assert.equal(field.options, undefined, field.key);
    assert.equal(field.default, undefined, field.key);
  }
});

test('the catalog description holds 10 to 100 characters per language', () => {
  for (const [lang, text] of Object.entries(manifest.description)) {
    assert.ok(text.length >= 10 && text.length <= 100, `description.${lang}: ${text.length}`);
  }
});
