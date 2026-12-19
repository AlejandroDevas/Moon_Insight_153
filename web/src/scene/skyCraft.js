import * as THREE from 'three';
import { disposeObject, loadStaticModel } from './lander.js';
import { t } from '../i18n.js';

const RAD = Math.PI / 180;
const MOON_RADIUS_KM = 1737.4;
const MOON_MU = 4902.8; // km^3/s^2
const DAY_S = 86_400;
const SIDEREAL_MONTH_S = 27.321661 * DAY_S;
const EPOCH_MS = Date.UTC(2026, 0, 1);
/** Distance (m) the craft are drawn at: just inside the Sun and Earth discs (50 km). */
const SKY_DISTANCE_M = 40_000;

/**
 * Both orbits are ILLUSTRATIVE: simple Keplerian shapes with the published sizes, not real ephemerides
 * (no NASA orbit data is loaded). Positions are in the Moon-fixed frame: x towards the sub-Earth point
 * (0 deg longitude), y east, z north, in km from the Moon's centre.
 */

/** LRO: a circular polar orbit 100 km up; the orbit plane stays fixed in space, so it turns once a month under the Moon. */
export function lroPosition(timeMs) {
  const s = (timeMs - EPOCH_MS) / 1000;
  const a = MOON_RADIUS_KM + 100;
  const u = 0.4 + Math.sqrt(MOON_MU / a ** 3) * s;
  const node = 1.1 - (2 * Math.PI * s) / SIDEREAL_MONTH_S;
  return [a * Math.cos(u) * Math.cos(node), a * Math.cos(u) * Math.sin(node), a * Math.sin(u)];
}

const GATEWAY_PERILUNE_KM = MOON_RADIUS_KM + 3_000;
const GATEWAY_APOLUNE_KM = MOON_RADIUS_KM + 70_000;
const GATEWAY_PERIOD_S = 6.562 * DAY_S;
const GATEWAY_TILT = 20 * RAD;

/**
 * Gateway: a 3,000 x 70,000 km altitude ellipse with perilune over the north pole and apolune over the
 * south pole, the apolune tilted 20 degrees towards the far side (where the real halo orbit lies). The real
 * near-rectilinear halo orbit is not Keplerian, so the shape is only schematic. Period 6.56 days.
 */
export function gatewayPosition(timeMs) {
  const a = (GATEWAY_PERILUNE_KM + GATEWAY_APOLUNE_KM) / 2;
  const e = (GATEWAY_APOLUNE_KM - GATEWAY_PERILUNE_KM) / (GATEWAY_APOLUNE_KM + GATEWAY_PERILUNE_KM);
  const m = 2 * Math.PI * ((timeMs - EPOCH_MS) / 1000 / GATEWAY_PERIOD_S) + 0.5;
  let eccentric = m;
  for (let i = 0; i < 8; i++) eccentric -= (eccentric - e * Math.sin(eccentric) - m) / (1 - e * Math.cos(eccentric));
  const nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(eccentric / 2), Math.sqrt(1 - e) * Math.cos(eccentric / 2));
  const r = (a * (1 - e * e)) / (1 + e * Math.cos(nu));
  const px = Math.sin(GATEWAY_TILT);
  const pz = Math.cos(GATEWAY_TILT);
  return [r * Math.cos(nu) * px, r * Math.sin(nu), r * Math.cos(nu) * pz];
}

/**
 * Where a point of the Moon-fixed frame is seen from a site, in scene axes (x east, y up, z south).
 * @returns {{x: number, y: number, z: number, elDeg: number, distanceKm: number}}
 */
export function skyDirection(latDeg, lonDeg, positionKm) {
  const lat = latDeg * RAD;
  const lon = lonDeg * RAD;
  const up = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
  const east = [-Math.sin(lon), Math.cos(lon), 0];
  const north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
  const d = positionKm.map((value, i) => value - MOON_RADIUS_KM * up[i]);
  const dot = (v) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  const distanceKm = Math.hypot(...d);
  const e = dot(east) / distanceKm;
  const n = dot(north) / distanceKm;
  const u = dot(up) / distanceKm;
  return { x: e, y: u, z: -n, elDeg: Math.asin(Math.max(-1, Math.min(1, u))) / RAD, distanceKm };
}

/**
 * LRO circles the Moon every 118 minutes, so at the app's slowest playback speeds it would flash across the
 * sky in a fraction of a second. Its clock therefore runs this many times slower than the scenario's, which
 * makes a pass last a few seconds; the label says so. Gateway's 6.6-day orbit needs no slowing down.
 */
export const LRO_SLOWDOWN = 300;

/** The time at which a craft is drawn, given the scenario time and how much slower than it the craft moves. */
export function craftTime(timeMs, slowdown) {
  return EPOCH_MS + (timeMs - EPOCH_MS) / slowdown;
}

const CRAFT = [
  { key: 'lro', position: lroPosition, slowdown: LRO_SLOWDOWN, angularDeg: 2.5, name: 'nasa-lro' },
  { key: 'gateway', position: gatewayPosition, slowdown: 1, angularDeg: 3.5, name: 'nasa-gateway' },
];

/** A little self-illumination so a craft stays readable against the black sky when its sunlit side faces away. */
function glow(material) {
  for (const m of Array.isArray(material) ? material : [material]) {
    if (!m?.emissive) continue;
    if (m.map) {
      m.emissiveMap = m.map;
      m.emissive.set(0xffffff);
    } else {
      m.emissive.copy(m.color).multiplyScalar(0.5);
    }
    m.emissiveIntensity = 0.45;
    m.needsUpdate = true;
  }
}

function labelTexture(title, note) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#f2f4fa';
  ctx.font = '600 44px system-ui, sans-serif';
  ctx.fillText(title, 384, 56);
  ctx.fillStyle = '#c9d2e6';
  ctx.font = '28px system-ui, sans-serif';
  ctx.fillText(note, 384, 100);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * LRO and Gateway in the sky of the site: NASA's models at a fixed, greatly enlarged angular size (the real
 * craft are far too small to see from the ground), moving along illustrative orbits with the scenario's time,
 * and labelled as such. A craft only shows while it is above the horizon.
 * @param {{
 *   world: {scene: object},
 *   site: {info: {lat_deg: number, lon_deg: number}},
 *   isCurrent: () => boolean,
 *   onChange: () => void,
 *   getTime: () => number,
 *   urls: {lro: string, gateway: string},
 * }} options
 * @returns {{update: (timeMs: number) => void, refreshTexts: () => void, dispose: () => void}}
 */
export function addSkyCraft({ world, site, isCurrent, onChange, getTime, urls }) {
  const { lat_deg: lat, lon_deg: lon } = site.info;
  const items = [];
  let disposed = false;

  for (const craft of CRAFT) {
    const sizeM = 2 * SKY_DISTANCE_M * Math.tan((craft.angularDeg * RAD) / 2);
    const item = { craft, sizeM, group: new THREE.Group(), model: null, label: null };
    item.group.visible = false;
    item.group.name = craft.name;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    sprite.scale.set(sizeM * 6, sizeM, 1);
    sprite.position.y = -sizeM * 0.95;
    item.group.add(sprite);
    item.label = sprite;
    world.scene.add(item.group);
    items.push(item);

    loadStaticModel(urls[craft.key], { length: sizeM, name: craft.name }).then((model) => {
      if (!model) return;
      if (disposed || !isCurrent()) {
        disposeObject(model);
        return;
      }
      model.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = false;
          object.receiveShadow = false;
          glow(object.material);
        }
      });
      const centre = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
      model.children[0].position.sub(centre);
      item.group.add(model);
      item.model = model;
      update(getTime());
      onChange();
    });
  }

  function update(timeMs) {
    for (const item of items) {
      const dir = skyDirection(lat, lon, item.craft.position(craftTime(timeMs, item.craft.slowdown)));
      const visible = dir.elDeg > 0.5;
      item.group.visible = visible;
      if (!visible) continue;
      item.group.position.set(dir.x, dir.y, dir.z).multiplyScalar(SKY_DISTANCE_M);
      // nadir-pointing: the model's +Z axis faces the ground (its real axes are not known)
      item.model?.lookAt(item.group.position.x, item.group.position.y - 1000, item.group.position.z);
    }
  }

  function refreshTexts() {
    for (const item of items) {
      item.label.material.map?.dispose();
      item.label.material.map = labelTexture(t(`scene.craft.${item.craft.key}`), t(item.craft.slowdown > 1 ? 'scene.craft.noteSlow' : 'scene.craft.note', { x: item.craft.slowdown }));
      item.label.material.needsUpdate = true;
    }
  }
  refreshTexts();

  function dispose() {
    disposed = true;
    for (const item of items) {
      item.group.removeFromParent();
      item.label.material.map?.dispose();
      item.label.material.dispose();
      if (item.model) disposeObject(item.model);
    }
  }

  return { update, refreshTexts, dispose };
}
