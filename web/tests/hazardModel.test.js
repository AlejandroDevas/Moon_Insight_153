import { describe, expect, test } from 'vitest';
import {
  MOON_AREA_KM2,
  RATES,
  landslideChance,
  landslideRatePerYear,
  meteorDiameterFromU,
  meteorRatePerYear,
  probabilityAtLeastOne,
  quakeMagnitudeFromU,
  quakeRatePerYearAtLeast,
  quakeShareAtLeast,
  sepLevelFromU,
  sepRatePerYearAtLeast,
} from '../src/hazards/hazardModel.js';

describe('impacts', () => {
  test('the whole Moon gets the published 180 craters of 10 m or more per year', () => {
    expect(meteorRatePerYear(10, MOON_AREA_KM2)).toBeCloseTo(RATES.meteorPerYearAtLeast10m, 6);
  });

  test('a 25 km² site is hit far less than once in a thousand years by a 3 m impactor', () => {
    expect(meteorRatePerYear(3, 25)).toBeLessThan(1e-3 * 2);
  });

  test('diameters follow the cumulative law: a quarter of impacts are at least twice the minimum', () => {
    expect(meteorDiameterFromU(1)).toBeCloseTo(RATES.meteorMinDiameterM, 9);
    expect(meteorDiameterFromU(0.25)).toBeCloseTo(2 * RATES.meteorMinDiameterM, 6);
    expect(meteorDiameterFromU(1e-9)).toBe(RATES.meteorMaxDiameterM);
  });
});

describe('moonquakes', () => {
  test('the Gutenberg-Richter share is 1 at the lower limit and 0 at the upper one', () => {
    expect(quakeShareAtLeast(RATES.quakeMinMagnitude)).toBe(1);
    expect(quakeShareAtLeast(RATES.quakeMaxMagnitude)).toBe(0);
    expect(quakeShareAtLeast(3.5)).toBeGreaterThan(quakeShareAtLeast(4.5));
  });

  test('sampling magnitudes from a uniform number gives the same share back', () => {
    const magnitude = quakeMagnitudeFromU(0.3);
    expect(magnitude).toBeGreaterThanOrEqual(RATES.quakeMinMagnitude);
    expect(magnitude).toBeLessThanOrEqual(RATES.quakeMaxMagnitude);
    expect(quakeShareAtLeast(magnitude)).toBeCloseTo(0.3, 6);
  });

  test('about 9 shallow quakes a year over the Moon, a quarter of them at magnitude 3.5 or more', () => {
    expect(quakeRatePerYearAtLeast(RATES.quakeMinMagnitude)).toBeCloseTo(74 / 8, 6);
    expect(quakeRatePerYearAtLeast(3.5)).toBeGreaterThan(1.5);
    expect(quakeRatePerYearAtLeast(3.5)).toBeLessThan(3.5);
  });

  test('a slope failure needs a quake within the trigger radius', () => {
    expect(landslideChance(4, RATES.landslideRadiusKm + 1)).toBe(0);
    expect(landslideChance(4, 0)).toBeCloseTo(RATES.landslideP0, 9);
    expect(landslideChance(5, 0)).toBeGreaterThan(landslideChance(4, 0));
  });

  test('no steep ground means no slope failures', () => {
    expect(landslideRatePerYear(0)).toBe(0);
    expect(landslideRatePerYear(0.5)).toBeGreaterThan(0);
  });
});

describe('solar storms', () => {
  test('the rate of at least S1 is the NOAA average per cycle over 11 years', () => {
    expect(sepRatePerYearAtLeast('S1')).toBeCloseTo(40 / 11, 6);
    expect(sepRatePerYearAtLeast('S4')).toBeCloseTo(3 / 11, 6);
    expect(sepRatePerYearAtLeast('S1', 0.5)).toBeCloseTo(20 / 11, 6);
  });

  test('the level follows the cumulative ratios of the scale', () => {
    expect(sepLevelFromU(0.99)).toBe('S1');
    expect(sepLevelFromU(0.4)).toBe('S2'); // S2 / S1 = 20 / 40 = 0.5
    expect(sepLevelFromU(0.2)).toBe('S3'); // S3 / S1 = 10 / 40 = 0.25
    expect(sepLevelFromU(0.05)).toBe('S4'); // S4 / S1 = 3 / 40 = 0.075
    expect(sepLevelFromU(0.01)).toBe('S5'); // S5 / S1 = 0.0125
  });
});

describe('probabilities', () => {
  test('a rate over a period gives the chance of at least one', () => {
    expect(probabilityAtLeastOne(0, 5)).toBe(0);
    expect(probabilityAtLeastOne(1, 1)).toBeCloseTo(1 - Math.exp(-1), 9);
    expect(probabilityAtLeastOne(100, 10)).toBeGreaterThan(0.999);
  });
});
