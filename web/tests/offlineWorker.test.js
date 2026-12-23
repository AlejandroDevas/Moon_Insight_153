// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';

const SOURCE = readFileSync(join(import.meta.dirname, '../src/offline/worker.js'), 'utf8');
const SCOPE = 'https://example.org/moon/';
const rev = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The part of the browser's Cache Storage the worker uses; it outlives the workers, like the real one. */
function storage() {
  const entries = new Map();
  return {
    entries,
    open: async () => ({
      match: async (url) => entries.get(String(url))?.clone(),
      put: async (url, response) => void entries.set(String(url), response),
      keys: async () => [...entries.keys()].map((url) => ({ url })),
      delete: async (request) => entries.delete(request.url),
    }),
    /** What is kept, by path. */
    paths: () => [...entries.keys()].map((url) => new URL(url).pathname.replace('/moon/', '')).sort(),
  };
}

/** What a published release is: the text of each file; `core` is what every visitor keeps. */
const release = (texts, core) => ({ files: Object.fromEntries(Object.entries(texts).map(([path, text]) => [path, rev(text)])), core });

/** A worker of one release, in front of a server that can change (`site.texts`) or be out of reach (`site.down`). */
function worker(RELEASE, caches, site) {
  const listeners = {};
  const self = {
    registration: { scope: SCOPE },
    addEventListener: (type, heard) => { listeners[type] = heard; },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  const fetch = vi.fn(async (request) => {
    if (site.hang) return new Promise(() => {});
    if (site.down) throw new TypeError('Failed to fetch');
    const url = new URL(typeof request === 'string' ? request : request.url);
    const text = site.texts[url.pathname.replace('/moon/', '')];
    return text === undefined ? new Response('', { status: 404 }) : new Response(text, { headers: { 'content-type': 'text/plain' } });
  });
  new Function('self', 'caches', 'fetch', 'RELEASE', SOURCE)(self, caches, fetch, RELEASE);

  async function send(type, event = {}) {
    const work = [];
    let answer;
    listeners[type]({ ...event, waitUntil: (promise) => work.push(promise), respondWith: (promise) => { answer = Promise.resolve(promise); } });
    const response = await answer;
    await Promise.all(work);
    return response;
  }
  return {
    self,
    fetch,
    send,
    async start() { await send('install'); await send('activate'); },
    /** What the page gets for an address, or null when the worker leaves it to the browser. */
    async ask(path, options = {}) {
      const url = new URL(path, SCOPE).href;
      const response = await send('fetch', { request: { url, method: 'GET', mode: 'cors', cache: 'default', ...options } });
      return response ? response.text() : null;
    },
    visit(path) { return this.ask(path, { mode: 'navigate' }); },
  };
}

const V1 = { 'index.html': 'page 1', 'inicio/index.html': 'start 1', 'juego/index.html': 'game 1', 'assets/main-a.js': 'code 1', 'sites/x/terrain.bin': 'terrain 1', 'sites/y/terrain.bin': 'other 1' };
const V2 = { ...V1, 'index.html': 'page 2', 'assets/main-b.js': 'code 2', 'sites/x/terrain.bin': 'terrain 2' };
delete V2['assets/main-a.js'];
const CORE1 = ['index.html', 'inicio/index.html', 'juego/index.html', 'assets/main-a.js'];
const CORE2 = ['index.html', 'inicio/index.html', 'juego/index.html', 'assets/main-b.js'];

async function visited() {
  const caches = storage();
  const site = { texts: V1 };
  const first = worker(release(V1, CORE1), caches, site);
  await first.start();
  await first.ask('sites/x/terrain.bin');
  return { caches, site, first };
}

describe('without a connection', () => {
  test('the pages, the game and the sites already visited open; the others do not', async () => {
    const { site, first } = await visited();
    site.down = true;
    expect(await first.visit('index.html?site=x&lang=es')).toBe('page 1');
    expect(await first.visit('')).toBe('page 1'); // the folder itself
    expect(await first.visit('inicio/')).toBe('start 1');
    expect(await first.visit('juego/index.html?lang=en')).toBe('game 1');
    expect(await first.ask('assets/main-a.js')).toBe('code 1');
    expect(await first.ask('sites/x/terrain.bin')).toBe('terrain 1');
    await expect(first.ask('sites/y/terrain.bin')).rejects.toThrow('Failed to fetch');
  });

  test('a connection that never answers does not leave the visitor waiting', async () => {
    const { site, first } = await visited();
    site.hang = true;
    vi.useFakeTimers();
    try {
      const page = first.visit('index.html');
      await vi.advanceTimersByTimeAsync(5000);
      expect(await page).toBe('page 1');
    } finally {
      vi.useRealTimers();
    }
  });

  test('a server in trouble counts as no connection', async () => {
    const { site, first } = await visited();
    site.texts = {};
    expect(await first.visit('index.html')).toBe('page 1');
  });
});

describe('with a connection', () => {
  test('what is kept is not downloaded again', async () => {
    const { first } = await visited();
    first.fetch.mockClear();
    expect(await first.ask('sites/x/terrain.bin')).toBe('terrain 1');
    expect(first.fetch).not.toHaveBeenCalled();
  });

  test('files loaded before the worker was there are kept when the page tells it', async () => {
    const { caches, first } = await visited();
    await first.send('message', { data: { keep: [`${SCOPE}sites/y/terrain.bin`, `${SCOPE}unknown.txt`, 'https://other.org/a.js', 'nonsense'] } });
    expect(caches.paths()).toContain('sites/y/terrain.bin');
    expect(caches.paths()).toHaveLength(CORE1.length + 2);
  });

  test('leaves alone what is not its business', async () => {
    const { first } = await visited();
    expect(await first.ask('https://other.org/index.html')).toBeNull();
    expect(await first.ask('unknown.txt')).toBeNull();
    expect(await first.ask('index.html', { method: 'POST' })).toBeNull();
    expect(await first.ask('index.html', { cache: 'no-store' })).toBeNull(); // "does the server answer?"
  });
});

describe('when a new version is published', () => {
  test('the first visit already shows it, with none of the old files', async () => {
    const { site, first } = await visited();
    site.texts = V2;
    expect(await first.visit('index.html')).toBe('page 2');
    expect(await first.ask('assets/main-b.js')).toBeNull(); // straight from the server
    expect(await first.ask('sites/x/terrain.bin')).toBe('terrain 2');
  });

  test('until the new version is whole, the old one is what opens without a connection', async () => {
    const { site, first } = await visited();
    site.texts = V2;
    await first.visit('index.html');
    await first.ask('sites/x/terrain.bin');
    site.down = true;
    expect(await first.visit('index.html')).toBe('page 1');
    expect(await first.ask('assets/main-a.js')).toBe('code 1');
    expect(await first.ask('sites/x/terrain.bin')).toBe('terrain 1');
  });

  test('the new worker takes over at once, drops what is old and downloads only what changed', async () => {
    const { caches, site } = await visited();
    site.texts = V2;
    const second = worker(release(V2, CORE2), caches, site);
    await second.start();
    expect(second.self.skipWaiting).toHaveBeenCalled();
    expect(second.self.clients.claim).toHaveBeenCalled();
    expect(second.fetch.mock.calls.map(([url]) => url)).toEqual([`${SCOPE}index.html`, `${SCOPE}assets/main-b.js`]);
    expect(caches.paths()).toEqual([...CORE2].sort()); // the old terrain is gone: it is another file now
    site.down = true;
    expect(await second.visit('index.html')).toBe('page 2');
  });

  test('a worker that receives files of another version does not keep them', async () => {
    const { caches, site } = await visited();
    const second = worker(release(V2, CORE2), caches, site); // the server still gives the first version
    await expect(second.send('install')).rejects.toThrow();
    expect(second.self.skipWaiting).not.toHaveBeenCalled();
    await second.send('message', { data: { keep: [`${SCOPE}sites/x/terrain.bin`] } });
    expect([...caches.entries.keys()].filter((url) => url.includes('x/terrain.bin'))).toHaveLength(1);
  });
});

test('a browser with no room left still shows the page', async () => {
  const { caches, first } = await visited();
  const open = caches.open;
  caches.open = async () => ({ ...(await open()), put: async () => { throw new Error('QuotaExceededError'); } });
  expect(await first.ask('sites/y/terrain.bin')).toBe('other 1');
});
