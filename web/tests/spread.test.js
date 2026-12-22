// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { nearestMarker, spreadMarkers } from '../inicio/spread.js';

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** The nine sites as a 375 px phone shows them: two pairs almost on top of each other. */
const PHONE = [[183, 505], [183, 511], [231, 620], [268, 527], [274, 565], [191, 663], [213, 497], [160, 531], [241, 615]].map(([x, y]) => ({ x, y }));

describe('the numbers of the sites on the Moon', () => {
  test('none covers another, and each stays near its site', () => {
    const placed = spreadMarkers(PHONE, 44);
    for (let i = 0; i < placed.length; i++) {
      for (let j = 0; j < i; j++) expect(gap(placed[i], placed[j]), `${i + 1} and ${j + 1}`).toBeGreaterThan(42);
      expect(gap(placed[i], PHONE[i])).toBeLessThan(60);
    }
  });

  test('sites that are already apart do not move', () => {
    const apart = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(spreadMarkers(apart, 44)).toEqual(apart);
  });

  test('two sites on the very same point come apart, always the same way', () => {
    const same = [{ x: 50, y: 50 }, { x: 50, y: 50 }];
    const placed = spreadMarkers(same, 44);
    expect(gap(...placed)).toBeGreaterThan(42);
    expect(spreadMarkers(same, 44)).toEqual(placed);
  });

  test('does not change the points it is given', () => {
    const before = structuredClone(PHONE);
    spreadMarkers(PHONE, 44);
    expect(PHONE).toEqual(before);
  });

  test('a tap chooses the nearest number within reach, and none far from all', () => {
    const markers = [{ x: 10, y: 10 }, null, { x: 50, y: 10 }]; // null: behind the Moon
    expect(nearestMarker(markers, 34, 12, 22)).toBe(2);
    expect(nearestMarker(markers, 12, 9, 22)).toBe(0);
    expect(nearestMarker(markers, 200, 200, 22)).toBe(-1);
  });
});
