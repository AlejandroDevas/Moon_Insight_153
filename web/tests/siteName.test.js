import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { siteName } from '../src/data/siteName.js';
import { setLocale } from '../src/i18n.js';
import { DEFAULT_THRESHOLDS } from '../src/metrics/scenario.js';
import { comparisonCsv, comparisonRows, createAnalysis } from '../src/panel/analysis.js';
import { createStore } from '../src/state.js';
import { mountInterface } from '../src/ui/interface.js';
import { HOUR, T0, loadTinySite } from './helpers.js';

const entry = { id: 'tiny-site', name: 'Shackleton Rim (Site 04)' };
const base = loadTinySite();
const site = { ...base, info: { ...base.info, sign: { es: { ...base.info.sign?.es, title: 'Borde de Shackleton (Sitio 04)' }, en: { ...base.info.sign?.en, title: 'Shackleton Rim (Site 04)' } } } };
const sites = new Map([[entry.id, site]]);
const store = (extra = {}) => createStore({
  scenarios: { A: { siteId: entry.id, timeMs: T0 + 5 * HOUR }, B: null },
  windowMs: 24 * HOUR,
  thresholds: { ...DEFAULT_THRESHOLDS },
  playing: false,
  panelOpen: true,
  locale: 'es',
  ...extra,
});
const q = (id) => document.querySelector(`[data-testid="${id}"]`);

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  setLocale('es');
  document.body.replaceChildren();
});

describe('siteName', () => {
  test('is the title of the site sign in the active language', () => {
    expect(siteName(entry, sites)).toBe('Borde de Shackleton (Sitio 04)');
    setLocale('en');
    expect(siteName(entry, sites)).toBe('Shackleton Rim (Site 04)');
  });

  test('falls back to the name of the catalogue when the site has no sign', () => {
    expect(siteName(entry, new Map())).toBe('Shackleton Rim (Site 04)');
    expect(siteName(entry, new Map([[entry.id, { info: {} }]]))).toBe('Shackleton Rim (Site 04)');
  });
});

describe('where the name is shown', () => {
  test('the top bar and the planner use the active language, also after changing it', () => {
    const drawer = document.body.appendChild(document.createElement('div'));
    mountInterface(drawer, store(), [entry], sites, { renderTimeline: () => ({ destroy() {}, setCursor() {} }), audioCue: null });
    expect(q('site-top').options[0].text).toBe('Borde de Shackleton (Sitio 04)');
    expect(q('site-A').options[0].text).toBe('Borde de Shackleton (Sitio 04)');
    q('locale').value = 'en';
    q('locale').dispatchEvent(new Event('change', { bubbles: true }));
    expect(q('site-top').options[0].text).toBe('Shackleton Rim (Site 04)');
    expect(q('site-top').value).toBe('tiny-site');
    expect(q('site-A').options[0].text).toBe('Shackleton Rim (Site 04)');
  });

  test('so do the title, the selector and the table of Analysis', () => {
    const analysis = createAnalysis(store(), [entry], sites);
    analysis.open();
    expect(document.getElementById('analysis-title').textContent).toContain('Borde de Shackleton');
    expect(q('analysis-site').options[0].text).toBe('Borde de Shackleton (Sitio 04)');
    expect(q('compare-table').querySelector('tbody td').textContent).toBe('Borde de Shackleton (Sitio 04)');
  });

  test('the CSV keeps the name of the catalogue: its columns are the same in both languages', () => {
    const rows = comparisonRows([entry], sites, T0, 24 * HOUR, DEFAULT_THRESHOLDS);
    expect(comparisonCsv(rows, 24 * HOUR)).toContain('"Shackleton Rim (Site 04)"');
  });
});

test('no Spanish name repeats a word: "Borde de de Gerlache"', () => {
  for (const { id } of JSON.parse(readFileSync('public/sites/index.json', 'utf8'))) {
    const { sign } = JSON.parse(readFileSync(`public/sites/${id}/info.json`, 'utf8'));
    expect(sign.es.title).not.toMatch(/\b(\w+) \1\b/);
  }
});
