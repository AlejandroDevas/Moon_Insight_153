import { litStart } from './metrics/overview.js';
import { clampTime } from './panel/controls.js';

const DAY_MS = 24 * 3_600_000;
const YEAR_MS = 365 * DAY_MS;
const FIRST_MS = Date.UTC(2027, 0, 1);
const STAY_MS = 7 * DAY_MS;

/**
 * First date shown: the sunniest week of 2027, so the terrain is lit on arrival; from then on, of the twelve months to
 * come. Once the data has run out it is 2027 again (1 Jan if no week fits).
 */
export function openingTime(site, now = Date.now()) {
  const sunniest = (fromMs) => litStart(site, { stayMs: STAY_MS, fromMs, toMs: fromMs + YEAR_MS });
  return clampTime(site.eph, sunniest(Math.max(FIRST_MS, now)) ?? sunniest(FIRST_MS) ?? FIRST_MS).timeMs;
}
