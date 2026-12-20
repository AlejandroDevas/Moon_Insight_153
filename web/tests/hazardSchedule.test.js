import { describe, expect, test } from 'vitest';
import {
  buildSiteEvents,
  hazardSummary,
  hashSeed,
  moonQuakes,
  poisson,
  radiationStorms,
  rngFor,
  steepShare,
  surfaceDistanceKm,
} from '../src/hazards/hazardSchedule.js';
import { DATA_END_MS, DATA_START_MS, MOON_RADIUS_KM, SEP_LEVELS } from '../src/hazards/hazardModel.js';

/** A square terrain of `n` cells, `pixelM` apart; `slope` is the rise per cell in metres (0 = flat). */
function terrain(n = 201, pixelM = 5, slope = 0) {
  const heights = new Float32Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) heights[r * n + c] = slope * c * pixelM;
  }
  return { rows: n, cols: n, pixelM, minM: 0, maxM: 1000, observerRc: [n / 2, n / 2], northBearingDeg: 0, heights };
}

const SITE = { siteId: 'test-site', latDeg: -89.5, lonDeg: 0 };

describe('random numbers', () => {
  test('the same key gives the same numbers', () => {
    const a = rngFor('same');
    const b = rngFor('same');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hashSeed('same')).not.toBe(hashSeed('other'));
  });

  test('the Poisson sampler averages its mean', () => {
    const rng = rngFor('poisson');
    let total = 0;
    for (let i = 0; i < 4000; i++) total += poisson(4, rng);
    expect(total / 4000).toBeGreaterThan(3.8);
    expect(total / 4000).toBeLessThan(4.2);
  });
});

describe('geometry', () => {
  test('distance over the surface: zero to itself, half a circumference to the antipode', () => {
    expect(surfaceDistanceKm(10, 20, 10, 20)).toBeCloseTo(0, 6);
    expect(surfaceDistanceKm(0, 0, 0, 180)).toBeCloseTo(Math.PI * MOON_RADIUS_KM, 3);
  });

  test('a flat site has no steep ground, a 35° plane is all steep', () => {
    expect(steepShare(terrain(201, 5, 0), 500)).toBe(0);
    expect(steepShare(terrain(201, 5, 0.7), 500)).toBeGreaterThan(0.99);
  });
});

describe('the schedule', () => {
  test('the same site always gets the same events', () => {
    const t = terrain(201, 5, 0.3);
    const first = buildSiteEvents({ ...SITE, terrain: t });
    const second = buildSiteEvents({ ...SITE, terrain: t });
    expect(second).toEqual(first);
  });

  test('events are sorted and fall inside the data range', () => {
    const events = buildSiteEvents({ ...SITE, terrain: terrain(201, 5, 0.3) });
    for (let i = 1; i < events.length; i++) expect(events[i].atMs).toBeGreaterThanOrEqual(events[i - 1].atMs);
    for (const event of events) {
      expect(event.atMs).toBeGreaterThanOrEqual(DATA_START_MS);
      expect(event.atMs).toBeLessThan(DATA_END_MS);
    }
  });

  test('storms have a level, and last until their end', () => {
    for (const storm of radiationStorms()) {
      expect(SEP_LEVELS).toContain(storm.level);
      expect(storm.endMs).toBeGreaterThan(storm.atMs);
    }
  });

  test('the Moon has about 45 shallow quakes in 2026–2030 (9 a year over five years)', () => {
    const count = moonQuakes().length;
    expect(count).toBeGreaterThan(25);
    expect(count).toBeLessThan(70);
  });

  test('a site on flat ground gets no slope failures', () => {
    const events = buildSiteEvents({ ...SITE, terrain: terrain(201, 5, 0) });
    expect(events.some((e) => e.type === 'landslide')).toBe(false);
  });
});

describe('the summary', () => {
  test('chances are between 0 and 1, and a small site is almost never hit by a large impact', () => {
    const rows = hazardSummary({ terrain: terrain(201, 5, 0.3) });
    for (const row of rows) {
      expect(row.probability).toBeGreaterThanOrEqual(0);
      expect(row.probability).toBeLessThanOrEqual(1);
    }
    const meteor = rows.find((row) => row.type === 'meteor');
    expect(meteor.probability).toBeLessThan(0.01); // 1 km² site, 3 m impactors, five years
  });

  test('radiation storms of S1 or more are expected about 18 times in five years', () => {
    const s1 = hazardSummary({ terrain: terrain() }).find((row) => row.type === 'radiation' && row.level === 'S1');
    expect(s1.expected).toBeGreaterThan(14);
    expect(s1.expected).toBeLessThan(22);
  });
});

describe('demonstration mode', () => {
  test('it is off by default: the realistic summary is unchanged', () => {
    const t = terrain(201, 5, 0.3);
    expect(hazardSummary({ terrain: t })).toEqual(hazardSummary({ terrain: t, demo: false }));
  });

  test('it makes impacts certain enough to appear within five years on a 25 km² site', () => {
    const big = terrain(1001, 5, 0.3); // 5 km × 5 km, the size of a site's terrain
    const meteor = hazardSummary({ terrain: big, demo: true }).find((r) => r.type === 'meteor');
    expect(meteor.probability).toBeGreaterThan(0.99);
    const events = buildSiteEvents({ ...SITE, terrain: big, demo: true });
    expect(events.filter((e) => e.type === 'meteor').length).toBeGreaterThan(0);
  });

  test('slope failures become possible on steep ground', () => {
    const steep = terrain(201, 5, 0.7);
    const real = hazardSummary({ terrain: steep }).find((r) => r.type === 'landslide');
    const demo = hazardSummary({ terrain: steep, demo: true }).find((r) => r.type === 'landslide');
    expect(demo.ratePerYear).toBeGreaterThan(real.ratePerYear * 1000);
  });
});
