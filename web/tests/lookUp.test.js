import { describe, expect, it } from 'vitest';
import { lookUpLift } from '../src/scene/lookUp.js';

describe('lookUpLift', () => {
  it('does nothing while the camera is above the ground clearance', () => {
    expect(lookUpLift(12, 10, 2)).toBe(0);
    expect(lookUpLift(12, 10, 2)).toBe(0);
  });

  it('raises the orbit by exactly what the camera is short of the clearance', () => {
    expect(lookUpLift(9, 10, 2)).toBe(3);
    expect(lookUpLift(-4, 10, 2)).toBe(16);
  });

  it('keeps the view angle: lifting camera and target together preserves their offset', () => {
    const target = { y: 11.5 };
    const camera = { y: 11.5 - 8 * Math.sin(Math.PI / 3) }; // orbit 60 degrees below the horizontal, 8 m away
    const lift = lookUpLift(camera.y, 10, 2);
    expect(camera.y + lift).toBeGreaterThanOrEqual(12 - 1e-9);
    expect(target.y + lift - (camera.y + lift)).toBeCloseTo(8 * Math.sin(Math.PI / 3), 9);
  });
});
