// -----------------------------------------------------------------------------
// Dashboard widget "MetService forecast": the town's live tiles, the coming
// hours, and today / tomorrow.
//
// The content is built from the forecast kept by the integration: showing the
// widget never spends an API unit. Core budget: 8 components at most, 2 texts:
// here 1 heading, 4 values, 1 card list, 1 status.
// -----------------------------------------------------------------------------

import { TEXT, clockTime, compass, conditionsLabel } from './i18n.js';
import { comingHours, currentValues, daySummary } from './model.js';

export const WIDGET_KEY = 'metservice_forecast';
export const WIDGET_TTL_SECONDS = 600;

const message = (text) => ({
  ttl_seconds: 60,
  components: [{ type: 'text', variant: 'body', text }],
});

export const pickTownContent = (language) => message(TEXT[language].pickTown);
export const unknownTownContent = (language) => message(TEXT[language].unknownTown);
export const waitingContent = (language) => message(TEXT[language].waiting);

const degrees = (value) => (value === null || value === undefined ? '–' : `${Math.round(value)}°`);

const ICONS = {
  fine: 'sun',
  partly_cloudy: 'cloud',
  cloudy: 'cloud',
  showers: 'cloud-drizzle',
  light_rain: 'cloud-drizzle',
  rain: 'cloud-rain',
  heavy_rain: 'cloud-rain',
  snow: 'cloud-snow',
};

function windText(hour, language) {
  if (hour.windSpeed === null) {
    return null;
  }
  const direction = compass(hour.windDirection, language);
  return `${direction ? `${direction} ` : ''}${Math.round(hour.windSpeed)} km/h`;
}

function hourItem(hour, language) {
  const conditions = conditionsLabel(hour.conditions, language);
  const parts = [degrees(hour.temperature)];
  const wind = windText(hour, language);
  if (wind) {
    parts.push(wind);
  }
  if (hour.precipitation) {
    parts.push(`${hour.precipitation} mm/h`);
  }
  return {
    title: conditions ? `${clockTime(hour.time)} · ${conditions}` : clockTime(hour.time),
    subtitle: parts.join(' · '),
  };
}

function dayItem(label, summary, language) {
  const parts = [`${degrees(summary.min)} / ${degrees(summary.max)}`];
  if (summary.rain > 0) {
    parts.push(`${summary.rain} mm`);
  }
  if (summary.gust !== null) {
    parts.push(`${TEXT[language].gusts} ${Math.round(summary.gust)} km/h`);
  }
  return {
    label: `${label} · ${conditionsLabel(summary.conditions, language) ?? ''}`.replace(/ · $/, ''),
    value: parts.join(' · ').slice(0, 40),
    icon: ICONS[summary.conditions] ?? 'cloud',
  };
}

/**
 * @param {object} options
 * @param {string} options.deviceExternalId
 * @param {string} options.label the device name in Gladys
 * @param {object} options.model the forecast kept
 * @param {string} options.language
 * @param {number} options.now
 * @param {boolean} [options.showHours]
 * @param {boolean} [options.showDays]
 */
export function buildForecastContent({
  deviceExternalId,
  label,
  model,
  language,
  now,
  showHours = true,
  showDays = true,
}) {
  const text = TEXT[language];
  const feature = (key) => `${deviceExternalId}:${key}`;
  const hour = currentValues(model, now);
  const conditions = hour ? conditionsLabel(hour.conditions, language) : null;
  const components = [
    { type: 'text', variant: 'heading', text: conditions ? `${label} · ${conditions}` : label },
    { type: 'value', label: text.temperature, device_feature: feature('temperature') },
    { type: 'value', label: text.feelsLike, device_feature: feature('feels_like') },
    { type: 'value', label: text.wind, device_feature: feature('wind_speed') },
    { type: 'value', label: text.rain, device_feature: feature('precipitation') },
  ];
  if (showHours) {
    const hours = comingHours(model, now).map((item) => hourItem(item, language));
    if (hours.length > 0) {
      components.push({ type: 'card-list', display: 'list', items: hours });
    }
  }
  if (showDays) {
    const items = [
      [text.today, daySummary(model, now, 0)],
      [text.tomorrow, daySummary(model, now, 1)],
    ]
      .filter(([, summary]) => summary !== null)
      .map(([dayLabel, summary]) => dayItem(dayLabel, summary, language));
    if (items.length > 0) {
      components.push({ type: 'status', items });
    }
  }
  return { ttl_seconds: WIDGET_TTL_SECONDS, components };
}
