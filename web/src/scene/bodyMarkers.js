import * as THREE from 'three';
import { t } from '../i18n.js';

/** Gap (px) between a marker and the edge of the free area of the screen. */
const EDGE_PAD_PX = 26;

/**
 * Where to draw the marker of a body the camera is not looking at. `view` is the body's position in camera
 * space (x right, y up, the camera looks down -z); `area` is the free rectangle of the screen, in pixels.
 * Returns null when the body is inside that rectangle (nothing to point at), otherwise the point of the
 * rectangle's edge that lies in the body's direction and the angle (degrees, 0 = right, clockwise) to point at.
 * A body behind the camera still gets a marker, on the same side as its direction.
 * @param {{x: number, y: number, z: number}} view
 * @param {{left: number, top: number, right: number, bottom: number}} area
 * @param {number} fovScale screen pixels per unit of x/y at depth 1 (half the height over tan(fov / 2))
 * @param {{x: number, y: number}} centre screen centre in pixels
 */
export function edgeMarker(view, area, fovScale, centre) {
  const inFront = view.z < 0;
  let dx = view.x;
  let dy = 0 - view.y; // screen y grows downwards (0 - y, so a zero stays +0 and atan2 never answers -180)
  if (inFront) {
    const px = centre.x + (view.x / -view.z) * fovScale;
    const py = centre.y - (view.y / -view.z) * fovScale;
    if (px >= area.left && px <= area.right && py >= area.top && py <= area.bottom) return null;
  }
  if (Math.hypot(dx, dy) < 1e-6) dy = 1; // straight behind: point down
  const length = Math.hypot(dx, dy);
  dx /= length;
  dy /= length;
  const halfW = (area.right - area.left) / 2;
  const halfH = (area.bottom - area.top) / 2;
  const cx = (area.left + area.right) / 2;
  const cy = (area.top + area.bottom) / 2;
  const reach = Math.min(Math.abs(dx) > 1e-9 ? halfW / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-9 ? halfH / Math.abs(dy) : Infinity);
  return { x: cx + dx * reach, y: cy + dy * reach, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/**
 * Slide a marker along the edge it sits on to the nearest place where it covers none of the `rects` (HUD panels
 * such as the minimap), keeping it inside `area`. `halfW` and `halfH` are half the marker's size. If there is no
 * such place, it stays where it was.
 * @param {{x: number, y: number}} point centre of the marker
 * @param {Array<{left: number, top: number, right: number, bottom: number}>} rects
 */
export function avoidRects(point, halfW, halfH, rects, area, gap = 8) {
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const inArea = (x, y) => ({ x: clamp(x, area.left, area.right), y: clamp(y, area.top, area.bottom) });
  const clear = ({ x, y }) => rects.every((r) => x + halfW < r.left || x - halfW > r.right || y + halfH < r.top || y - halfH > r.bottom);
  const start = inArea(point.x, point.y);
  if (clear(start)) return start;
  const alongTop = point.y <= area.top + 1 || point.y >= area.bottom - 1; // on a horizontal edge: slide sideways
  // the places worth trying are just before and just after each panel
  const spots = rects
    .flatMap((r) => (alongTop ? [r.left - halfW - gap, r.right + halfW + gap] : [r.top - halfH - gap, r.bottom + halfH + gap]))
    .map((v) => (alongTop ? inArea(v, start.y) : inArea(start.x, v)))
    .filter(clear);
  const moved = (spot) => Math.abs(spot.x - start.x) + Math.abs(spot.y - start.y);
  return spots.reduce((best, spot) => (best === null || moved(spot) < moved(best) ? spot : best), null) ?? start;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Markers at the edge of the 3D view that point to the Sun and to the Earth while they are above the horizon
 * but out of the picture, so the visitor knows which way to turn. They stay clear of the bars.
 * @param {HTMLElement} hud
 * @param {{obstacles?: () => Array<HTMLElement|null>}} [options] `obstacles` lists the HUD panels a marker must not cover
 */
export function createBodyMarkers(hud, { obstacles = () => [] } = {}) {
  const layer = el('div', 'scene-bodies');
  layer.setAttribute('aria-hidden', 'true'); // the readout panel already says where they are
  hud.append(layer);
  const bodies = ['sun', 'earth'].map((id) => {
    const root = el('div', `scene-body scene-body-${id}`);
    root.hidden = true;
    const arrow = el('span', 'scene-body-arrow');
    const dot = el('span', 'scene-body-dot');
    const name = el('span', 'scene-body-name');
    root.append(dot, name, arrow);
    layer.append(root);
    return { id, root, arrow, name, visible: false };
  });
  const view = new THREE.Vector3();
  let insets = { top: 0, bottom: 0 };
  let insetsFor = '';

  function readInsets(width, height) {
    const key = `${width}x${height}`;
    if (key === insetsFor) return;
    insetsFor = key;
    const style = getComputedStyle(document.documentElement);
    const px = (name) => Number.parseFloat(style.getPropertyValue(name)) || 0;
    insets = { top: px('--topbar-h'), bottom: px('--playbar-h') };
  }

  /** Say whether each body is above the horizon (only those get a marker) and refresh the labels. */
  function setVisible({ sun, earth }) {
    bodies[0].visible = sun;
    bodies[1].visible = earth;
    for (const body of bodies) body.name.textContent = t(`sky.${body.id}`);
  }

  /** Place the markers for the current camera; `positions` holds the world position of the 'sun' and 'earth'. */
  function update(camera, width, height, positions) {
    readInsets(width, height);
    const fovScale = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
    // the screen is the whole canvas; only the markers keep inside the free `area`
    const centre = { x: width / 2, y: height / 2 };
    let rects = null; // measured only if a marker needs placing, and not more than once per frame
    for (const body of bodies) {
      // the area for the marker's centre: its whole box stays on screen and clear of the bars
      const halfW = (body.root.offsetWidth || 64) / 2;
      const halfH = (body.root.offsetHeight || 22) / 2;
      const area = {
        left: halfW + EDGE_PAD_PX / 3,
        right: width - halfW - EDGE_PAD_PX / 3,
        top: insets.top + halfH + EDGE_PAD_PX / 2,
        bottom: height - insets.bottom - halfH - EDGE_PAD_PX / 2,
      };
      const marker = body.visible ? edgeMarker(view.copy(positions[body.id]).applyMatrix4(camera.matrixWorldInverse), area, fovScale, centre) : null;
      body.root.hidden = marker === null;
      if (marker === null) continue;
      if (rects === null) {
        const origin = hud.getBoundingClientRect();
        rects = obstacles()
          .filter(Boolean)
          .map((node) => node.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ left: r.left - origin.left, right: r.right - origin.left, top: r.top - origin.top, bottom: r.bottom - origin.top }));
      }
      const spot = avoidRects(marker, halfW, halfH, rects, area);
      marker.x = spot.x;
      marker.y = spot.y;
      rects.push({ left: spot.x - halfW, right: spot.x + halfW, top: spot.y - halfH, bottom: spot.y + halfH }); // the next marker keeps clear of this one
      body.root.style.transform = `translate(${marker.x.toFixed(1)}px, ${marker.y.toFixed(1)}px) translate(-50%, -50%)`;
      body.arrow.style.transform = `rotate(${marker.angleDeg.toFixed(1)}deg)`;
    }
  }

  return { setVisible, update, el: layer };
}
