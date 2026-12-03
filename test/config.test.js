// -----------------------------------------------------------------------------
// Configuration: defaults, normalization, the towns.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig, resolveTowns } from '../src/config.js';
import { TOWNS } from '../src/towns.js';

test('defaults: Wellington, every 120 minutes, French names', () => {
  const config = normalizeConfig({});
  assert.deepEqual(config, {
    api_key: '',
    towns: ['wellington'],
    refresh_minutes: 120,
    language: 'fr',
  });
  assert.deepEqual(normalizeConfig(DEFAULT_CONFIG), config);
});

test('values out of the lists fall back to the defaults', () => {
  const config = normalizeConfig({ refresh_minutes: '5', language: 'nl', api_key: '  k  ' });
  assert.equal(config.refresh_minutes, 120);
  assert.equal(config.language, 'fr');
  assert.equal(config.api_key, 'k');
});

test('towns: an array or a comma-separated string, unknown ones set aside', () => {
  assert.deepEqual(normalizeConfig({ towns: 'auckland, nelson' }).towns, ['auckland', 'nelson']);
  const resolved = resolveTowns(normalizeConfig({ towns: ['nelson', 'nelson', 'atlantis'] }));
  assert.deepEqual(
    resolved.towns.map((town) => town.id),
    ['nelson'],
  );
  assert.deepEqual(resolved.unknown, ['atlantis']);
  assert.equal(resolveTowns(normalizeConfig({ towns: [] })).towns.length, 0);
});

test('the town list: unique ids, New Zealand coordinates', () => {
  assert.equal(new Set(TOWNS.map((town) => town.id)).size, TOWNS.length);
  for (const town of TOWNS) {
    assert.match(town.id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(town.latitude < -34 && town.latitude > -47.5, town.id);
    assert.ok(town.longitude > 166 && town.longitude < 179, town.id);
  }
});
