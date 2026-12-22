// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { createPinch } from '../inicio/pinch.js';

// the camera distance is measured from the centre of a Moon of radius 10
const make = () => createPinch({ surface: 10, min: 11, max: 40 });

describe('pinch to zoom on the start screen', () => {
  test('one finger does not zoom', () => {
    const pinch = make();
    pinch.down(1, 0, 0, 20);
    expect(pinch.active()).toBe(false);
    expect(pinch.move(1, 50, 0)).toBeNull();
  });

  test('spreading two fingers to twice the gap halves the height over the surface', () => {
    const pinch = make();
    pinch.down(1, 0, 0, 20);
    pinch.down(2, 100, 0, 20);
    expect(pinch.active()).toBe(true);
    expect(pinch.move(2, 200, 0)).toBeCloseTo(15);
  });

  test('stays inside the limits', () => {
    const pinch = make();
    pinch.down(1, 0, 0, 20);
    pinch.down(2, 100, 0, 20);
    expect(pinch.move(2, 100_000, 0)).toBe(11);
    expect(pinch.move(2, 1, 0)).toBe(40);
  });

  test('lifting a finger ends the pinch', () => {
    const pinch = make();
    pinch.down(1, 0, 0, 20);
    pinch.down(2, 100, 0, 20);
    pinch.up(2);
    expect(pinch.active()).toBe(false);
    expect(pinch.move(1, 50, 0)).toBeNull();
  });
});
