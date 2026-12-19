import * as THREE from 'three';
import { buildLander, disposeObject, footingAt, loadApolloModule, loadStaticModel } from './lander.js';
import { heightAt } from './terrainData.js';
import { buildRocks, placeRocks } from './rocks.js';

/**
 * Boulders over the terrain (denser around the landing zone and the robot's start) and the lander on
 * the site point. The simple lander is replaced by NASA's Apollo Lunar Module once that has loaded,
 * if the world is still the one on screen.
 * @param {{
 *   world: {scene: object},
 *   site: {terrain: object},
 *   plan: {x: number, z: number},
 *   rockCache: Map<string, object>,
 *   siteId: string,
 *   isCurrent: () => boolean,
 *   onChange: () => void,
 *   modelUrl: string,
 *   sevUrl?: string,
 * }} options `rockCache` keeps the boulder positions per site (meshes are rebuilt for each world);
 *   `isCurrent` says whether `world` is still on screen; `onChange` asks for a new frame and shadow map.
 */
export function addDecor({ world, site, plan, rockCache, siteId, isCurrent, onChange, modelUrl, sevUrl }) {
  const sevSpot = sevSpotFor(plan);
  if (!rockCache.has(siteId)) {
    rockCache.set(
      siteId,
      placeRocks(site.terrain, {
        patches: [
          { x: 0, z: 0, radiusM: 110, count: 260 },
          { x: plan.x, z: plan.z, radiusM: 80, count: 260 },
        ],
        keepClear: [
          { x: 0, z: 0, radiusM: 7 },
          { x: plan.x, z: plan.z, radiusM: 4 },
          { x: sevSpot.x, z: sevSpot.z, radiusM: 5 },
        ],
      }),
    );
  }
  world.scene.add(buildRocks(rockCache.get(siteId)));
  const { base, feet } = footingAt(site.terrain, 0, 0);
  const lander = buildLander(feet);
  lander.position.set(0, base, 0);
  world.scene.add(lander);

  const meanFoot = base + feet.reduce((sum, f) => sum + f.dy, 0) / feet.length;
  loadApolloModule(modelUrl).then((model) => {
    if (!model) return;
    if (!isCurrent()) {
      disposeObject(model);
      return;
    }
    world.scene.remove(lander);
    disposeObject(lander);
    model.position.set(0, meanFoot, 0);
    world.scene.add(model);
    onChange();
  });

  if (sevUrl) {
    loadStaticModel(sevUrl, { length: SEV_LENGTH_M, name: 'nasa-space-exploration-vehicle' }).then((model) => {
      if (!model) return;
      if (!isCurrent()) {
        disposeObject(model);
        return;
      }
      world.scene.add(placeOnTerrain(model, site.terrain, sevSpot));
      onChange();
    });
  }
}

/** Length (m) the NASA Space Exploration Vehicle (a pressurised-rover concept) is shown at. */
const SEV_LENGTH_M = 6;

/** A spot about 15 m from the lander, on whichever side keeps clear of the robot's start. */
function sevSpotFor(plan) {
  return Math.hypot(plan.x - 14, plan.z + 8) > 10 ? { x: 14, z: -8 } : { x: -14, z: 8 };
}

/** Stand a model on the terrain at `spot`, resting on the plane through four points of its footprint. */
function placeOnTerrain(model, terrain, spot) {
  const halfW = 2;
  const halfL = 3;
  const h = (dx, dz) => {
    const value = heightAt(terrain, spot.x + dx, spot.z + dz);
    return Number.isFinite(value) ? value : heightAt(terrain, spot.x, spot.z);
  };
  const dhdx = (h(halfW, 0) - h(-halfW, 0)) / (2 * halfW);
  const dhdz = (h(0, halfL) - h(0, -halfL)) / (2 * halfL);
  const mean = (h(halfW, halfL) + h(-halfW, halfL) + h(halfW, -halfL) + h(-halfW, -halfL)) / 4;
  const root = new THREE.Group();
  root.position.set(spot.x, mean - 0.05, spot.z);
  root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dhdx, 1, -dhdz).normalize());
  model.rotation.y = 0.6;
  root.add(model);
  return root;
}
