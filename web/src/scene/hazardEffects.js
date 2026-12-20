/**
 * 3D effects of the hazards: an impact (trajectory, flash, crater and shock ring), a moonquake (the camera
 * shakes), and a slope failure (particles running down the slope). Solar storms have no 3D effect: they change
 * nothing you can see on the Moon, so they are shown in the hazard card only.
 *
 * Effects play in real time once an event's moment is reached while the timeline is playing. The sizes and
 * durations are for looking at, not measurements.
 */
import * as THREE from 'three';
import { gridToScene, heightAt, normalAt } from './terrainData.js';

const QUAKE_SECONDS = 6;
const SLIDE_SECONDS = 6;
const METEOR_SECONDS = 5;
/** Shaking below this amplitude (in metres of camera movement) is not worth showing. */
const SHAKE_MIN = 0.02;
const SHAKE_MAX_M = 0.6;

/** Camera shake of a moonquake: grows with magnitude, fades with distance (ground motion is attenuated). */
export function quakeShakeM(magnitude, distanceKm) {
  const amp = SHAKE_MAX_M * 10 ** (0.5 * (magnitude - 4)) / (1 + distanceKm / 50);
  return Math.min(SHAKE_MAX_M, amp);
}

function pointOnCell(terrain, r, c) {
  const { x, z } = gridToScene(terrain, r, c);
  return new THREE.Vector3(x, heightAt(terrain, x, z), z);
}

function disposeGroup(group) {
  group.traverse((object) => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  group.removeFromParent();
}

/** Impact: a bright streak from the sky, a flash, then a crater and a fading shock ring that stay on the ground. */
function meteorEffect(scene, terrain, flash, { r, c, diameterM }) {
  const point = pointOnCell(terrain, r, c);
  const start = point.clone().add(new THREE.Vector3(-160, 260, 110));
  const group = new THREE.Group();
  scene.add(group);

  const trail = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([start, start.clone()]),
    new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.8 }),
  );
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff2d6 }));
  group.add(trail, head);

  const flat = (geometry, color) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(point).add(new THREE.Vector3(0, 0.05, 0));
    group.add(mesh);
    return mesh;
  };
  // [supuesto, visual] crater radius of about 0.6 times the impactor diameter
  const craterRadius = Math.max(1.5, diameterM * 0.6);
  const crater = flat(new THREE.CircleGeometry(1, 48), 0x2a2a2a);
  const shock = flat(new THREE.RingGeometry(0.9, 1, 48), 0xcfe8ff);

  return {
    duration: METEOR_SECONDS,
    update(p) {
      if (p < 0.4) {
        flash.position.copy(point).add(new THREE.Vector3(0, 4, 0));
        // approach
        const q = p / 0.4;
        head.visible = trail.visible = true;
        head.position.lerpVectors(start, point, q);
        trail.geometry.setFromPoints([start, head.position]);
        flash.intensity = 0;
        crater.material.opacity = 0;
        shock.material.opacity = 0;
      } else if (p < 0.5) {
        // flash
        const q = (p - 0.4) / 0.1;
        head.visible = trail.visible = false;
        flash.intensity = 400 * (1 - q);
        shock.scale.setScalar(craterRadius);
        shock.material.opacity = 0.6 * (1 - q);
      } else {
        // crater forms, shock ring spreads and fades, the crater stays
        const q = Math.min(1, (p - 0.5) / 0.5);
        flash.intensity = 0;
        crater.scale.setScalar(craterRadius * (0.4 + 0.6 * q));
        crater.material.opacity = 0.85 * (0.4 + 0.6 * q);
        shock.scale.setScalar(craterRadius * (1 + 5 * q));
        shock.material.opacity = 0.5 * (1 - q);
      }
    },
    dispose: () => disposeGroup(group),
  };
}

/** Slope failure: grey particles run down the slope from the point where the ground is steep. */
function landslideEffect(scene, terrain, { r, c }) {
  const origin = pointOnCell(terrain, r, c);
  const normal = normalAt(terrain, origin.x, origin.z);
  let downX = normal.x;
  let downZ = normal.z;
  const horizontal = Math.hypot(downX, downZ);
  if (horizontal < 1e-6) {
    downX = 1;
    downZ = 0;
  } else {
    downX /= horizontal;
    downZ /= horizontal;
  }

  const count = 160;
  const positions = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const seeds = Array.from({ length: count }, () => ({
    dx: (Math.random() - 0.5) * 4,
    dz: (Math.random() - 0.5) * 4,
    speed: 0.6 + Math.random() * 0.8,
  }));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xb8b2a6, size: 0.35, transparent: true, opacity: 0.9 }),
  );
  scene.add(points);
  const run = 12; // metres down the slope

  return {
    duration: SLIDE_SECONDS,
    transient: true, // removed from the scene when it has run
    update(p) {
      const travel = Math.min(1, p / 0.6);
      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        const x = origin.x + s.dx + downX * run * travel * s.speed;
        const z = origin.z + s.dz + downZ * run * travel * s.speed;
        positions[i * 3] = x;
        positions[i * 3 + 1] = heightAt(terrain, x, z) + 0.2;
        positions[i * 3 + 2] = z;
      }
      geometry.attributes.position.needsUpdate = true;
      points.material.opacity = p < 0.6 ? 0.9 : 0.9 * (1 - (p - 0.6) / 0.4);
    },
    dispose: () => disposeGroup(points),
  };
}

/**
 * @param {{scene: THREE.Scene, camera: THREE.Camera, terrain: object, reduceMotion?: () => boolean}} options
 */
export function createHazardFx({ scene, camera, terrain, reduceMotion = () => false }) {
  // One light for all the flashes: adding and removing lights makes the renderer rebuild its shaders.
  const flash = new THREE.PointLight(0xfff0cc, 0, 400);
  scene.add(flash);
  const live = []; // effects still playing
  const marks = []; // craters and other things that stay on the ground
  const shakes = []; // moonquakes still shaking the camera: { amplitude, age, duration }
  const offset = new THREE.Vector3();

  /**
   * Show one event now. `event` is a hazard event from hazardSchedule.js (or an example built by example()).
   */
  function fire(event) {
    if (event.type === 'meteor') {
      const fx = meteorEffect(scene, terrain, flash, event);
      live.push({ ...fx, age: 0 });
      marks.push(fx);
    } else if (event.type === 'quake' || event.type === 'landslide') {
      if (!reduceMotion()) {
        const amplitude = quakeShakeM(event.magnitude, event.distanceKm ?? 0);
        if (amplitude >= SHAKE_MIN) shakes.push({ amplitude, age: 0, duration: QUAKE_SECONDS });
      }
      if (event.type === 'landslide') live.push({ ...landslideEffect(scene, terrain, event), age: 0 });
    }
    // radiation storms: nothing to show in 3D, see hazardCard
  }

  /** A made-up event of one kind at a random place, so the visitor can see what it looks like. */
  function example(type) {
    const r = Math.random() * (terrain.rows - 1);
    const c = Math.random() * (terrain.cols - 1);
    if (type === 'meteor') fire({ type, r, c, diameterM: 10 });
    if (type === 'quake') fire({ type, magnitude: 4.5, distanceKm: 10 });
    if (type === 'landslide') fire({ type, r, c, magnitude: 4.5, distanceKm: 10 });
  }

  /** Remove the camera shake applied last frame, before the camera is moved. */
  function unshake(cam) {
    cam.position.sub(offset);
    offset.set(0, 0, 0);
  }

  /** Apply this frame's shake, after the camera is placed. */
  function shake(cam) {
    if (shakes.length === 0) return;
    let amp = 0;
    for (const s of shakes) {
      const p = s.age / s.duration;
      amp = Math.max(amp, s.amplitude * (1 - p) * (1 - p));
    }
    offset.set((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp * 0.5, (Math.random() - 0.5) * amp);
    cam.position.add(offset);
  }

  /** Advance every effect by `dt` real seconds. Returns true while something is still moving. */
  function update(dt) {
    for (const fx of live) {
      fx.age += dt;
      fx.update(Math.min(1, fx.age / fx.duration));
    }
    for (let i = live.length - 1; i >= 0; i--) {
      if (live[i].age < live[i].duration) continue;
      if (live[i].transient) live[i].dispose();
      live.splice(i, 1);
    }
    for (const s of shakes) s.age += dt;
    for (let i = shakes.length - 1; i >= 0; i--) {
      if (shakes[i].age >= shakes[i].duration) shakes.splice(i, 1);
    }
    return live.length > 0 || shakes.length > 0;
  }

  function dispose() {
    for (const fx of [...live, ...marks]) fx.dispose();
    flash.removeFromParent();
    live.length = 0;
    marks.length = 0;
    shakes.length = 0;
    offset.set(0, 0, 0);
  }

  return { fire, example, update, shake, unshake, dispose, camera };
}
