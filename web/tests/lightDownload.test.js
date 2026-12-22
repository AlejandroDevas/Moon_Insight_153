// @vitest-environment node
// Guards the weight of what every visit downloads.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { MOON_IMAGES, moonImages, wantsSmallImages } from '../inicio/moonImages.js';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const kb = (path) => statSync(join(PUBLIC, path)).size / 1024;
const screen = (matches, extra = {}) => ({ matchMedia: () => ({ matches }), navigator: {}, ...extra });

describe('the images of the start screen', () => {
  test('phones and visitors who save data get the small set', () => {
    expect(wantsSmallImages(screen(true))).toBe(true);
    expect(wantsSmallImages(screen(false))).toBe(false);
    expect(wantsSmallImages(screen(false, { navigator: { connection: { saveData: true } } }))).toBe(true);
    expect(wantsSmallImages(screen(false), 2048)).toBe(true); // a graphics chip that cannot hold the large ones
  });

  test('every image exists in both sizes, and each set stays light', () => {
    for (const [small, limitKb] of [[true, 2400], [false, 5600]]) {
      const files = Object.values(moonImages(small));
      expect(files).toHaveLength(Object.keys(MOON_IMAGES).length);
      for (const file of files) expect(existsSync(join(PUBLIC, 'inicio', file)), file).toBe(true);
      expect(files.reduce((sum, file) => sum + kb(`inicio/${file}`), 0)).toBeLessThan(limitKb);
    }
  });

  test('no image is shipped that the page does not use', () => {
    const used = [...new Set([...Object.values(moonImages(true)), ...Object.values(moonImages(false))])].sort();
    expect(readdirSync(join(PUBLIC, 'inicio')).sort()).toEqual(used);
  });
});

describe('the 3D models', () => {
  const read = (name) => {
    const bytes = readFileSync(join(PUBLIC, 'models', name));
    return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8'));
  };
  const models = readdirSync(join(PUBLIC, 'models')).filter((f) => f.endsWith('.glb'));

  test.each(models)('%s carries each texture once, not a JPEG or PNG copy of its WebP as well', (name) => {
    const { textures = [], images = [] } = read(name);
    expect(textures.filter((x) => x.extensions?.EXT_texture_webp && x.source !== undefined)).toEqual([]);
    const used = new Set(textures.map((x) => x.extensions?.EXT_texture_webp?.source ?? x.source));
    expect(images.filter((_, i) => !used.has(i))).toEqual([]);
  });
});
