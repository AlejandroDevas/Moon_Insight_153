import { describe, expect, it } from 'vitest';
import { LRO_SLOWDOWN, craftTime, gatewayPosition, lroPosition, skyDirection } from '../src/scene/skyCraft.js';

const EPOCH = Date.UTC(2026, 0, 1);
const norm = (v) => Math.hypot(...v);

describe('illustrative orbits of LRO and Gateway', () => {
  it('keeps LRO 100 km above the surface and Gateway between 3,000 and 70,000 km', () => {
    for (let h = 0; h < 200; h += 7) {
      const t = EPOCH + h * 3_600_000;
      expect(norm(lroPosition(t))).toBeCloseTo(1837.4, 3);
      const r = norm(gatewayPosition(t)) - 1737.4;
      expect(r).toBeGreaterThan(2_990);
      expect(r).toBeLessThan(70_010);
    }
  });

  it('turns skyDirection into a unit vector with matching elevation', () => {
    const d = skyDirection(-85, 30, lroPosition(EPOCH));
    expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1, 9);
    expect(Math.asin(d.y) * (180 / Math.PI)).toBeCloseTo(d.elDeg, 9);
  });

  it('sees a point straight above the site at 90 degrees elevation', () => {
    const lat = (-80 * Math.PI) / 180;
    const lon = (40 * Math.PI) / 180;
    const above = [3000 * Math.cos(lat) * Math.cos(lon), 3000 * Math.cos(lat) * Math.sin(lon), 3000 * Math.sin(lat)];
    expect(skyDirection(-80, 40, above).elDeg).toBeCloseTo(90, 6);
  });

  it('puts due-north and due-east objects on the -z and +x scene axes', () => {
    // site on the equator at lon 0: north is +z (Moon frame), east is +y
    expect(skyDirection(0, 0, [1737.4, 0, 300]).z).toBeLessThan(0);
    expect(skyDirection(0, 0, [1737.4, 300, 0]).x).toBeGreaterThan(0);
  });

  it('shows LRO over a south-polar site on most orbits, and Gateway high in the sky for most of its period', () => {
    let lroPasses = 0;
    let wasUp = false;
    for (let s = 0; s < 6 * 3600; s += 20) {
      const up = skyDirection(-85, 20, lroPosition(EPOCH + s * 1000)).elDeg > 0;
      if (up && !wasUp) lroPasses++;
      wasUp = up;
    }
    expect(lroPasses).toBeGreaterThanOrEqual(2);

    let high = 0;
    let samples = 0;
    for (let h = 0; h < 6.562 * 24; h += 1) {
      samples++;
      if (skyDirection(-85, 20, gatewayPosition(EPOCH + h * 3_600_000)).elDeg > 30) high++;
    }
    expect(high / samples).toBeGreaterThan(0.5);
  });

  it('makes an LRO pass over a south-polar site last several seconds at 6 h/s, not a fraction of a second', () => {
    const sixHoursPerSecond = 6 * 3_600_000;
    const passes = [];
    let start = null;
    for (let ms = 0; ms < 300_000; ms += 20) {
      const scenario = EPOCH + (ms / 1000) * sixHoursPerSecond;
      const up = skyDirection(-85, 20, lroPosition(craftTime(scenario, LRO_SLOWDOWN))).elDeg > 0;
      if (up && start === null) start = ms;
      if (!up && start !== null) {
        passes.push((ms - start) / 1000);
        start = null;
      }
    }
    expect(passes.length).toBeGreaterThanOrEqual(3);
    const full = passes.slice(1, -1); // ignore the passes cut by the ends of the window
    expect(Math.min(...full)).toBeGreaterThan(6);
  });

  it('keeps Gateway on the scenario clock', () => {
    expect(craftTime(EPOCH + 5_000_000, 1)).toBe(EPOCH + 5_000_000);
  });
});
