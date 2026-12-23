import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { setLocale, t } from '../src/i18n.js';

const HTML = readFileSync(join(import.meta.dirname, '..', 'index.html'), 'utf8');
const inPage = new DOMParser().parseFromString(HTML, 'text/html');
const byId = (id) => document.getElementById(id);

function openPage(search) {
  window.history.replaceState(null, '', `/${search}`);
  document.body.innerHTML = inPage.body.innerHTML;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
  setLocale('es');
});

describe('opening a site without a connection', () => {
  async function openOffline(search) {
    openPage(search);
    const fetch = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetch);
    await import('../src/main.js');
    await vi.waitFor(() => expect(byId('splash-retry').hidden).toBe(false), { timeout: 5000 });
    return fetch;
  }

  test('the loading screen stays and says what happened, outside the closed drawer', async () => {
    await openOffline('?site=haworth&lang=es');
    await new Promise((done) => setTimeout(done, 500)); // longer than the fade of the loading screen
    expect(byId('splash').isConnected).toBe(true);
    expect(byId('splash').classList.contains('splash-out')).toBe(false);
    expect(byId('splash-text').textContent).toBe('No se pudieron cargar los datos. Comprueba la conexión.');
    expect(byId('splash-retry').textContent).toBe('Reintentar');
    expect(byId('splash').querySelector('.splash-bar').hidden).toBe(true);
    expect(byId('app').textContent).toBe('');
  }, 30_000);

  test('speaks the language of the link', async () => {
    await openOffline('?site=haworth&lang=en');
    expect(byId('splash-text').textContent).toBe('The data could not be loaded. Check the connection.');
    expect(byId('splash-retry').textContent).toBe('Try again');
  }, 30_000);

  test('there is a way out to choose another site', async () => {
    await openOffline('?site=haworth&lang=en');
    expect(byId('splash-home').hidden).toBe(false);
    expect(byId('splash-home').textContent).toBe('Choose another site');
    expect(byId('splash-home').getAttribute('href')).toMatch(/inicio\/index\.html\?lang=en$/);
  }, 30_000);

  test('trying again asks for the data again, without reloading the page', async () => {
    const fetch = await openOffline('?site=haworth&lang=es');
    const before = fetch.mock.calls.length;
    let fail;
    fetch.mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
    byId('splash-retry').click();
    await vi.waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(before));
    expect(byId('splash-retry').hidden).toBe(true);
    expect(byId('splash').querySelector('.splash-bar').hidden).toBe(false);
    fail(new TypeError('Failed to fetch'));
    await vi.waitFor(() => expect(byId('splash-retry').hidden).toBe(false));
  }, 30_000);
});

describe('when the program itself does not arrive', () => {
  // the script written in each page, before anything else is there to say it
  for (const [file, button, text] of [['index.html', 'splash-retry', 'splash-text'], ['inicio/index.html', 'errRetry', 'errText']]) {
    test(`${file} says it and offers to try again`, () => {
      const html = readFileSync(join(import.meta.dirname, '..', file), 'utf8');
      const page = new DOMParser().parseFromString(html, 'text/html');
      const inline = [...page.scripts].filter((script) => !script.src);
      expect(inline).toHaveLength(1);
      window.history.replaceState(null, '', '/?lang=en');
      document.body.innerHTML = page.body.innerHTML;
      let listener;
      new Function('addEventListener', inline[0].textContent)((type, heard) => { listener = heard; window.addEventListener(type, heard, true); });
      const script = document.body.appendChild(document.createElement('script'));
      const image = document.body.appendChild(document.createElement('img'));
      image.dispatchEvent(new Event('error'));
      expect(byId(text).textContent).not.toMatch(/connection/);
      script.dispatchEvent(new Event('error'));
      expect(byId(text).textContent).toMatch(/connection/);
      expect(byId(button).closest('[hidden]')).toBeNull();
      expect(byId(button).textContent).toBe('Try again');
      window.removeEventListener('error', listener, true);
    });
  }
});

test('the texts of the tutorial do not claim what is not so', () => {
  for (const locale of ['es', 'en']) {
    setLocale(locale);
    expect(t('tutorial.game.text')).not.toMatch(/NASA/); // the game is the team's, not NASA's
    expect(t('tutorial.game.text')).not.toMatch(/sin conexión|offline/); // nothing keeps the page for later yet
    expect(t('tutorial.view.text')).not.toMatch(/colores reales|real ground colors/); // LROC is in shades of grey
  }
  setLocale('es');
  expect(t('tutorial.lroc.text')).not.toMatch(/Rim|Plateau/); // the names of the sites are in Spanish
});
