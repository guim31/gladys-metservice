// -----------------------------------------------------------------------------
// From a raw Point Forecast API answer to the hourly series the integration
// keeps, and from those series to the values of a given moment.
//
// Units: every variable says its own (`units`). The ones seen in the wild are
// degreeK, percent, meterPerSecond, millimeterPerHour; the others listed here
// are converted the same way. A variable in a unit not listed is dropped (its
// features are not published) rather than published wrong. A value flagged in
// `noData` (land mask, gap...) is null.
// -----------------------------------------------------------------------------

export const API_TIMEZONE = 'Pacific/Auckland';
export const HOUR_MS = 3_600_000;

const CONVERSIONS = {
  temperature: {
    degreeK: (v) => v - 273.15,
    kelvin: (v) => v - 273.15,
    K: (v) => v - 273.15,
    degreeC: (v) => v,
    degreesC: (v) => v,
    degreeF: (v) => ((v - 32) * 5) / 9,
  },
  percent: {
    percent: (v) => v,
    '%': (v) => v,
    fraction: (v) => v * 100,
    1: (v) => v * 100,
  },
  pressure: {
    pascal: (v) => v / 100,
    Pa: (v) => v / 100,
    hectoPascal: (v) => v,
    hectopascal: (v) => v,
    hPa: (v) => v,
    millibar: (v) => v,
    milliBar: (v) => v,
    mbar: (v) => v,
  },
  speed: {
    meterPerSecond: (v) => v * 3.6,
    'm/s': (v) => v * 3.6,
    kilometerPerHour: (v) => v,
    knot: (v) => v * 1.852,
  },
  rate: {
    millimeterPerHour: (v) => v,
    'mm/hr': (v) => v,
    'mm/h': (v) => v,
    kilogramPerSquareMeterPerSecond: (v) => v * 3600,
    'kg/m^2/s': (v) => v * 3600,
  },
};

const SERIES = {
  temperature: ['air.temperature.at-2m', 'temperature'],
  humidity: ['air.humidity.at-2m', 'percent'],
  pressure: ['air.pressure.at-sea-level', 'pressure'],
  eastward: ['wind.speed.eastward.at-10m', 'speed'],
  northward: ['wind.speed.northward.at-10m', 'speed'],
  gust: ['wind.speed.gust.at-10m', 'speed'],
  precipitation: ['precipitation.rate', 'rate'],
  cloud: ['cloud.cover', 'percent'],
};

const round = (value, digits = 1) =>
  value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits;

/** One series in the integration's units, or null values (and the unit) when it cannot be read. */
function readSeries(variable, kind, length) {
  const empty = () => Array.from({ length }, () => null);
  if (!variable || !Array.isArray(variable.data)) {
    return { values: empty(), unknownUnit: null };
  }
  const convert = CONVERSIONS[kind][variable.units];
  if (!convert) {
    return { values: empty(), unknownUnit: String(variable.units) };
  }
  const values = empty().map((_, index) => {
    const raw = variable.data[index];
    const flagged = Array.isArray(variable.noData) && variable.noData[index] !== 0;
    return !flagged && typeof raw === 'number' && Number.isFinite(raw) ? convert(raw) : null;
  });
  return { values, unknownUnit: null };
}

/**
 * @param {object} document raw API answer
 * @param {number} fetchedAt ms
 * @returns {object} hourly series, in °C, %, hPa, km/h, degrees, mm/h
 */
export function toModel(document, fetchedAt) {
  const times = document.dimensions.time.data.map((time) => Date.parse(time));
  const length = times.length;
  const unknownUnits = [];
  const series = {};
  for (const [key, [name, kind]] of Object.entries(SERIES)) {
    const { values, unknownUnit } = readSeries(document.variables[name], kind, length);
    series[key] = values;
    if (unknownUnit !== null) {
      unknownUnits.push(`${name} in ${unknownUnit}`);
    }
  }
  const windSpeed = [];
  const windDirection = [];
  for (let i = 0; i < length; i += 1) {
    const u = series.eastward[i];
    const v = series.northward[i];
    if (u === null || v === null) {
      windSpeed.push(null);
      windDirection.push(null);
      continue;
    }
    const speed = Math.hypot(u, v);
    windSpeed.push(round(speed));
    // Where the wind comes from, clockwise from north (API documentation).
    windDirection.push(
      speed < 0.5 ? null : Math.round(((Math.atan2(-u, -v) * 180) / Math.PI + 360) % 360) % 360,
    );
  }
  return {
    fetchedAt,
    times,
    temperature: series.temperature.map((value) => round(value)),
    humidity: series.humidity.map((value) =>
      value === null ? null : Math.min(100, Math.max(0, Math.round(value))),
    ),
    pressure: series.pressure.map((value) => round(value)),
    windSpeed,
    windDirection,
    gust: series.gust.map((value) => round(value)),
    precipitation: series.precipitation.map((value) =>
      value === null ? null : round(Math.max(0, value)),
    ),
    cloud: series.cloud.map((value) =>
      value === null ? null : Math.min(100, Math.max(0, Math.round(value))),
    ),
    unknownUnits,
  };
}

// --- Time ---------------------------------------------------------------------

function zonedParts(ms, timeZone = API_TIMEZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(ms))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  );
  return parts;
}

/** "2026-12-03": the New Zealand day of an instant. */
export function localDay(ms) {
  const p = zonedParts(ms);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** The UTC offset of New Zealand at an instant, in ms (+13 h in summer). */
function offsetAt(ms) {
  const p = zonedParts(ms);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - (ms - (ms % 1000));
}

/** The instant of 00:00, New Zealand time, `days` days after the day of `now`. */
export function localMidnight(now, days = 0) {
  const p = zonedParts(now);
  const wall = Date.UTC(p.year, p.month - 1, p.day + days);
  let instant = wall - offsetAt(wall);
  instant = wall - offsetAt(instant);
  return instant;
}

/** The forecast window of a request: today 00:00 to the day after tomorrow 00:00. */
export const requestWindow = (now) => ({ from: localMidnight(now, 0), to: localMidnight(now, 2) });

// --- Values of a moment -------------------------------------------------------

/** The index of the hour in progress, or -1 when the forecast does not cover `now`. */
export function hourIndex(model, now) {
  return model.times.findIndex((time) => time <= now && now < time + HOUR_MS);
}

/**
 * Australian apparent temperature (Steadman 1994, as used by the Bureau of
 * Meteorology): air temperature, humidity and wind at 10 m, in the shade.
 * @param {number} temperature °C
 * @param {number} humidity %
 * @param {number} windKmh km/h
 */
export function apparentTemperature(temperature, humidity, windKmh) {
  const vapour = (humidity / 100) * 6.105 * Math.exp((17.27 * temperature) / (237.7 + temperature));
  return round(temperature + 0.33 * vapour - 0.7 * (windKmh / 3.6) - 4);
}

/**
 * The weather of an hour, as a key of CONDITIONS (i18n.js): precipitation
 * first (rate thresholds of the WMO / MetService wording), then cloud cover.
 */
export function conditionsCode({ precipitation, cloud, temperature }) {
  if (precipitation !== null && precipitation >= 0.2) {
    if (temperature !== null && temperature <= 1) {
      return 'snow';
    }
    if (precipitation >= 7.6) {
      return 'heavy_rain';
    }
    return precipitation >= 2.5 ? 'rain' : 'light_rain';
  }
  if (cloud === null) {
    return null;
  }
  if (cloud < 25) {
    return 'fine';
  }
  return cloud < 75 ? 'partly_cloudy' : 'cloudy';
}

/** Every value of one hour. */
export function hourValues(model, index) {
  const at = (key) => model[key][index] ?? null;
  const temperature = at('temperature');
  const humidity = at('humidity');
  const windSpeed = at('windSpeed');
  return {
    time: model.times[index],
    temperature,
    feelsLike:
      temperature !== null && humidity !== null && windSpeed !== null
        ? apparentTemperature(temperature, humidity, windSpeed)
        : null,
    humidity,
    pressure: at('pressure'),
    windSpeed,
    windDirection: at('windDirection'),
    gust: at('gust'),
    precipitation: at('precipitation'),
    cloud: at('cloud'),
    conditions: conditionsCode({
      precipitation: at('precipitation'),
      cloud: at('cloud'),
      temperature,
    }),
  };
}

/** The values of the hour in progress, or null when the forecast does not cover it. */
export function currentValues(model, now) {
  const index = hourIndex(model, now);
  return index === -1 ? null : hourValues(model, index);
}

// A day needs most of its hours to give a minimum and a maximum.
const MIN_HOURS_PER_DAY = 18;

/**
 * Summary of a New Zealand day (0 today, 1 tomorrow): min/max temperature,
 * rain total (mm), strongest gust, and the day's dominant weather.
 * @returns {object|null} null when the forecast does not cover the day
 */
export function daySummary(model, now, days) {
  const day = localDay(localMidnight(now, days) + HOUR_MS);
  const hours = model.times
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => localDay(time) === day)
    .map(({ index }) => hourValues(model, index));
  const temperatures = hours.map((hour) => hour.temperature).filter((value) => value !== null);
  if (temperatures.length < MIN_HOURS_PER_DAY) {
    return null;
  }
  const rates = hours.map((hour) => hour.precipitation).filter((value) => value !== null);
  const gusts = hours.map((hour) => hour.gust).filter((value) => value !== null);
  const clouds = hours.map((hour) => hour.cloud).filter((value) => value !== null);
  const rain = round(rates.reduce((sum, rate) => sum + rate, 0));
  const daytime = hours.filter((hour) => {
    const hourOfDay = zonedParts(hour.time).hour;
    return hourOfDay >= 7 && hourOfDay < 20;
  });
  const rainyHours = daytime.filter((hour) => (hour.precipitation ?? 0) >= 0.2).length;
  const meanCloud =
    clouds.length === 0 ? null : clouds.reduce((sum, value) => sum + value, 0) / clouds.length;
  let conditions = conditionsCode({ precipitation: 0, cloud: meanCloud, temperature: null });
  if (rainyHours >= 3 || rain >= 5) {
    conditions = Math.min(...temperatures) <= 1 && Math.max(...temperatures) <= 3 ? 'snow' : 'rain';
  } else if (rainyHours >= 1) {
    conditions = 'showers';
  }
  return {
    day,
    min: Math.min(...temperatures),
    max: Math.max(...temperatures),
    rain,
    gust: gusts.length === 0 ? null : Math.max(...gusts),
    conditions,
  };
}

// Rain worth announcing: 0.5 mm/h, light rain that wets.
export const RAIN_THRESHOLD = 0.5;
export const RAIN_HORIZON_HOURS = 3;

/**
 * The first hour of the next RAIN_HORIZON_HOURS (the current one included)
 * with RAIN_THRESHOLD mm/h or more, and the strongest rate of that window.
 * @returns {{ startsAt: number, rate: number }|null}
 */
export function rainSoon(model, now) {
  const end = now + RAIN_HORIZON_HOURS * HOUR_MS;
  const window = model.times
    .map((time, index) => ({ time, rate: model.precipitation[index] }))
    .filter(({ time }) => time + HOUR_MS > now && time < end);
  const wet = window.filter(({ rate }) => rate !== null && rate >= RAIN_THRESHOLD);
  if (wet.length === 0) {
    return null;
  }
  return {
    startsAt: Math.max(wet[0].time, now - (now % 60_000)),
    rate: Math.max(...wet.map(({ rate }) => rate)),
  };
}

/** The coming hours, every `step` hours from the next one: what the widget lists. */
export function comingHours(model, now, count = 4, step = 3) {
  const index = hourIndex(model, now);
  const start = index === -1 ? model.times.findIndex((time) => time > now) : index + 1;
  if (start === -1) {
    return [];
  }
  const hours = [];
  for (let i = start; i < model.times.length && hours.length < count; i += step) {
    hours.push(hourValues(model, i));
  }
  return hours;
}

/** "15:00", New Zealand time. */
export function clockTime(ms) {
  const p = zonedParts(ms);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}
