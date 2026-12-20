/**
 * Rates of the environmental hazards of the south pole, with the source of each number.
 *
 * [fuente] = taken from a published study or agency; [supuesto] = a modelling choice, flagged as such.
 * docs/riesgos-modelo.md has the references, the limits and how to recalibrate.
 *
 * Everything here is a probability model of what could happen, not a forecast of what will.
 */

export const MOON_RADIUS_KM = 1737.4; // [fuente] mean radius
export const MOON_AREA_KM2 = 4 * Math.PI * MOON_RADIUS_KM ** 2;
export const YEAR_MS = 365.25 * 86_400_000;
/** The time range of the app's data (2026-01-01 to 2030-12-31, see ephemeris.bin). */
export const DATA_START_MS = Date.UTC(2026, 0, 1);
export const DATA_END_MS = Date.UTC(2031, 0, 1);

export const RATES = Object.freeze({
  // Impacts: Speyerer et al. (2016), Nature 539, 413-416, from LRO before/after images: about 180 new craters
  // of 10 m or more per year over the whole Moon.
  meteorPerYearAtLeast10m: 180, // [fuente]
  meteorSizeSlope: 2, // [supuesto] cumulative N(>=D) proportional to D^-2 (the usual slope for small craters)
  meteorMinDiameterM: 3, // [fuente] lower end of the LROC catalogue (3-43 m)
  meteorMaxDiameterM: 200, // [supuesto] upper cut of the model

  // Shallow moonquakes: 28 in the Apollo record (Nakamura 1979) plus 46 more (Onodera 2024), 8 years of data.
  shallowQuakesPerYear: 74 / 8, // [fuente] catalogue, rate estimated over the same 8 years
  quakeB: 0.97, // [fuente] Gutenberg-Richter b-value of the shallow catalogue (arXiv:1811.06536)
  quakeMinMagnitude: 2.9, // [fuente] the catalogue is complete above this value (same study)
  quakeMaxMagnitude: 5.5, // [supuesto] the largest body-wave magnitude in the catalogue is about 5.5

  // Solar energetic particle events, NOAA S-scale (radiation storms). Average numbers per 11-year cycle,
  // counting events of at least that level. S5 is given as "fewer than 1": 0.5 is an assumption.
  sepPerCycleAtLeast: { S1: 40, S2: 20, S3: 10, S4: 3, S5: 0.5 }, // [fuente] BoM / NOAA SWPC occurrence tables
  solarCycleYears: 11, // [fuente]
  sepDurationDays: { S1: 1, S2: 1.5, S3: 2, S4: 3, S5: 4 }, // [supuesto] duration of the storm above 10 pfu

  // Slope failures: there is no catalogue of them on the Moon, so they are modelled as triggered by moonquakes.
  landslideRadiusKm: 50, // [supuesto] distance from the quake to the site within which it can trigger a slide
  landslideSteepDeg: 25, // [supuesto] slope above which dry regolith can fail
  landslideP0: 0.02, // [supuesto] chance that a magnitude 4 quake triggers a slide in range
  landslideMagnitudeSlope: 1, // [supuesto] the chance grows x10 for each magnitude unit
});

/**
 * Demonstration mode only: multiplies the rates so that rare events show up on the timeline. The results are
 * NOT realistic; the card says so. The landslide factor goes with a 1 000 km trigger radius, because within
 * 50 km there is almost never a quake.
 */
export const DEMO_FACTORS = Object.freeze({ meteor: 1000, landslide: 1e5, landslideRadiusKm: 1000 });

export const SEP_LEVELS = /** @type {const} */ (['S1', 'S2', 'S3', 'S4', 'S5']);

/** Probability of at least one event in `years`, for a Poisson process with `ratePerYear`. */
export function probabilityAtLeastOne(ratePerYear, years) {
  return 1 - Math.exp(-ratePerYear * years);
}

export const DATA_YEARS = (DATA_END_MS - DATA_START_MS) / YEAR_MS;

// ---------- Impacts ----------

/** Impacts per year on `areaKm2` of the Moon with diameter >= `minDiameterM`. */
export function meteorRatePerYear(minDiameterM, areaKm2 = MOON_AREA_KM2) {
  const { meteorPerYearAtLeast10m, meteorSizeSlope } = RATES;
  const global = meteorPerYearAtLeast10m * (minDiameterM / 10) ** -meteorSizeSlope;
  return global * (areaKm2 / MOON_AREA_KM2);
}

/** Diameter of an impact from a uniform number u in (0, 1]; P(D >= d) = (d / min)^-slope. */
export function meteorDiameterFromU(u) {
  const { meteorMinDiameterM, meteorMaxDiameterM, meteorSizeSlope } = RATES;
  return Math.min(meteorMaxDiameterM, meteorMinDiameterM * u ** (-1 / meteorSizeSlope));
}

// ---------- Moonquakes ----------

/** Share of shallow moonquakes with magnitude >= m (Gutenberg-Richter, cut between the two limits). */
export function quakeShareAtLeast(m) {
  const { quakeB: b, quakeMinMagnitude: lo, quakeMaxMagnitude: hi } = RATES;
  if (m <= lo) return 1;
  if (m >= hi) return 0;
  const cut = 10 ** (-b * (hi - lo));
  return (10 ** (-b * (m - lo)) - cut) / (1 - cut);
}

/** Magnitude from a uniform u in (0, 1), with the same cut-off distribution. */
export function quakeMagnitudeFromU(u) {
  const { quakeB: b, quakeMinMagnitude: lo, quakeMaxMagnitude: hi } = RATES;
  const cut = 10 ** (-b * (hi - lo));
  return lo - Math.log10(cut + u * (1 - cut)) / b;
}

/** Shallow moonquakes per year over the whole Moon with magnitude >= m. */
export function quakeRatePerYearAtLeast(m) {
  return RATES.shallowQuakesPerYear * quakeShareAtLeast(m);
}

/** Chance that a quake of magnitude m at `distanceKm` triggers a slope failure on steep ground. */
export function landslideChance(magnitude, distanceKm, { radiusKm = RATES.landslideRadiusKm, factor = 1 } = {}) {
  if (distanceKm > radiusKm) return 0;
  const p = RATES.landslideP0 * 10 ** (RATES.landslideMagnitudeSlope * (magnitude - 4)) * factor;
  return Math.min(1, p);
}

/**
 * Slope failures per year on a site, from the quake rate and the share of the Moon's surface within the trigger
 * radius. `steepShare` is the fraction of the site's ground steeper than RATES.landslideSteepDeg.
 */
export function landslideRatePerYear(steepShare, options = {}) {
  const radiusKm = options.radiusKm ?? RATES.landslideRadiusKm;
  // Fraction of a sphere inside a cap of angular radius r: (1 - cos r) / 2
  const capShare = (1 - Math.cos(radiusKm / MOON_RADIUS_KM)) / 2;
  // Integrate the chance over the magnitude distribution, in 200 steps (the chance is taken at distance 0).
  const { quakeMinMagnitude: lo, quakeMaxMagnitude: hi } = RATES;
  const steps = 200;
  let chance = 0;
  for (let i = 0; i < steps; i++) {
    const m0 = lo + ((hi - lo) * i) / steps;
    const m1 = lo + ((hi - lo) * (i + 1)) / steps;
    const share = quakeShareAtLeast(m0) - quakeShareAtLeast(m1);
    chance += share * landslideChance((m0 + m1) / 2, 0, options);
  }
  return quakeRatePerYearAtLeast(RATES.quakeMinMagnitude) * capShare * steepShare * chance;
}

// ---------- Solar radiation storms ----------

/** Storms per year of at least `level` on the Moon, scaled by the solar activity (1 = cycle average). */
export function sepRatePerYearAtLeast(level, solarActivity = 1) {
  return (RATES.sepPerCycleAtLeast[level] / RATES.solarCycleYears) * solarActivity;
}

/**
 * Level of a storm from a uniform u in (0, 1]. P(level >= Sk | storm) = count(Sk) / count(S1), so a storm
 * is at least Sk when u is below that ratio.
 */
export function sepLevelFromU(u) {
  const base = RATES.sepPerCycleAtLeast.S1;
  let level = 'S1';
  for (const name of SEP_LEVELS) {
    if (u < RATES.sepPerCycleAtLeast[name] / base) level = name;
  }
  return level;
}
