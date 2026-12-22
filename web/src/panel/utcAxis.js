import { getLocale } from '../i18n.js';

/**
 * uPlot `tzDate` option: formats time in UTC whatever the browser's time zone,
 * so the chart agrees with the UTC date field and the countdowns.
 * Returns a Date whose *local* getters show the UTC wall-clock time.
 * @param {number} tsSeconds Unix time in seconds
 */
export function utcTzDate(tsSeconds) {
  const date = new Date(tsSeconds * 1000);
  return new Date(date.getTime() + date.getTimezoneOffset() * 60_000);
}

const DAY_S = 86_400;

/** "18 sept" / "18 Sept": day and month in words, so 9/8 is never read as 8/9. UTC, in the active language. */
export function dayMonth(ms) {
  const parts = new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatToParts(ms);
  const part = (type) => parts.find((p) => p.type === type).value;
  return `${part('day')} ${part('month')}`;
}

/** uPlot axis `values`: the date of each mark or, when marks are closer than a day, its UTC hour (the date at midnight). */
export function axisDates(_plot, marks, _axisIndex, _space, stepSeconds) {
  return marks.map((s) => (stepSeconds >= DAY_S || s % DAY_S === 0 ? dayMonth(s * 1000) : new Date(s * 1000).toISOString().slice(11, 16)));
}
