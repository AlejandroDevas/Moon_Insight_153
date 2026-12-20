/**
 * Reproducible hazard events for the south pole, sampled from the rates in hazardModel.js.
 *
 * Each event comes from a seeded random generator keyed by what it is (the year, the site, the quake), so the
 * same site always shows the same events and a shared link never changes them. Events are sampled over the
 * app's data range only, 2026 to 2030.
 */
import { gridToScene, slopeDegAt } from '../scene/terrainData.js';
import {
  DATA_END_MS,
  DATA_START_MS,
  DATA_YEARS,
  DEMO_FACTORS,
  MOON_RADIUS_KM,
  RATES,
  SEP_LEVELS,
  landslideChance,
  meteorDiameterFromU,
  meteorRatePerYear,
  probabilityAtLeastOne,
  quakeMagnitudeFromU,
  quakeRatePerYearAtLeast,
  landslideRatePerYear,
  sepLevelFromU,
  sepRatePerYearAtLeast,
} from './hazardModel.js';

const DAY_MS = 86_400_000;

/** FNV-1a hash of a string, used as the seed of each generator. */
export function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** mulberry32: a small seeded generator returning numbers in [0, 1). */
export function rngFor(key) {
  let state = hashSeed(key);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Number of events of a Poisson process with mean `lambda`. */
export function poisson(lambda, rng) {
  if (lambda <= 0) return 0;
  if (lambda > 50) {
    // normal approximation (Box-Muller) for large means
    const z = Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))) * Math.cos(2 * Math.PI * rng());
    return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
  }
  const limit = Math.exp(-lambda);
  let count = 0;
  let product = 1;
  do {
    count++;
    product *= rng();
  } while (product > limit);
  return count - 1;
}

/** Great-circle distance over the Moon's surface, in km (haversine: exact for points that are close together). */
export function surfaceDistanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * MOON_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function yearBounds(year) {
  return [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1)];
}

function yearsInRange() {
  const first = new Date(DATA_START_MS).getUTCFullYear();
  const last = new Date(DATA_END_MS - 1).getUTCFullYear();
  const years = [];
  for (let y = first; y <= last; y++) years.push(y);
  return years;
}

/** Random cell away from the edge, where the slope is defined (the gradient needs a neighbour on each side). */
function interiorCell(rng, terrain) {
  return {
    r: 1 + rng() * (terrain.rows - 3),
    c: 1 + rng() * (terrain.cols - 3),
  };
}

/** Share of the terrain steeper than the landslide threshold, estimated from random cells. */
export function steepShare(terrain, samples = 3000) {
  const rng = rngFor(`steep:${terrain.rows}x${terrain.cols}`);
  let steep = 0;
  for (let i = 0; i < samples; i++) {
    const { r, c } = interiorCell(rng, terrain);
    const { x, z } = gridToScene(terrain, r, c);
    if (slopeDegAt(terrain, x, z) >= RATES.landslideSteepDeg) steep++;
  }
  return steep / samples;
}

/** Terrain area in km². The grid is square in metres, `pixelM` apart. */
export function terrainAreaKm2(terrain) {
  return ((terrain.rows * terrain.pixelM) / 1000) * ((terrain.cols * terrain.pixelM) / 1000);
}

/** Moonquakes of the whole Moon in the data range, with their place on the sphere. Shared by all sites. */
export function moonQuakes() {
  if (!moonQuakes.cache) {
    const events = [];
    for (const year of yearsInRange()) {
      const rng = rngFor(`moon:quake:${year}`);
      const count = poisson(quakeRatePerYearAtLeast(RATES.quakeMinMagnitude), rng);
      const [start, end] = yearBounds(year);
      for (let i = 0; i < count; i++) {
        const atMs = start + rng() * (end - start);
        if (atMs < DATA_START_MS || atMs >= DATA_END_MS) continue;
        events.push({
          id: `quake-${year}-${i}`,
          type: 'quake',
          atMs,
          magnitude: quakeMagnitudeFromU(rng()),
          lat: (Math.asin(1 - 2 * rng()) * 180) / Math.PI, // uniform over the sphere
          lon: rng() * 360 - 180,
        });
      }
    }
    moonQuakes.cache = events.sort((a, b) => a.atMs - b.atMs);
  }
  return moonQuakes.cache;
}

/** Storms on the Moon in the data range, scaled by the solar activity. */
export function radiationStorms(solarActivity = 1) {
  const events = [];
  const rate = sepRatePerYearAtLeast('S1', solarActivity);
  for (const year of yearsInRange()) {
    const rng = rngFor(`moon:sep:${year}:${solarActivity}`);
    const count = poisson(rate, rng);
    const [start, end] = yearBounds(year);
    for (let i = 0; i < count; i++) {
      const atMs = start + rng() * (end - start);
      if (atMs < DATA_START_MS || atMs >= DATA_END_MS) continue;
      const level = sepLevelFromU(rng());
      const endMs = atMs + RATES.sepDurationDays[level] * DAY_MS;
      events.push({ id: `sep-${year}-${i}`, type: 'radiation', atMs, endMs, level });
    }
  }
  return events.sort((a, b) => a.atMs - b.atMs);
}

/** Random cell of the grid, as fractional (row, column). */
function randomCell(rng, terrain) {
  return { r: rng() * (terrain.rows - 1), c: rng() * (terrain.cols - 1) };
}

/**
 * All the hazards that can reach one site in the data range, sorted by time.
 * @param {{siteId: string, terrain: object, latDeg: number, lonDeg: number, solarActivity?: number}} input
 */
export function buildSiteEvents({ siteId, terrain, latDeg, lonDeg, solarActivity = 1, demo = false }) {
  const events = [];
  const areaKm2 = terrainAreaKm2(terrain);
  const meteorFactor = demo ? DEMO_FACTORS.meteor : 1;
  const landslideOptions = demo
    ? { radiusKm: DEMO_FACTORS.landslideRadiusKm, factor: DEMO_FACTORS.landslide }
    : {};

  // Impacts on the site: a Poisson number per year, each one with its own diameter and cell.
  for (const year of yearsInRange()) {
    const rng = rngFor(`${siteId}:meteor:${year}`);
    const count = poisson(meteorRatePerYear(RATES.meteorMinDiameterM, areaKm2) * meteorFactor, rng);
    const [start, end] = yearBounds(year);
    for (let i = 0; i < count; i++) {
      const atMs = start + rng() * (end - start);
      if (atMs < DATA_START_MS || atMs >= DATA_END_MS) continue;
      const diameterM = meteorDiameterFromU(1 - rng());
      const { r, c } = randomCell(rng, terrain);
      events.push({ id: `meteor-${year}-${i}`, type: 'meteor', atMs, diameterM, r, c });
    }
  }

  // Moonquakes, seen from this site (distance and shaking), and slope failures they can trigger here.
  const steepDeg = RATES.landslideSteepDeg;
  for (const quake of moonQuakes()) {
    const distanceKm = surfaceDistanceKm(latDeg, lonDeg, quake.lat, quake.lon);
    events.push({ ...quake, distanceKm });

    const chance = landslideChance(quake.magnitude, distanceKm, landslideOptions);
    if (chance === 0) continue;
    const rng = rngFor(`${siteId}:landslide:${quake.id}`);
    if (rng() >= chance) continue;
    // The slide happens on steep ground: look for a cell that is steep enough, or there is no slide here.
    for (let tries = 0; tries < 400; tries++) {
      const { r, c } = interiorCell(rng, terrain);
      const { x, z } = gridToScene(terrain, r, c);
      if (slopeDegAt(terrain, x, z) >= steepDeg) {
        events.push({
          id: `landslide-${quake.id}`,
          type: 'landslide',
          atMs: quake.atMs,
          magnitude: quake.magnitude,
          distanceKm,
          r,
          c,
        });
        break;
      }
    }
  }

  // Storms are for the whole Moon, so every site has the same ones.
  events.push(...radiationStorms(solarActivity));

  return events.sort((a, b) => a.atMs - b.atMs);
}

/**
 * Probability of at least one of each hazard on one site in the data range, from the rates (not from the sample).
 * @returns {Array<{type: string, level?: string, ratePerYear: number, expected: number, probability: number}>}
 */
export function hazardSummary({ terrain, solarActivity = 1, demo = false }) {
  const areaKm2 = terrainAreaKm2(terrain);
  const steep = steepShare(terrain);
  const landslideOptions = demo
    ? { radiusKm: DEMO_FACTORS.landslideRadiusKm, factor: DEMO_FACTORS.landslide }
    : {};
  const rows = [
    {
      type: 'meteor',
      ratePerYear: meteorRatePerYear(RATES.meteorMinDiameterM, areaKm2) * (demo ? DEMO_FACTORS.meteor : 1),
    },
    { type: 'quake', ratePerYear: quakeRatePerYearAtLeast(3.5) },
    { type: 'landslide', ratePerYear: landslideRatePerYear(steep, landslideOptions) },
    ...SEP_LEVELS.map((level) => ({ type: 'radiation', level, ratePerYear: sepRatePerYearAtLeast(level, solarActivity) })),
  ];
  return rows.map((row) => ({
    ...row,
    expected: row.ratePerYear * DATA_YEARS,
    probability: probabilityAtLeastOne(row.ratePerYear, DATA_YEARS),
  }));
}
