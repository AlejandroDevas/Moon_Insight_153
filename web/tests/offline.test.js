import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { releaseFiles } from '../scripts/offline-release.mjs';
import { keepForOffline, savedSites } from '../src/offline/keep.js';

const WEB = join(import.meta.dirname, '..');
afterEach(() => vi.unstubAllGlobals());

describe('what a release is made of', () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-'));
  const files = ['index.html', 'inicio/index.html', 'inicio/moon.webp', 'juego/index.html', 'juego/fonts/a.woff2', 'assets/main-1.js', 'assets/f.woff', 'assets/f.woff2', 'assets/draco_decoder-1.wasm', 'draco/draco_decoder.wasm', 'sites/index.json', 'sites/x/info.json', 'sites/x/terrain.bin', 'models/README.md', 'models/rover.glb', 'share.jpg', 'manifest.webmanifest', 'sw.js'];
  for (const file of files) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), file);
  }
  const { files: known, core } = releaseFiles(dir);
  rmSync(dir, { recursive: true });

  test('every visitor keeps the pages, the program and the game', () => {
    expect([...core].sort()).toEqual(['assets/f.woff2', 'assets/main-1.js', 'index.html', 'inicio/index.html', 'juego/fonts/a.woff2', 'juego/index.html', 'manifest.webmanifest', 'sites/index.json', 'sites/x/info.json']);
  });
  test('the heavy files are only kept by who opens them', () => {
    expect(Object.keys(known).filter((file) => !core.includes(file)).sort()).toEqual(['draco/draco_decoder.wasm', 'inicio/moon.webp', 'models/rover.glb', 'sites/x/terrain.bin']);
  });
  test('every file has the print of its contents', () => {
    expect(new Set(Object.values(known)).size).toBe(Object.keys(known).length);
    expect(known['index.html']).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('the sites kept on this device', () => {
  const kept = (...paths) => vi.stubGlobal('caches', { open: async () => ({ keys: async () => paths.map((path) => ({ url: `https://example.org/moon/${path}?rev=1` })) }) });

  test('are those with everything needed to open them', async () => {
    kept('sites/a/terrain.bin', 'sites/a/ephemeris.bin', 'sites/a/horizon.json', 'sites/b/terrain.bin', 'sites/b/info.json');
    expect([...(await savedSites())]).toEqual(['a']);
  });
  test('are none where the browser cannot keep anything', async () => {
    expect((await savedSites()).size).toBe(0);
    vi.stubGlobal('caches', { open: async () => { throw new Error('blocked'); } });
    expect((await savedSites()).size).toBe(0);
  });
});

describe('asking the browser to keep the page', () => {
  function browser({ controller = null } = {}) {
    const worker = { postMessage: vi.fn() };
    let report;
    vi.stubGlobal('PerformanceObserver', class {
      constructor(heard) { report = (...names) => heard({ getEntries: () => names.map((name) => ({ name })) }); }
      observe(options) { this.options = options; expect(options).toEqual({ type: 'resource', buffered: true }); }
    });
    const container = { controller, register: vi.fn(async () => ({})), ready: Promise.resolve({ active: worker }) };
    return { container, worker, load: (...names) => report?.(...names) };
  }

  test('the first visit also keeps what it had already loaded', async () => {
    const { container, worker, load } = browser();
    await keepForOffline('../sw.js', container);
    load('https://a/x.bin', 'https://a/y.bin');
    expect(container.register).toHaveBeenCalledWith('../sw.js');
    expect(worker.postMessage).toHaveBeenCalledWith({ keep: ['https://a/x.bin', 'https://a/y.bin'] });
  });
  test('later visits need not say it: everything goes through the worker', async () => {
    const { container, load } = browser({ controller: {} });
    await keepForOffline('./sw.js', container);
    expect(load()).toBeUndefined();
    expect(container.register).toHaveBeenCalled();
  });
  test('a browser that refuses, or has no workers, goes on as always', async () => {
    const { container } = browser();
    container.register.mockRejectedValue(new Error('blocked'));
    await expect(keepForOffline('./sw.js', container)).resolves.toBeUndefined();
    await expect(keepForOffline('./sw.js', undefined)).resolves.toBeUndefined();
  });
});

describe('installing the page', () => {
  const read = (path) => readFileSync(join(WEB, path));
  const manifest = () => JSON.parse(read('public/manifest.webmanifest'));

  test('the manifest has the name of the project and opens it as an application', () => {
    expect(manifest()).toMatchObject({ name: 'Moon Insight 153', start_url: './', scope: './', display: 'standalone', theme_color: '#090909', background_color: '#090909' });
  });
  test('its icons exist and have the size they say', () => {
    const icons = manifest().icons;
    expect(icons.map((icon) => [icon.sizes, icon.purpose ?? 'any'])).toEqual([['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]);
    for (const { src, sizes } of icons) {
      const png = read(`public/${src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, src).toBe(sizes);
    }
  });
  test.each([['index.html', '/'], ['inicio/index.html', '/'], ['public/juego/index.html', '../']])('%s links to it', (page, base) => {
    expect(read(page).toString()).toContain(`<link rel="manifest" href="${base}manifest.webmanifest"`);
  });
  test('the game keeps itself for later too', () => {
    expect(read('public/juego/index.html').toString()).toContain("register('../sw.js')");
  });
});
