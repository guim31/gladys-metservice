// -----------------------------------------------------------------------------
// Every text the container produces, in the four languages of the Gladys
// interface. German says "du", Spanish "usted". Town names are New Zealand
// names (with their macrons): they are not translated.
// -----------------------------------------------------------------------------

import { clockTime } from './model.js';

// Feature names, fixed at the creation of the device (in the configured language).
export const FEATURE_NAMES = {
  en: {
    temperature: 'Temperature',
    feels_like: 'Feels like',
    humidity: 'Humidity',
    pressure: 'Air pressure',
    wind_speed: 'Wind speed',
    wind_gust: 'Wind gusts',
    wind_direction: 'Wind direction',
    precipitation: 'Precipitation',
    conditions: 'Conditions',
    today_min: 'Today minimum',
    today_max: 'Today maximum',
    tomorrow_min: 'Tomorrow minimum',
    tomorrow_max: 'Tomorrow maximum',
  },
  fr: {
    temperature: 'Température',
    feels_like: 'Température ressentie',
    humidity: 'Humidité',
    pressure: 'Pression atmosphérique',
    wind_speed: 'Vitesse du vent',
    wind_gust: 'Rafales',
    wind_direction: 'Direction du vent',
    precipitation: 'Précipitations',
    conditions: 'Conditions',
    today_min: 'Minimale du jour',
    today_max: 'Maximale du jour',
    tomorrow_min: 'Minimale de demain',
    tomorrow_max: 'Maximale de demain',
  },
  de: {
    temperature: 'Temperatur',
    feels_like: 'Gefühlte Temperatur',
    humidity: 'Luftfeuchtigkeit',
    pressure: 'Luftdruck',
    wind_speed: 'Windgeschwindigkeit',
    wind_gust: 'Windböen',
    wind_direction: 'Windrichtung',
    precipitation: 'Niederschlag',
    conditions: 'Wetterlage',
    today_min: 'Tiefstwert heute',
    today_max: 'Höchstwert heute',
    tomorrow_min: 'Tiefstwert morgen',
    tomorrow_max: 'Höchstwert morgen',
  },
  es: {
    temperature: 'Temperatura',
    feels_like: 'Sensación térmica',
    humidity: 'Humedad',
    pressure: 'Presión atmosférica',
    wind_speed: 'Velocidad del viento',
    wind_gust: 'Rachas de viento',
    wind_direction: 'Dirección del viento',
    precipitation: 'Precipitación',
    conditions: 'Condiciones',
    today_min: 'Mínima de hoy',
    today_max: 'Máxima de hoy',
    tomorrow_min: 'Mínima de mañana',
    tomorrow_max: 'Máxima de mañana',
  },
};

// The weather of an hour or a day (model.js conditionsCode, daySummary).
export const CONDITIONS = {
  en: {
    fine: 'Fine',
    partly_cloudy: 'Partly cloudy',
    cloudy: 'Cloudy',
    showers: 'Showers',
    light_rain: 'Light rain',
    rain: 'Rain',
    heavy_rain: 'Heavy rain',
    snow: 'Snow',
  },
  fr: {
    fine: 'Beau temps',
    partly_cloudy: 'Partiellement nuageux',
    cloudy: 'Nuageux',
    showers: 'Averses',
    light_rain: 'Pluie faible',
    rain: 'Pluie',
    heavy_rain: 'Forte pluie',
    snow: 'Neige',
  },
  de: {
    fine: 'Schön',
    partly_cloudy: 'Teilweise bewölkt',
    cloudy: 'Bewölkt',
    showers: 'Schauer',
    light_rain: 'Leichter Regen',
    rain: 'Regen',
    heavy_rain: 'Starker Regen',
    snow: 'Schnee',
  },
  es: {
    fine: 'Buen tiempo',
    partly_cloudy: 'Parcialmente nublado',
    cloudy: 'Nublado',
    showers: 'Chubascos',
    light_rain: 'Lluvia débil',
    rain: 'Lluvia',
    heavy_rain: 'Lluvia fuerte',
    snow: 'Nieve',
  },
};

// 16-point compass, from north, clockwise.
export const COMPASS = {
  en: 'N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' '),
  fr: 'N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO'.split(' '),
  de: 'N NNO NO ONO O OSO SO SSO S SSW SW WSW W WNW NW NNW'.split(' '),
  es: 'N NNE NE ENE E ESE SE SSE S SSO SO OSO O ONO NO NNO'.split(' '),
};

export function compass(degrees, language) {
  if (degrees === null || degrees === undefined) {
    return null;
  }
  const index = Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS[language][index];
}

// Short texts (widget labels, outputs): 60 characters at most.
export const TEXT = {
  en: {
    waiting: 'Waiting for the first MetService forecast.',
    pickTown: 'Pick a MetService town in the widget settings.',
    unknownTown: 'This town is no longer configured.',
    temperature: 'Temperature',
    feelsLike: 'Feels like',
    wind: 'Wind',
    rain: 'Rain',
    today: 'Today',
    tomorrow: 'Tomorrow',
    gusts: 'gusts',
  },
  fr: {
    waiting: 'En attente des premières prévisions MetService.',
    pickTown: 'Choisissez une ville MetService dans les réglages du widget.',
    unknownTown: 'Cette ville n’est plus configurée.',
    temperature: 'Température',
    feelsLike: 'Ressenti',
    wind: 'Vent',
    rain: 'Pluie',
    today: 'Aujourd’hui',
    tomorrow: 'Demain',
    gusts: 'rafales',
  },
  de: {
    waiting: 'Warte auf die erste MetService-Vorhersage.',
    pickTown: 'Wähle in den Widget-Einstellungen einen MetService-Ort.',
    unknownTown: 'Dieser Ort ist nicht mehr konfiguriert.',
    temperature: 'Temperatur',
    feelsLike: 'Gefühlt',
    wind: 'Wind',
    rain: 'Regen',
    today: 'Heute',
    tomorrow: 'Morgen',
    gusts: 'Böen',
  },
  es: {
    waiting: 'A la espera de la primera previsión de MetService.',
    pickTown: 'Elija una ciudad MetService en los ajustes del widget.',
    unknownTown: 'Esta ciudad ya no está configurada.',
    temperature: 'Temperatura',
    feelsLike: 'Sensación',
    wind: 'Viento',
    rain: 'Lluvia',
    today: 'Hoy',
    tomorrow: 'Mañana',
    gusts: 'rachas',
  },
};

// Messages shown in the Configuration screen (connection status, actions).
export const MESSAGES = {
  notConfigured: {
    en: 'Enter your MetService Point Forecast API key (free plan available), then pick towns.',
    fr: 'Saisissez votre clé de l’API MetService Point Forecast (offre gratuite), puis choisissez des villes.',
    de: 'Gib deinen Schlüssel für die MetService Point Forecast API ein (kostenloser Tarif), dann wähle Orte.',
    es: 'Introduzca su clave de la API MetService Point Forecast (plan gratuito) y elija ciudades.',
  },
  noTown: {
    en: 'No town to follow: pick at least one MetService town.',
    fr: 'Aucune ville à suivre : choisissez au moins une ville MetService.',
    de: 'Kein Ort zu verfolgen: Wähle mindestens einen MetService-Ort.',
    es: 'Ninguna ciudad que seguir: elija al menos una ciudad MetService.',
  },
  invalidKey: {
    en: 'MetService refused the API key: check it in console.metoceanapi.com.',
    fr: 'MetService a refusé la clé d’API : vérifiez-la sur console.metoceanapi.com.',
    de: 'MetService hat den API-Schlüssel abgelehnt: Prüfe ihn auf console.metoceanapi.com.',
    es: 'MetService ha rechazado la clave de API: compruébela en console.metoceanapi.com.',
  },
  forbidden: {
    en: 'MetService refused the request: check the plan and usage limit of the key.',
    fr: 'MetService a refusé la requête : vérifiez l’offre et la limite d’usage de la clé.',
    de: 'MetService hat die Anfrage abgelehnt: Prüfe Tarif und Nutzungslimit des Schlüssels.',
    es: 'MetService ha rechazado la solicitud: compruebe el plan y el límite de uso de la clave.',
  },
  rateLimit: {
    en: 'Too many MetService requests: the forecasts resume in one hour.',
    fr: 'Trop de requêtes MetService : les prévisions reprennent dans une heure.',
    de: 'Zu viele MetService-Anfragen: Die Vorhersagen gehen in einer Stunde weiter.',
    es: 'Demasiadas solicitudes a MetService: las previsiones se reanudan en una hora.',
  },
  unreachable: {
    en: 'MetService does not answer: the forecasts resume as soon as it does.',
    fr: 'MetService ne répond pas : les prévisions reprennent dès son retour.',
    de: 'MetService antwortet nicht: Die Vorhersagen gehen weiter, sobald es wieder antwortet.',
    es: 'MetService no responde: las previsiones se reanudan en cuanto vuelva a responder.',
  },
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: 'L’initialisation a échoué, consultez les logs de l’intégration.',
    de: 'Initialisierung fehlgeschlagen, sieh dir die Protokolle der Integration an.',
    es: 'La inicialización ha fallado, consulte los registros de la integración.',
  },
  unknownDevice: {
    en: 'This device is not a MetService town of the configuration.',
    fr: 'Cet appareil n’est pas une ville MetService de la configuration.',
    de: 'Dieses Gerät ist kein MetService-Ort der Konfiguration.',
    es: 'Este dispositivo no es una ciudad MetService de la configuración.',
  },
  noForecast: {
    en: 'No MetService forecast for this day yet: try again after the next refresh.',
    fr: 'Pas encore de prévision MetService pour ce jour : réessayez après le prochain rafraîchissement.',
    de: 'Noch keine MetService-Vorhersage für diesen Tag: Versuche es nach der nächsten Aktualisierung.',
    es: 'Aún no hay previsión de MetService para este día: inténtelo tras la próxima actualización.',
  },
};

// Numbers follow the language (13,8 in French, German and Spanish).
const LOCALES = { en: 'en-NZ', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };
const number = (value, language) => value.toLocaleString(LOCALES[language]);
// ", partly cloudy": nothing when the conditions are unknown.
const segment = (text) => (text ? `${text}, ` : '');

// Messages built from values, one function per language.
export const REPORT = {
  en: {
    ok: (town, temperature, conditions) =>
      `Key accepted. ${town} now: ${number(temperature, 'en')} °C, ${conditions.toLowerCase()}.`,
    pace: (minutes, count, units) =>
      `${count} town(s), one request every ${minutes} min each: about ${units} API units a month.`,
    dropped: (count) => `${count} town(s) over the limit of 5 ignored.`,
  },
  fr: {
    ok: (town, temperature, conditions) =>
      `Clé acceptée. ${town} en ce moment : ${number(temperature, 'fr')} °C, ${conditions.toLowerCase()}.`,
    pace: (minutes, count, units) =>
      `${count} ville(s), une requête toutes les ${minutes} min chacune : environ ${units} unités d’API par mois.`,
    dropped: (count) => `${count} ville(s) au-delà de la limite de 5 ignorée(s).`,
  },
  de: {
    ok: (town, temperature, conditions) =>
      `Schlüssel akzeptiert. ${town} jetzt: ${number(temperature, 'de')} °C, ${conditions}.`,
    pace: (minutes, count, units) =>
      `${count} Ort(e), je eine Anfrage alle ${minutes} Min.: etwa ${units} API-Einheiten im Monat.`,
    dropped: (count) => `${count} Ort(e) über dem Limit von 5 ignoriert.`,
  },
  es: {
    ok: (town, temperature, conditions) =>
      `Clave aceptada. ${town} ahora: ${number(temperature, 'es')} °C, ${conditions.toLowerCase()}.`,
    pace: (minutes, count, units) =>
      `${count} ciudad(es), una solicitud cada ${minutes} min cada una: unas ${units} unidades de API al mes.`,
    dropped: (count) => `${count} ciudad(es) por encima del límite de 5 ignorada(s).`,
  },
};

// The text output of the "Get the forecast" scene action.

export const SUMMARY = {
  en: (town, dayLabel, s, conditions, gust) =>
    `${town}, ${dayLabel.toLowerCase()}: ${segment(conditions.toLowerCase())}` +
    `${number(s.min, 'en')} to ${number(s.max, 'en')} °C` +
    (s.rain > 0 ? `, ${number(s.rain, 'en')} mm of rain` : '') +
    (gust ? `, gusts up to ${gust} km/h` : '') +
    '.',
  fr: (town, dayLabel, s, conditions, gust) =>
    `${town}, ${dayLabel.toLowerCase()} : ${segment(conditions.toLowerCase())}` +
    `de ${number(s.min, 'fr')} à ${number(s.max, 'fr')} °C` +
    (s.rain > 0 ? `, ${number(s.rain, 'fr')} mm de pluie` : '') +
    (gust ? `, rafales jusqu’à ${gust} km/h` : '') +
    '.',
  de: (town, dayLabel, s, conditions, gust) =>
    `${town}, ${dayLabel.toLowerCase()}: ${segment(conditions)}` +
    `${number(s.min, 'de')} bis ${number(s.max, 'de')} °C` +
    (s.rain > 0 ? `, ${number(s.rain, 'de')} mm Regen` : '') +
    (gust ? `, Böen bis ${gust} km/h` : '') +
    '.',
  es: (town, dayLabel, s, conditions, gust) =>
    `${town}, ${dayLabel.toLowerCase()}: ${segment(conditions.toLowerCase())}` +
    `de ${number(s.min, 'es')} a ${number(s.max, 'es')} °C` +
    (s.rain > 0 ? `, ${number(s.rain, 'es')} mm de lluvia` : '') +
    (gust ? `, rachas de hasta ${gust} km/h` : '') +
    '.',
};

/** One multi-language object from a function of the language. */
export const allLanguages = (build) =>
  Object.fromEntries(Object.keys(TEXT).map((language) => [language, build(language)]));

/** The label of a condition code, or null. */
export const conditionsLabel = (code, language) =>
  code ? (CONDITIONS[language][code] ?? null) : null;

export { clockTime };
