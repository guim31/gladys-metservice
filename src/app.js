// -----------------------------------------------------------------------------
// The MetService integration: one device per followed town, fed by the
// MetService Point Forecast API.
//
// Refresh: the core cannot be trusted to poll external devices (Gladys#3198),
// so a one-minute tick does three things for every added town:
//   - a new request when the last one is one period old (the configured
//     interval): the hourly forecast of today and tomorrow, kept in /data;
//   - the values of the hour in progress, read from the forecast kept, sent
//     when they changed (a new hour moves them on without any request);
//   - the "Rain expected" trigger, evaluated on that same forecast.
// The core's onPoll is a fallback that follows the same rule: while the tick
// runs, it never spends a request.
//
// Errors: a refused key (401) or request (402/403: plan, usage limit) is said
// once; a failed town is tried again after RETRY_MS (15 min) or its period if
// shorter (the user may fix the key in the console without touching the
// configuration); a 429 stops every request for one hour. A new New Zealand
// day also makes a town due: tomorrow's values need the new window.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  DEFAULT_CONFIG,
  LANGUAGES,
  isConfigured,
  normalizeConfig,
  resolveTowns,
} from './config.js';
import { buildDevice, buildStates, deviceIds } from './device.js';
import { MESSAGES, REPORT, SUMMARY, TEXT, allLanguages, conditionsLabel } from './i18n.js';
import { createIssueLog } from './issues.js';
import { VARIABLES, fetchForecast } from './metocean.js';
import { currentValues, daySummary, localDay, requestWindow, toModel } from './model.js';
import { RAIN_TRIGGER_KEY, rainEventData, rainTransition } from './rain.js';
import { Store } from './store.js';
import {
  WIDGET_KEY,
  buildForecastContent,
  pickTownContent,
  unknownTownContent,
  waitingContent,
} from './widgets.js';

const logger = createLogger({ name: 'metservice' });

export const TICK_MS = 60_000;
// Unchanged values are sent again this often, so Gladys never shows
// "no recent value" (it does past 48 h).
export const STATE_HEARTBEAT_MS = 12 * 60 * 60 * 1000;
export const RATE_LIMIT_PAUSE_MS = 60 * 60 * 1000;
// After a failed request, a town is tried again after this (or its period, if shorter).
export const RETRY_MS = 15 * 60 * 1000;
export const TEST_ACTION_KEY = 'test_connection';
export const FORECAST_ACTION_KEY = 'metservice_get_forecast';

/** An action failure: Gladys shows the multi-language message in red. */
export class ActionFailure extends Error {
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

const ERROR_MESSAGES = {
  invalid_key: 'invalidKey',
  forbidden: 'forbidden',
  rate_limit: 'rateLimit',
};

export class MetServiceApp {
  /**
   * @param {object} gladys GladysIntegration (or the SDK's fake Gladys)
   * @param {object} [options] test seams
   * @param {Store} [options.store]
   * @param {typeof fetch} [options.fetch]
   * @param {boolean} [options.timers] run the refresh tick
   * @param {() => number} [options.now]
   */
  constructor(gladys, { store = new Store(), fetch, timers = true, now = () => Date.now() } = {}) {
    this.gladys = gladys;
    this.store = store;
    this.fetch = fetch;
    this.timers = timers;
    this.now = now;
    this.config = normalizeConfig(DEFAULT_CONFIG);
    this.resolved = { towns: [], unknown: [], dropped: 0 };
    this.issues = createIssueLog(logger);
    this.inFlight = new Map();
    this.failedAt = new Map();
    this.blockedUntil = 0;
    this.keyRefused = false;
    this.lastStatus = null;
    this.timer = null;
    this.stopped = false;
    this.loaded = false;
    store.onError = (err) => this.issues.fail('store', `Cannot write under /data (${err.message})`);
    store.onSaved = () => this.issues.ok('store', 'Writing under /data works again');
  }

  get towns() {
    return this.resolved.towns;
  }

  periodMs() {
    return this.config.refresh_minutes * 60_000;
  }

  /** API units a month at this pace: variables × towns × requests. */
  monthlyUnits() {
    const perDay = Math.ceil((24 * 60) / this.config.refresh_minutes);
    return VARIABLES.length * this.towns.length * perDay * 30;
  }

  // --- Lifecycle --------------------------------------------------------------

  /** (Re)connection: read the config, publish the devices, refresh what is due. */
  async start() {
    // Gladys keeps the connection status in memory: after a restart of Gladys
    // it must be sent again, even when it did not change here.
    this.lastStatus = null;
    if (!this.loaded) {
      await this.store.load();
      this.loaded = true;
    }
    await this.applyConfig(await this.gladys.getConfig());
  }

  async reconfigure(rawConfig) {
    logger.info('New configuration received');
    await this.applyConfig(rawConfig);
  }

  async applyConfig(rawConfig) {
    const previousKey = this.config.api_key;
    this.config = normalizeConfig(rawConfig);
    if (this.config.api_key !== previousKey) {
      // A new key: its limits and its verdict are its own.
      this.blockedUntil = 0;
      this.keyRefused = false;
      this.issues.clear();
      this.failedAt.clear();
    }
    this.resolved = resolveTowns(this.config);
    if (this.resolved.unknown.length > 0) {
      logger.warn(`Unknown town(s) ignored: ${this.resolved.unknown.slice(0, 5).join(', ')}`);
    }
    logger.info(
      `${this.towns.length} town(s) followed, one request every ` +
        `${this.config.refresh_minutes} min each`,
    );
    for (const id of this.failedAt.keys()) {
      if (!this.towns.some((town) => town.id === id)) {
        this.failedAt.delete(id);
      }
    }
    await this.store.keepOnly(this.towns.map((town) => town.id));
    await this.gladys.publishDiscoveredDevices(this.devices());
    this.schedule();
    if (!isConfigured(this.config)) {
      await this.setStatus(false, 'notConfigured');
      return;
    }
    if (this.towns.length === 0) {
      await this.setStatus(false, 'noTown');
      return;
    }
    await this.refreshDue({ verify: true });
    if (!this.blocked() && !this.keyRefused && !this.issues.isFailing('network')) {
      await this.setStatus(true, null);
    }
  }

  devices() {
    return this.towns.map((town) => buildDevice(this.gladys, town, this.config.language));
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.timer = null;
    return this.store.flush();
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.timers || this.stopped) {
      return;
    }
    this.timer = setTimeout(async () => {
      this.timer = null;
      try {
        await this.tick();
      } catch (err) {
        logger.error(`Refresh cycle failed (${err.message})`);
      } finally {
        this.schedule();
      }
    }, TICK_MS);
  }

  /** Every minute: the requests due, then the values and the trigger of every added town. */
  async tick() {
    await this.refreshDue();
    if (this.gladys.connected === false) {
      return;
    }
    const created = this.createdIds();
    for (const town of this.towns) {
      const reading = this.store.reading(town.id);
      if (reading && created.has(deviceIds(this.gladys, town).device)) {
        await this.publishTown(town, reading);
        await this.checkRain(town, reading);
      }
    }
  }

  // --- Refresh ----------------------------------------------------------------

  blocked() {
    return this.now() < this.blockedUntil;
  }

  createdIds() {
    return new Set((this.gladys.devices ?? []).map((device) => device.external_id));
  }

  townOf(externalId) {
    return this.towns.find((town) => deviceIds(this.gladys, town).device === externalId) ?? null;
  }

  /**
   * A town is due when its last forecast is one period old (30 s of slack for
   * the tick) or from another New Zealand day (tomorrow's values would be
   * missing), but not before RETRY_MS after a failed request.
   */
  isDue(town) {
    const now = this.now();
    const failedAt = this.failedAt.get(town.id);
    if (failedAt !== undefined && now - failedAt < Math.min(RETRY_MS, this.periodMs()) - 30_000) {
      return false;
    }
    const reading = this.store.reading(town.id);
    return (
      !reading ||
      now - reading.fetchedAt >= this.periodMs() - 30_000 ||
      localDay(reading.fetchedAt) !== localDay(now)
    );
  }

  /**
   * Request every added town that is due, one after the other. `verify`: with
   * no town added yet, request the first one once, to check the key (its
   * forecast is kept for when the device is added).
   */
  async refreshDue({ verify = false } = {}) {
    if (!isConfigured(this.config) || this.gladys.connected === false || this.blocked()) {
      logger.debug('Refresh skipped (not configured, Gladys unreachable or paused)');
      return;
    }
    const created = this.createdIds();
    let due = this.towns.filter(
      (town) => created.has(deviceIds(this.gladys, town).device) && this.isDue(town),
    );
    const anyAdded = this.towns.some((town) => created.has(deviceIds(this.gladys, town).device));
    if (verify && !anyAdded && this.towns.every((town) => this.isDue(town))) {
      due = this.towns.slice(0, 1);
    }
    for (const town of due) {
      if (this.blocked()) {
        break;
      }
      await this.refreshTown(town).catch(() => {});
    }
  }

  /**
   * One request for one town, then its states, its trigger and the widget.
   * Concurrent callers share the request in progress.
   * @throws the MetOceanError (already logged and reported)
   */
  refreshTown(town) {
    const running = this.inFlight.get(town.id);
    if (running) {
      return running;
    }
    const run = this.readTown(town).finally(() => this.inFlight.delete(town.id));
    this.inFlight.set(town.id, run);
    return run;
  }

  async readTown(town) {
    let document;
    logger.debug(`Requesting the forecast of ${town.label}`);
    const { from, to } = requestWindow(this.now());
    try {
      document = await fetchForecast({
        apiKey: this.config.api_key,
        town,
        from,
        to,
        fetch: this.fetch,
      });
    } catch (err) {
      this.failedAt.set(town.id, this.now());
      await this.onFetchError(town, err);
      throw err;
    }
    const model = toModel(document, this.now());
    if (model.unknownUnits.length > 0) {
      this.issues.fail('units', `Unknown units, values skipped: ${model.unknownUnits.join(', ')}`);
    } else {
      this.issues.ok('units', 'Every MetService unit is known again');
    }
    await this.onFetchSuccess(town);
    this.failedAt.delete(town.id);
    if (!this.towns.includes(town)) {
      // Removed from the configuration while the request ran.
      return model;
    }
    await this.store.setReading(town.id, model);
    if (this.createdIds().has(deviceIds(this.gladys, town).device)) {
      await this.publishTown(town, model);
      await this.checkRain(town, model);
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
    }
    return model;
  }

  async onFetchSuccess(town) {
    this.issues.ok(`town:${town.id}`, `${town.label}: MetService answers again`);
    const wasDown = this.keyRefused || this.issues.isFailing('network');
    this.issues.ok('network', 'MetService answers again');
    this.issues.ok('key', 'MetService accepts the API key again');
    this.issues.ok('quota', 'MetService accepts requests again');
    this.keyRefused = false;
    if (wasDown || this.lastStatus?.connected === false) {
      await this.setStatus(true, null);
    }
  }

  async onFetchError(town, err) {
    switch (err.code) {
      case 'invalid_key':
      case 'forbidden':
        this.keyRefused = true;
        this.issues.fail('key', `MetService refused the request (${err.message})`);
        await this.setStatus(false, ERROR_MESSAGES[err.code]);
        break;
      case 'rate_limit':
        this.blockedUntil = this.now() + RATE_LIMIT_PAUSE_MS;
        this.issues.fail('quota', 'MetService asks to slow down (HTTP 429): no request for 1 h');
        await this.setStatus(false, 'rateLimit');
        break;
      case 'network':
      case 'timeout':
      case 'http':
        this.issues.fail('network', `MetService request failed (${err.message})`);
        await this.setStatus(false, 'unreachable');
        break;
      default:
        // An answer for this town only that cannot be read: the others go on.
        this.issues.fail(`town:${town.id}`, `${town.label}: ${err.message}`);
    }
  }

  async publishTown(town, model) {
    const states = buildStates(this.gladys, town, model, this.config.language, this.now());
    await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
  }

  async checkRain(town, model) {
    const previous = this.store.rainSeen(town.id);
    const now = this.now();
    const { expected, event } = rainTransition(previous, model, now);
    if (!event) {
      if (previous !== expected) {
        await this.store.setRainSeen(town.id, expected);
      }
      return;
    }
    logger.info(`${town.label}: rain expected within the next hours`);
    try {
      await this.gladys.publishSceneEvent(
        RAIN_TRIGGER_KEY,
        rainEventData({
          deviceExternalId: deviceIds(this.gladys, town).device,
          townLabel: town.label,
          event,
          now,
        }),
      );
      // Recorded once fired: a failed event is tried again at the next tick.
      await this.store.setRainSeen(town.id, true);
      this.issues.ok('rain-trigger', 'The "Rain expected" trigger can be fired again');
    } catch (err) {
      this.issues.fail('rain-trigger', `Cannot fire the "Rain expected" trigger (${err.message})`);
    }
  }

  async setStatus(connected, messageKey) {
    const key = `${connected}:${messageKey}`;
    if (this.lastStatus?.key === key) {
      return;
    }
    this.lastStatus = { key, connected };
    try {
      await this.gladys.setConnectionStatus(
        connected,
        messageKey ? MESSAGES[messageKey] : undefined,
      );
    } catch (err) {
      this.lastStatus = null;
      logger.debug(`Connection status not sent (${err.message})`);
    }
  }

  // --- Gladys events ----------------------------------------------------------

  /** The core's poll (fallback): requests only when the tick has not. */
  async poll(device) {
    const town = this.townOf(device.external_id);
    if (!town) {
      return;
    }
    const reading = this.store.reading(town.id);
    if (isConfigured(this.config) && !this.blocked() && this.isDue(town)) {
      await this.refreshTown(town).catch(() => {});
    } else if (reading) {
      await this.publishTown(town, reading);
    }
  }

  /** A device was just added: send everything now (Gladys dropped what came before). */
  async deviceCreated(device) {
    const town = this.townOf(device.external_id);
    if (!town) {
      return;
    }
    const reading = this.store.reading(town.id);
    if (reading && !this.isDue(town)) {
      await this.publishTown(town, reading);
      await this.checkRain(town, reading);
      this.gladys.requestWidgetRefresh(WIDGET_KEY);
      return;
    }
    if (isConfigured(this.config) && !this.blocked()) {
      await this.refreshTown(town).catch(() => {});
    }
  }

  // --- Widget, actions --------------------------------------------------------

  widgetContent({ settings = {}, language } = {}) {
    const lang = LANGUAGES.includes(language) ? language : this.config.language;
    const externalId = typeof settings.device === 'string' ? settings.device : '';
    if (externalId === '') {
      return pickTownContent(lang);
    }
    const town = this.townOf(externalId);
    if (!town) {
      return unknownTownContent(lang);
    }
    const reading = this.store.reading(town.id);
    if (!reading) {
      return waitingContent(lang);
    }
    const device = (this.gladys.devices ?? []).find((item) => item.external_id === externalId);
    return buildForecastContent({
      deviceExternalId: externalId,
      label: device?.name ?? town.label,
      model: reading,
      language: lang,
      now: this.now(),
      showHours: settings.show_hours !== false,
      showDays: settings.show_days !== false,
    });
  }

  /** "Test the connection": one request for the first town, a report in every language. */
  async testConnection() {
    logger.info('Connection test requested');
    if (!isConfigured(this.config)) {
      throw new ActionFailure(MESSAGES.notConfigured);
    }
    if (this.blocked()) {
      throw new ActionFailure(MESSAGES.rateLimit);
    }
    const [town] = this.towns;
    if (!town) {
      throw new ActionFailure(MESSAGES.noTown);
    }
    let model;
    try {
      model = await this.refreshTown(town);
    } catch (err) {
      throw new ActionFailure(MESSAGES[ERROR_MESSAGES[err.code] ?? 'unreachable']);
    }
    const hour = currentValues(model, this.now());
    return allLanguages((language) => {
      const report = REPORT[language];
      const lines = [];
      if (hour && hour.temperature !== null) {
        lines.push(
          report.ok(
            town.label,
            hour.temperature,
            conditionsLabel(hour.conditions, language) ?? '?',
          ),
        );
      }
      lines.push(report.pace(this.config.refresh_minutes, this.towns.length, this.monthlyUnits()));
      if (this.resolved.dropped > 0) {
        lines.push(report.dropped(this.resolved.dropped));
      }
      return lines.join(' ');
    });
  }

  /**
   * Scene action "Get the MetService forecast": today's or tomorrow's summary
   * of a town, from the forecast kept (no request), as scene variables.
   */
  forecastAction(fields = {}) {
    const town = this.townOf(typeof fields.device === 'string' ? fields.device : '');
    if (!town) {
      throw new ActionFailure(MESSAGES.unknownDevice);
    }
    const reading = this.store.reading(town.id);
    const days = fields.day === 'tomorrow' ? 1 : 0;
    const summary = reading ? daySummary(reading, this.now(), days) : null;
    if (!summary) {
      throw new ActionFailure(MESSAGES.noForecast);
    }
    const language = this.config.language;
    const conditions = conditionsLabel(summary.conditions, language) ?? '';
    const dayLabel = days === 1 ? TEXT[language].tomorrow : TEXT[language].today;
    const gust = summary.gust === null ? null : Math.round(summary.gust);
    return {
      summary: SUMMARY[language](town.label, dayLabel, summary, conditions, gust),
      conditions,
      min: summary.min,
      max: summary.max,
      rain: summary.rain,
      gust: gust ?? 0,
    };
  }
}

/**
 * Register every SDK handler on a GladysIntegration (or the SDK's fake Gladys).
 * @returns {{ app: MetServiceApp, ready: Promise<void>, stop: () => Promise<void> }}
 */
export function registerHandlers(gladys, options = {}) {
  const app = new MetServiceApp(gladys, options);
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });
  // Handlers wait for the first initialization: an event during it is not lost.
  const whenReady =
    (fn) =>
    async (...args) => {
      await ready;
      return fn(...args);
    };

  gladys.on('connected', async () => {
    try {
      await app.start();
    } catch (err) {
      logger.error(`Initialization failed (${err.message})`);
      await gladys.setConnectionStatus(false, MESSAGES.initFailed).catch(() => {});
    } finally {
      resolveReady();
    }
  });

  gladys.onScanRequest(whenReady(() => gladys.publishDiscoveredDevices(app.devices())));
  gladys.onPoll(whenReady((device) => app.poll(device)));
  gladys.onDeviceCreated(whenReady((device) => app.deviceCreated(device)));
  // Updated ("Update" in Discovery, or renamed): states again, and the widget
  // shows the name given in Gladys.
  gladys.onDeviceUpdated(
    whenReady(async (device) => {
      await app.deviceCreated(device);
      gladys.requestWidgetRefresh(WIDGET_KEY);
    }),
  );
  gladys.onDeviceDeleted(whenReady(() => gladys.requestWidgetRefresh(WIDGET_KEY)));
  gladys.onConfigUpdated(whenReady((config) => app.reconfigure(config)));
  gladys.onAction(
    TEST_ACTION_KEY,
    whenReady(() => app.testConnection()),
  );
  gladys.onSceneAction(
    FORECAST_ACTION_KEY,
    whenReady((fields) => app.forecastAction(fields)),
  );
  gladys.onWidgetGet(
    WIDGET_KEY,
    whenReady((request) => app.widgetContent(request)),
  );
  // Read-only: nothing to set.
  gladys.onSetValue(async () => {
    throw new Error('MetService features are read-only');
  });

  return { app, ready, stop: () => app.stop() };
}

export const SCENE_TRIGGER_KEYS = [RAIN_TRIGGER_KEY];
export const SCENE_ACTION_KEYS = [FORECAST_ACTION_KEY];
export const WIDGET_KEYS = [WIDGET_KEY];
export const ACTION_KEYS = [TEST_ACTION_KEY];
