import { describe, expect, test } from 'vitest';
import { openingTime } from '../src/openingTime.js';
import { makeSite } from './helpers.js';

const DAY = 24 * 3_600_000;
const START = Date.UTC(2026, 0, 1);
const DAYS = 5 * 365;
/** Light all day, but only for ten days from each of `days` (days since 2026-01-01). */
const lit = (...days) => {
  const sunEl = Array.from({ length: DAYS * 24 }, (_, hour) => (days.some((day) => hour >= day * 24 && hour < (day + 10) * 24) ? 5 : -5));
  return makeSite({ sunEl, earthEl: sunEl });
};
const site = lit(400, 700, 1100);
const day = (n) => START + n * DAY;

describe('the date the page opens on', () => {
  test('is the sunniest week of 2027 until that year comes', () => {
    expect(openingTime(site, Date.UTC(2026, 5, 1))).toBe(day(400));
  });
  test('is never one that has gone by', () => {
    expect(openingTime(site, day(500))).toBe(day(700));
    expect(openingTime(site, day(900))).toBe(day(1100));
  });
  test('falls back to 2027 once the data has run out', () => {
    expect(openingTime(site, day(DAYS + 30))).toBe(day(400));
  });
});
