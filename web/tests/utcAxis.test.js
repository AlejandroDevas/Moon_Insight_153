// @vitest-environment node
import { afterEach, describe, expect, test } from 'vitest';
import { setLocale } from '../src/i18n.js';
import { axisDates, utcTzDate } from '../src/panel/utcAxis.js';

describe('utcTzDate', () => {
  test('a browser in UTC-5 still sees UTC wall-clock fields', () => {
    process.env.TZ = 'America/Bogota';
    const seconds = Date.UTC(2026, 0, 1, 12, 30) / 1000;
    // precondition: the process really is in UTC-5, so a plain Date would show 07:30
    expect(new Date(seconds * 1000).getHours()).toBe(7);

    const shifted = utcTzDate(seconds);
    expect(shifted.getHours()).toBe(12);
    expect(shifted.getMinutes()).toBe(30);
    expect(shifted.getDate()).toBe(1);
  });
});

describe('axis dates', () => {
  const at = (...args) => Date.UTC(...args) / 1000;
  afterEach(() => setLocale('es'));

  test('days are written with the month in words, in the language of the page', () => {
    expect(axisDates(null, [at(2027, 8, 18), at(2027, 8, 20)], 0, 50, 2 * 86400)[0]).toMatch(/^18 sept?$/);
    setLocale('en');
    expect(axisDates(null, [at(2027, 8, 18)], 0, 50, 86400)[0]).toMatch(/^18 Sept?$/);
  });

  test('within a day it shows the UTC hour, and the date where a day starts', () => {
    const [before, midnight, after] = axisDates(null, [at(2027, 0, 11, 18), at(2027, 0, 12), at(2027, 0, 12, 6)], 0, 50, 6 * 3600);
    expect(before).toBe('18:00');
    expect(midnight).toBe('12 ene');
    expect(after).toBe('06:00');
  });
});
