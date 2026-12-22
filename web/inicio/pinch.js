/**
 * Two-finger zoom for the start screen. Fed with the pointers that touch the canvas, it answers with the new distance
 * of the camera while there are exactly two of them: spreading the fingers to twice the gap halves the height over
 * the surface of the Moon.
 * @param {{surface: number, min: number, max: number}} limits distances from the centre of the Moon
 */
export function createPinch({ surface, min, max }) {
  const points = new Map(); // pointer id -> where it is
  let startGap = 0;
  let startHeight = 0;

  const active = () => points.size === 2;
  function gap() {
    const [a, b] = [...points.values()];
    return Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);
  }

  return {
    active,
    down(id, x, y, distance) {
      points.set(id, { x, y });
      if (!active()) return;
      startGap = gap();
      startHeight = distance - surface;
    },
    /** @returns {number|null} the camera distance to go to, or null when this is not a pinch */
    move(id, x, y) {
      if (!points.has(id)) return null;
      points.set(id, { x, y });
      if (!active()) return null;
      return Math.min(Math.max(surface + (startHeight * startGap) / gap(), min), max);
    },
    up(id) {
      points.delete(id);
    },
  };
}
