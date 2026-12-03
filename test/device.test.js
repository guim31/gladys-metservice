// -----------------------------------------------------------------------------
// The device of a town and its states: names in four languages, values in
// range, nothing published from a forecast that no longer covers the hour.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { FEATURES, buildDevice, buildStates } from '../src/device.js';
import { toModel } from '../src/model.js';
import { townById } from '../src/towns.js';
import { HOUR, NOW, document } from './helpers/world.js';

const gladys = createFakeGladys();
const town = townById('wellington');
const model = toModel(document('wellington'), NOW);

test('the device: read-only features, min/max everywhere, names in the configured language', () => {
  const device = buildDevice(gladys, town, 'de');
  assert.equal(device.name, 'MetService Wellington');
  assert.equal(device.features.length, FEATURES.length);
  for (const feature of device.features) {
    assert.equal(feature.read_only, true);
    assert.equal(feature.has_feedback, false);
    assert.equal(typeof feature.min, 'number');
    assert.equal(typeof feature.max, 'number');
  }
  assert.equal(device.features[0].name, 'Temperatur');
  assert.equal(buildDevice(gladys, town, 'fr').features[0].name, 'Température');
});

test('the states of the hour in progress, plus today and tomorrow', () => {
  const states = buildStates(gladys, town, model, 'en', NOW);
  const byKey = Object.fromEntries(
    states.map((state) => [state.device_feature_external_id.split(':').at(-1), state]),
  );
  assert.equal(states.length, FEATURES.length);
  assert.equal(byKey.conditions.text, 'Partly cloudy');
  assert.ok(byKey.today_min.state <= byKey.temperature.state);
  assert.ok(byKey.today_max.state >= byKey.temperature.state);
  assert.ok(byKey.wind_direction.state >= 0 && byKey.wind_direction.state < 360);
});

test('an expired forecast publishes nothing', () => {
  assert.deepEqual(buildStates(gladys, town, model, 'en', NOW + 49 * HOUR), []);
});

test('an hour flagged noData is skipped, the others are published', () => {
  const auckland = toModel(document('auckland'), NOW);
  const at5 = Date.parse('2026-12-02T16:30:00Z'); // 05:30 NZDT, flagged in the fixture
  const states = buildStates(gladys, townById('auckland'), auckland, 'en', at5);
  const keys = states.map((state) => state.device_feature_external_id.split(':').at(-1));
  assert.ok(!keys.includes('temperature'));
  assert.ok(keys.includes('today_max'));
});
