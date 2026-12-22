const ROUNDS = 80;

/**
 * Moves markers that would cover each other apart, as little as needed, so that each number can be read and tapped.
 * The same points always give the same places.
 * @param {Array<{x: number, y: number}>} points where each marker belongs, in pixels
 * @param {number} distance how far apart the centres must be
 * @returns {Array<{x: number, y: number}>} where to draw them
 */
export function spreadMarkers(points, distance) {
  const placed = points.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false;
    for (let i = 1; i < placed.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = placed[j];
        const b = placed[i];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let gap = Math.hypot(dx, dy);
        if (gap >= distance - 0.5) continue;
        if (gap < 0.01) {
          // on the same point: each pair leaves in a direction of its own
          dx = Math.cos(i * 2.4);
          dy = Math.sin(i * 2.4);
          gap = 1;
        }
        const push = (distance - Math.hypot(b.x - a.x, b.y - a.y)) / 2 / gap;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return placed;
}

/** The marker nearest to a tap and no farther than `reach`, or -1. A `null` marker is not on screen. */
export function nearestMarker(markers, x, y, reach) {
  let best = -1;
  let bestGap = reach;
  markers.forEach((marker, i) => {
    const gap = marker ? Math.hypot(marker.x - x, marker.y - y) : Infinity;
    if (gap <= bestGap) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}
