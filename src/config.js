// -----------------------------------------------------------------------------
// Integration configuration: defaults (mirroring the manifest `config_schema`),
// normalization, and the towns the user picked.
// -----------------------------------------------------------------------------

import { townById } from './towns.js';

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

// The refresh intervals offered in the form, in minutes. Every request costs
// API units (variables × towns), whatever the interval: the hourly forecast
// kept from the last request moves on by itself between two requests.
export const REFRESH_MINUTES = [15, 30, 60, 120, 180, 360];

// Each town costs one request per period: five towns at most.
export const MAX_TOWNS = 5;

export const DEFAULT_CONFIG = {
  api_key: '',
  towns: ['wellington'],
  refresh_minutes: '120',
  language: 'fr',
};

/** A multi_select value: an array, or a comma-separated string from an older core. */
function list(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string').map((item) => item.trim());
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item !== '');
  }
  return [];
}

/**
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const minutes = Number.parseInt(raw.refresh_minutes ?? DEFAULT_CONFIG.refresh_minutes, 10);
  return {
    api_key: typeof raw.api_key === 'string' ? raw.api_key.trim() : '',
    towns: raw.towns === undefined || raw.towns === null ? DEFAULT_CONFIG.towns : list(raw.towns),
    refresh_minutes: REFRESH_MINUTES.includes(minutes)
      ? minutes
      : Number(DEFAULT_CONFIG.refresh_minutes),
    language: LANGUAGES.includes(raw.language) ? raw.language : DEFAULT_CONFIG.language,
  };
}

export const isConfigured = (config) => config.api_key !== '';

/**
 * The towns to follow, without duplicates, MAX_TOWNS at most.
 * @returns {{ towns: object[], unknown: string[], dropped: number }}
 */
export function resolveTowns(config) {
  const towns = [];
  const unknown = [];
  for (const id of new Set(config.towns)) {
    const town = townById(id);
    if (town) {
      towns.push(town);
    } else {
      unknown.push(id);
    }
  }
  return {
    towns: towns.slice(0, MAX_TOWNS),
    unknown,
    dropped: Math.max(towns.length - MAX_TOWNS, 0),
  };
}
