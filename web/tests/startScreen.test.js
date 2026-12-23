import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const WEB = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(WEB, path), 'utf8');
const page = new DOMParser().parseFromString(read('inicio/index.html'), 'text/html');
const SITES = JSON.parse(read('public/sites/index.json'));
const byId = (id) => document.getElementById(id);
const siteButtons = () => [...byId('sites').querySelectorAll('button')];

/** The sheets of the sites, as the server gives them; the rest of the files are not needed. */
const online = vi.fn(async (url) => ({ ok: true, json: async () => JSON.parse(read(`public/${String(url).replace('../', '')}`)) }));
const offline = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));

/** jsdom has no WebGL, just like the browsers this screen has to work in. */
async function open(fetch, search = '?lang=es') {
  window.history.replaceState(null, '', `/inicio/index.html${search}`);
  document.body.innerHTML = page.body.innerHTML;
  document.body.className = page.body.className;
  vi.stubGlobal('fetch', fetch);
  await import('../inicio/start.js');
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

test('without 3D graphics the start screen offers the whole list of sites and says why', async () => {
  await open(online);
  byId('play').click();
  await vi.waitFor(() => expect(siteButtons()).toHaveLength(SITES.length));
  expect(document.body.classList.contains('intro')).toBe(false);
  expect(document.body.classList.contains('flat')).toBe(true);
  expect(byId('sites').classList.contains('open')).toBe(true);
  expect(byId('note').hidden).toBe(false);
  expect(byId('note').textContent).toMatch(/3D/);

  siteButtons()[3].click();
  expect(byId('info').style.display).toBe('block');
  expect(byId('iN').textContent).toBe('Haworth');
  byId('x').click();
  expect(byId('sites').classList.contains('open')).toBe(true); // back to the list, the only way to choose
}, 30_000);

test('Play answers before the sites have arrived', async () => {
  await open(vi.fn(() => new Promise(() => {})));
  byId('play').click();
  expect(document.body.classList.contains('intro')).toBe(false);
  expect(byId('all').hidden).toBe(true); // not "See the 0 sites"
}, 30_000);

test('without a connection it says so in plain words, and trying again brings the sites', async () => {
  await open(offline);
  byId('play').click();
  await vi.waitFor(() => expect(byId('err').hidden).toBe(false));
  expect(byId('errText').textContent).toBe('No se pudieron cargar los sitios. Comprueba la conexión.');
  expect(byId('all').hidden).toBe(true);

  byId('lang').click();
  expect(byId('errText').textContent).toBe('The sites could not be loaded. Check the connection.');
  byId('lang').click();

  vi.stubGlobal('fetch', online);
  byId('errRetry').click();
  await vi.waitFor(() => expect(siteButtons()).toHaveLength(SITES.length));
  expect(byId('err').hidden).toBe(true);
  expect(byId('all').hidden).toBe(false);
  expect(byId('all').textContent).toBe('Ocultar la lista');
}, 30_000);

/** The files kept on this device answer, and the server does not. */
const onlyKept = vi.fn(async (url, options) => {
  if (options?.cache === 'no-store') throw new TypeError('Failed to fetch');
  return online(url);
});
const keepSites = (...ids) => vi.stubGlobal('caches', { open: async () => ({ keys: async () => ids.flatMap((id) => ['terrain.bin', 'ephemeris.bin', 'horizon.json'].map((file) => ({ url: `https://example.org/sites/${id}/${file}?rev=1` }))) }) });

test('without a connection it says which sites can be opened, and only those can', async () => {
  keepSites('haworth');
  await open(onlyKept);
  byId('play').click();
  await vi.waitFor(() => expect(siteButtons()).toHaveLength(SITES.length));
  await vi.waitFor(() => expect(byId('note').textContent).toBe('Sin conexión: puedes abrir los sitios que ya visitaste en este dispositivo.'));
  expect(byId('note').hidden).toBe(false);
  const names = siteButtons().filter((button) => !button.classList.contains('away')).map((button) => button.querySelector('span').textContent);
  expect(names).toEqual(['Haworth']);
  siteButtons()[3].click();
  expect(byId('go').disabled).toBe(false);
  siteButtons()[0].click();
  expect(byId('go').disabled).toBe(true);
  expect(byId('go').textContent).toBe('Necesita conexión');
  expect(siteButtons()[0].textContent).toMatch(/sin guardar/);

  vi.stubGlobal('fetch', online); // the connection comes back
  window.dispatchEvent(new Event('online'));
  await vi.waitFor(() => expect(byId('go').disabled).toBe(false));
  expect(byId('go').textContent).toBe('Entrar al sitio');
  expect(siteButtons().some((button) => button.classList.contains('away'))).toBe(false);
}, 30_000);

test('a server error counts as a failure too', async () => {
  await open(vi.fn(async () => ({ ok: false, status: 503, json: async () => [] })));
  await vi.waitFor(() => expect(byId('err').hidden).toBe(false));
}, 30_000);

test('no page tells the visitor to run a command', () => {
  expect(read('inicio/start.js')).not.toMatch(/npm run/);
});
