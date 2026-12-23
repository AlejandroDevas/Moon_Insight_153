/* global RELEASE */
/**
 * The service worker: keeps the page on the device so that it opens without a connection. The build writes it to
 * `sw.js` with the list of files of that release in front (see scripts/offline-release.mjs):
 *   RELEASE.files  every file of the page and the print of its contents
 *   RELEASE.core   the ones every visitor keeps: the pages, the program and the game (about 0.6 MB)
 * The heavy ones (terrain, light data, models, images) are kept when a visit loads them, so a site that was visited
 * opens later without a connection.
 *
 * A file is kept under its print, and only if its contents match it: files of two releases never mix.
 */
const CACHE = 'moon-insight-153';
const PATIENCE_MS = 3000; // how long a page may take to arrive before the kept one is shown

const scope = self.registration.scope;
const { files, core } = RELEASE;
let otherRelease = false; // the server has already published another release, and its worker is on its way

const kept = async () => caches.open(CACHE);
const keyOf = (path) => `${scope}${path}?rev=${files[path]}`;

/** The file of this release an address stands for, or null. A folder stands for its page. */
function pathOf(address) {
  if (!URL.canParse(address)) return null;
  const { origin, pathname } = new URL(address);
  if (!`${origin}${pathname}`.startsWith(scope)) return null;
  const path = `${origin}${pathname}`.slice(scope.length).replace(/(^|\/)$/, '$1index.html');
  return Object.hasOwn(files, path) ? path : null;
}

async function printOf(body) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return [...digest.subarray(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const copyOf = (response, body) => new Response(body, { headers: { 'content-type': response.headers.get('content-type') ?? '' } });

/** Keep a file as it arrived. Returns false when it is not the one of this release. */
async function keep(path, response) {
  const body = await response.arrayBuffer();
  if (response.status !== 200 || (await printOf(body)) !== files[path]) return false;
  await (await kept()).put(keyOf(path), copyOf(response, body));
  return true;
}

/** Fetch and keep a file unless it is already here (the same file of an earlier release counts). */
async function bring(path, options) {
  if (await (await kept()).match(keyOf(path))) return true;
  return keep(path, await fetch(`${scope}${path}`, options));
}

/** A page: the newest there is, or the kept one if the server does not answer (in time). */
async function openPage(path) {
  const saved = await (await kept()).match(keyOf(path)).catch(() => null);
  const fromServer = fetch(`${scope}${path}`, { cache: 'no-cache' }).then(async (response) => {
    if (!response.ok) return saved ?? response;
    const body = await response.arrayBuffer();
    otherRelease = (await printOf(body)) !== files[path];
    return copyOf(response, body);
  });
  if (!saved) return fromServer;
  let timer;
  const tired = new Promise((resolve) => { timer = setTimeout(() => resolve(saved), PATIENCE_MS); });
  return Promise.race([fromServer.catch(() => saved), tired]).finally(() => clearTimeout(timer));
}

/** Any other file: the kept one, or the one of the server, which is kept for the next time. */
async function openFile(event, path) {
  const saved = await kept().then((cache) => cache.match(keyOf(path))).catch(() => null);
  if (saved && !otherRelease) return saved;
  let response;
  try {
    response = await fetch(event.request);
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
  if (!otherRelease && response.ok) event.waitUntil(keep(path, response.clone()).catch(() => {})); // no room left: the page goes on
  return response;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all(core.map(async (path) => {
      if (!(await bring(path, { cache: 'no-cache' }))) throw new Error(`${path} is not the one of this release`); // the browser tries again later
    })).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cache = await kept();
    const current = new Set(Object.keys(files).map(keyOf));
    await Promise.all((await cache.keys()).filter(({ url }) => !current.has(url)).map((request) => cache.delete(request)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { method, mode, url, cache } = event.request;
  const path = method === 'GET' && cache !== 'no-store' ? pathOf(url) : null;
  if (path) event.respondWith(mode === 'navigate' ? openPage(path) : openFile(event, path));
});

/** The first visit loads its files before this worker is there; the page says which, and the browser still has them at hand. */
self.addEventListener('message', (event) => {
  const paths = (event.data?.keep ?? []).map(pathOf).filter(Boolean);
  event.waitUntil(Promise.all(paths.map((path) => bring(path).catch(() => {}))));
});
