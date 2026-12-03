// -----------------------------------------------------------------------------
// The "Rain expected" scene trigger.
//
// The precipitation feature says how wet the hour in progress is; a scene
// cannot read the coming hours from it. This trigger fires ONE event when the
// forecast starts showing rain (RAIN_THRESHOLD mm/h or more) within the next
// RAIN_HORIZON_HOURS hours, after a dry look: bring the washing in, close the
// skylight, stop the irrigation. It fires again only after a dry look.
//
// It is evaluated on the hourly forecast kept by the integration, every
// minute: no request is spent for it. The first look at a town only records
// the situation (an event says "this changed"), and the last state is kept in
// /data, so a restart neither repeats nor loses one.
// -----------------------------------------------------------------------------

import { RAIN_HORIZON_HOURS, rainSoon } from './model.js';

export const RAIN_TRIGGER_KEY = 'metservice_rain_expected';

/**
 * @param {boolean|null} previous whether rain was expected at the last look
 * @param {object} model the forecast kept
 * @param {number} now
 * @returns {{ expected: boolean, event: { startsAt, rate }|null }}
 */
export function rainTransition(previous, model, now) {
  const soon = rainSoon(model, now);
  const expected = soon !== null;
  return { expected, event: expected && previous === false ? soon : null };
}

/** The flat `data` of publishSceneEvent: the filter (device) and the declared variables. */
export function rainEventData({ deviceExternalId, townLabel, event, now }) {
  return {
    device: deviceExternalId,
    town: townLabel,
    starts_at: new Date(event.startsAt).toISOString(),
    minutes: Math.max(0, Math.round((event.startsAt - now) / 60_000)),
    rate: event.rate,
    horizon_hours: RAIN_HORIZON_HOURS,
  };
}
