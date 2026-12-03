// -----------------------------------------------------------------------------
// From the API answer to the values of a moment: units, wind, days in New
// Zealand time, conditions, the rain window.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  apparentTemperature,
  comingHours,
  conditionsCode,
  currentValues,
  daySummary,
  hourIndex,
  localDay,
  localMidnight,
  rainSoon,
  requestWindow,
  toModel,
} from '../src/model.js';
import { HOUR, NOW, document } from './helpers/world.js';

const wellington = toModel(document('wellington'), NOW);
const auckland = toModel(document('auckland'), NOW);

test('the units of the answer are converted: K, Pa, m/s to °C, hPa, km/h', () => {
  const index = hourIndex(wellington, NOW);
  assert.equal(index, 15, '15:00 NZDT is the 16th hour from local midnight');
  const hour = currentValues(wellington, NOW);
  assert.ok(hour.temperature > 10 && hour.temperature < 25, `${hour.temperature} °C`);
  assert.ok(hour.pressure > 990 && hour.pressure < 1030, `${hour.pressure} hPa`);
  assert.ok(hour.windSpeed > 30 && hour.windSpeed < 70, `${hour.windSpeed} km/h`);
  assert.ok(hour.gust > hour.windSpeed);
  assert.equal(wellington.unknownUnits.length, 0);
});

test('the wind direction is where the wind comes from (a northerly is near 0°)', () => {
  const hour = currentValues(wellington, NOW);
  // The fixture's northerly veers 2° an hour from 350°.
  assert.equal(hour.windDirection, (350 + 30) % 360);
  const southerly = toModel(
    {
      dimensions: { time: { data: ['2026-12-03T02:00:00Z'] } },
      variables: {
        'wind.speed.eastward.at-10m': { units: 'meterPerSecond', data: [0], noData: [0] },
        'wind.speed.northward.at-10m': { units: 'meterPerSecond', data: [5], noData: [0] },
      },
    },
    NOW,
  );
  assert.equal(southerly.windDirection[0], 180);
  assert.equal(southerly.windSpeed[0], 18);
});

test('a value flagged in noData, or in an unknown unit, is not published', () => {
  assert.equal(auckland.temperature[5], null);
  const odd = toModel(
    {
      dimensions: { time: { data: ['2026-12-03T02:00:00Z'] } },
      variables: { 'air.temperature.at-2m': { units: 'rankine', data: [500], noData: [0] } },
    },
    NOW,
  );
  assert.equal(odd.temperature[0], null);
  assert.deepEqual(odd.unknownUnits, ['air.temperature.at-2m in rankine']);
});

test('days are New Zealand days, daylight saving included', () => {
  assert.equal(localDay(NOW), '2026-12-03');
  assert.equal(new Date(localMidnight(NOW)).toISOString(), '2026-12-02T11:00:00.000Z');
  assert.equal(new Date(localMidnight(NOW, 2)).toISOString(), '2026-12-04T11:00:00.000Z');
  // NZST (UTC+12) in July.
  const july = Date.parse('2026-07-15T03:00:00Z');
  assert.equal(new Date(localMidnight(july)).toISOString(), '2026-07-14T12:00:00.000Z');
  // The day daylight saving starts (27 September 2026) has 23 hours.
  const change = Date.parse('2026-09-26T20:00:00Z');
  assert.equal(localMidnight(change, 1) - localMidnight(change), 23 * HOUR);
  const window = requestWindow(NOW);
  assert.equal(window.to - window.from, 48 * HOUR);
});

test('today and tomorrow: min, max, rain and strongest gust', () => {
  const today = daySummary(wellington, NOW, 0);
  const tomorrow = daySummary(wellington, NOW, 1);
  assert.equal(today.day, '2026-12-03');
  assert.equal(tomorrow.day, '2026-12-04');
  assert.ok(today.min < today.max);
  assert.equal(today.rain, 0);
  assert.equal(tomorrow.rain, 12.9);
  assert.equal(tomorrow.conditions, 'rain');
  assert.equal(today.conditions, 'partly_cloudy');
  assert.equal(daySummary(wellington, NOW, 2), null, 'not covered');
  assert.equal(daySummary(auckland, NOW, 0).conditions, 'rain', 'three wet hours');
});

test('conditions: rain first, then cloud cover', () => {
  assert.equal(conditionsCode({ precipitation: 0, cloud: 10, temperature: 15 }), 'fine');
  assert.equal(conditionsCode({ precipitation: 0, cloud: 50, temperature: 15 }), 'partly_cloudy');
  assert.equal(conditionsCode({ precipitation: 0.1, cloud: 90, temperature: 15 }), 'cloudy');
  assert.equal(conditionsCode({ precipitation: 1, cloud: 90, temperature: 15 }), 'light_rain');
  assert.equal(conditionsCode({ precipitation: 3, cloud: 90, temperature: 15 }), 'rain');
  assert.equal(conditionsCode({ precipitation: 9, cloud: 90, temperature: 15 }), 'heavy_rain');
  assert.equal(conditionsCode({ precipitation: 1, cloud: 90, temperature: 0 }), 'snow');
  assert.equal(conditionsCode({ precipitation: null, cloud: null, temperature: 0 }), null);
});

test('apparent temperature: wind cools, humid heat warms', () => {
  assert.ok(apparentTemperature(10, 70, 40) < 5);
  assert.ok(apparentTemperature(30, 80, 5) > 30);
});

test('rain within 3 hours: the first wet hour and the strongest rate', () => {
  assert.equal(rainSoon(wellington, NOW), null);
  // 12:30 on the 4th: 0.3 mm/h at 14:00 does not count, 1.2 mm/h at 15:00 does.
  const soon = rainSoon(wellington, NOW + 21 * HOUR);
  assert.equal(new Date(soon.startsAt).toISOString(), '2026-12-04T02:00:00.000Z');
  assert.equal(soon.rate, 1.2);
  assert.ok(rainSoon(auckland, NOW), 'raining now in Auckland');
});

test('the coming hours, every 3 hours from the next one', () => {
  const hours = comingHours(wellington, NOW);
  assert.equal(hours.length, 4);
  assert.equal(new Date(hours[0].time).toISOString(), '2026-12-03T03:00:00.000Z');
  assert.equal(hours[1].time - hours[0].time, 3 * HOUR);
  assert.deepEqual(comingHours(wellington, NOW + 60 * HOUR), []);
});
