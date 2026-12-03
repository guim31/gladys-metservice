// -----------------------------------------------------------------------------
// One Gladys device per followed town, and the states of its features.
//
// Every feature is read-only. Feature keys are forever (the external ids of
// the history, the scenes and the dashboards are built on them): add new keys,
// never rename one.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { FEATURE_NAMES, conditionsLabel } from './i18n.js';
import { currentValues, daySummary } from './model.js';

export const DEVICE_TYPE = 'town';

const TEMPERATURE = { category: 'temperature-sensor', unit: 'celsius', min: -30, max: 50 };
const SPEED = { category: 'speed-sensor', type: 'decimal', unit: 'kilometer-per-hour', min: 0 };

// The order of the Gladys device page.
export const FEATURES = [
  { key: 'temperature', ...TEMPERATURE, type: 'decimal' },
  { key: 'feels_like', ...TEMPERATURE, type: 'decimal', min: -40 },
  {
    key: 'humidity',
    category: 'humidity-sensor',
    type: 'decimal',
    unit: 'percent',
    min: 0,
    max: 100,
  },
  {
    key: 'pressure',
    category: 'pressure-sensor',
    type: 'decimal',
    unit: 'hPa',
    min: 900,
    max: 1100,
  },
  { key: 'wind_speed', ...SPEED, max: 250 },
  { key: 'wind_gust', ...SPEED, max: 300 },
  {
    key: 'wind_direction',
    category: 'angle-sensor',
    type: 'integer',
    unit: 'degree',
    min: 0,
    max: 360,
  },
  {
    key: 'precipitation',
    category: 'precipitation-sensor',
    type: 'decimal',
    unit: 'millimeter-per-hour',
    min: 0,
    max: 200,
  },
  { key: 'conditions', category: 'text', type: 'text', min: 0, max: 0 },
  { key: 'today_min', ...TEMPERATURE, type: 'min' },
  { key: 'today_max', ...TEMPERATURE, type: 'max' },
  { key: 'tomorrow_min', ...TEMPERATURE, type: 'min' },
  { key: 'tomorrow_max', ...TEMPERATURE, type: 'max' },
];

export const deviceIds = (gladys, town) => gladys.externalIds(DEVICE_TYPE, town.id);

/**
 * @param {object} gladys
 * @param {{ id, label }} town
 * @param {string} language feature names, fixed at creation
 */
export function buildDevice(gladys, town, language) {
  const ids = deviceIds(gladys, town);
  return {
    name: `MetService ${town.label}`,
    external_id: ids.device,
    // The container refreshes by itself (Gladys#3198); the core's poll is a
    // fallback that never spends a request while the container's tick runs.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    params: [{ name: 'town', value: town.id }],
    features: FEATURES.map((feature) => ({
      name: FEATURE_NAMES[language][feature.key],
      external_id: ids.feature(feature.key),
      category: feature.category,
      type: feature.type,
      ...(feature.unit ? { unit: feature.unit } : {}),
      min: feature.min,
      max: feature.max,
      read_only: true,
      has_feedback: false,
      keep_history: feature.category !== 'text',
    })),
  };
}

const clamp = (feature, value) => Math.min(feature.max, Math.max(feature.min, value));

/**
 * The values of one town at `now`, in the publishStates format, from the
 * hourly forecast kept. A value the forecast does not carry is left out:
 * Gladys keeps the previous one.
 * @param {object} gladys
 * @param {{ id }} town
 * @param {object} model from toModel()
 * @param {string} language
 * @param {number} now ms
 */
export function buildStates(gladys, town, model, language, now) {
  const ids = deviceIds(gladys, town);
  const hour = currentValues(model, now) ?? {};
  const today = daySummary(model, now, 0);
  const tomorrow = daySummary(model, now, 1);
  const values = {
    temperature: hour.temperature,
    feels_like: hour.feelsLike,
    humidity: hour.humidity,
    pressure: hour.pressure,
    wind_speed: hour.windSpeed,
    wind_gust: hour.gust,
    wind_direction: hour.windDirection,
    precipitation: hour.precipitation,
    conditions: conditionsLabel(hour.conditions, language),
    today_min: today?.min,
    today_max: today?.max,
    tomorrow_min: tomorrow?.min,
    tomorrow_max: tomorrow?.max,
  };
  const states = [];
  for (const feature of FEATURES) {
    const value = values[feature.key];
    if (value === null || value === undefined) {
      continue;
    }
    const id = ids.feature(feature.key);
    states.push(
      feature.category === 'text'
        ? { device_feature_external_id: id, text: String(value) }
        : { device_feature_external_id: id, state: clamp(feature, value) },
    );
  }
  return states;
}
