/** The page's side of the offline copy: see worker.js, which does the keeping. */
const CACHE = 'moon-insight-153';
const SITE_FILES = ['terrain.bin', 'ephemeris.bin', 'horizon.json']; // without these a site cannot be shown

/**
 * Keep the page on this device from now on.
 * @param {string} worker address of the worker, at the root of the page
 * @param {ServiceWorkerContainer} [container] missing in old browsers and on plain http
 */
export async function keepForOffline(worker, container = globalThis.navigator?.serviceWorker) {
  if (!container) return;
  const first = !container.controller; // this visit loaded, or is loading, its files without the worker
  try {
    await container.register(worker);
    if (!first) return;
    const { active } = await container.ready;
    new PerformanceObserver((list) => active.postMessage({ keep: list.getEntries().map(({ name }) => name) }))
      .observe({ type: 'resource', buffered: true });
  } catch (error) {
    console.warn('The page will not be available offline.', error);
  }
}

/** The ids of the sites that open without a connection on this device. */
export async function savedSites() {
  try {
    const found = new Map();
    for (const { url } of await (await caches.open(CACHE)).keys()) {
      const [, id, file] = /\/sites\/([^/]+)\/([^/?]+)/.exec(url) ?? [];
      if (SITE_FILES.includes(file)) found.set(id, (found.get(id) ?? 0) + 1);
    }
    return new Set([...found].filter(([, files]) => files === SITE_FILES.length).map(([id]) => id));
  } catch {
    return new Set();
  }
}
