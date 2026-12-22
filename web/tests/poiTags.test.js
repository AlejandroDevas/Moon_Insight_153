import * as THREE from 'three';
import { afterEach, describe, expect, test } from 'vitest';
import { createPoiTags } from '../src/scene/poiTags.js';

afterEach(() => document.body.replaceChildren());

describe('landmark labels', () => {
  /** One label seen from 100 m away, in a 400 x 800 view: it hangs near the middle of the screen. */
  function tagAt(clearTop) {
    const hud = document.createElement('div');
    document.body.append(hud);
    const camera = new THREE.PerspectiveCamera(60, 0.5, 0.5, 5000);
    camera.position.set(0, 11, 100);
    camera.updateMatrixWorld();
    const tags = createPoiTags(hud);
    tags.setPois([{ id: 'goal', x: 0, z: 0, heightM: 0 }], () => 0);
    tags.update(camera, 400, 800, { x: 0, z: 100 }, () => 0, clearTop);
    return hud.querySelector('.scene-tag');
  }

  test('a label shows where its landmark is', () => {
    const tag = tagAt(undefined);
    expect(tag.hidden).toBe(false);
    expect(tag.style.transform).toContain('translate(200px, 400px)');
  });

  test('a label that would end up behind the controls at the top is left out instead of half covered', () => {
    expect(tagAt(120).hidden).toBe(false);
    expect(tagAt(390).hidden).toBe(true);
  });
});
