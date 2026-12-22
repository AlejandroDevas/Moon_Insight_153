import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ensureLight } from '../src/data/siteData.js';
import { setLocale } from '../src/i18n.js';
import { DEFAULT_THRESHOLDS } from '../src/metrics/scenario.js';
import { createAnalysis } from '../src/panel/analysis.js';
import { createStore } from '../src/state.js';
import { mountInterface } from '../src/ui/interface.js';
import { HOUR, T0, makeLazySites } from './helpers.js';

const siteList = ['one', 'two', 'three'].map((id) => ({ id, name: id }));
const q = (id) => document.querySelector(`[data-testid="${id}"]`);
let lazy;
let charts;

const makeStore = () =>
  createStore({
    scenarios: { A: { siteId: 'one', timeMs: T0 + 5 * HOUR }, B: null },
    windowMs: 24 * HOUR,
    thresholds: { ...DEFAULT_THRESHOLDS },
    playing: false,
    viewMode: 'follow',
    locale: 'es',
  });

function mountApp() {
  const store = makeStore();
  const drawer = document.createElement('div');
  document.body.append(drawer);
  const renderTimeline = (_el, site) => {
    charts.push(site.info.id);
    return { destroy() {}, setCursor() {} };
  };
  const ui = mountInterface(drawer, store, siteList, lazy.sites, { renderTimeline });
  return { store, ui };
}
const choose = (store, slot, siteId) => store.set({ scenarios: { ...store.get().scenarios, [slot]: { timeMs: T0 + 5 * HOUR, siteId } } });

beforeEach(async () => {
  lazy = makeLazySites(siteList.map((s) => s.id));
  charts = [];
  vi.stubGlobal('fetch', lazy.fetch);
  const first = ensureLight(lazy.sites.get('one'));
  await lazy.arrive('one');
  await first;
});
afterEach(() => {
  vi.unstubAllGlobals();
  setLocale('es');
  document.body.replaceChildren();
  document.body.className = '';
});

describe('the planner, with a site whose light data has not arrived', () => {
  test('starts with the site on screen and asks for no other', () => {
    mountApp();
    expect(q('verdict')).not.toBeNull();
    expect(lazy.requested()).toEqual([]);
  });

  test('says it is loading instead of showing the figures of the previous site, then shows its own', async () => {
    const { store } = mountApp();
    choose(store, 'A', 'two');
    expect(q('verdict')).toBeNull();
    expect(q('light-status').textContent).toContain('Cargando');
    expect(q('site-A').value).toBe('two');
    await lazy.arrive('two');
    expect(q('light-status')).toBeNull();
    expect(q('verdict')).not.toBeNull();
    expect(charts).toEqual(['one', 'two']);
  });

  test('scenario B loads its own site', async () => {
    const { store } = mountApp();
    choose(store, 'B', 'three');
    expect(document.querySelectorAll('[data-testid="verdict"]')).toHaveLength(1);
    await lazy.arrive('three');
    expect(document.querySelectorAll('[data-testid="verdict"]')).toHaveLength(2);
    expect(q('diff-sunFraction')).not.toBeNull();
  });

  test('a dropped connection is explained and can be tried again', async () => {
    const { store } = mountApp();
    choose(store, 'A', 'two');
    await lazy.fail('two');
    expect(q('light-status').textContent).toContain('No se pud');
    q('light-retry').click();
    expect(q('light-status').textContent).toContain('Cargando');
    await lazy.arrive('two');
    expect(q('verdict')).not.toBeNull();
  });

  test('the list of next events and the player still work meanwhile', () => {
    const { store, ui } = mountApp();
    choose(store, 'A', 'two');
    expect(() => q('events').click()).not.toThrow();
    ui.playback.shiftBy(HOUR);
    expect(store.get().scenarios.A.timeMs).toBe(T0 + 6 * HOUR);
  });
});

describe('the Analysis window, with only one site loaded', () => {
  test('opens at once with that site, and compares them when the rest arrive', async () => {
    const analysis = createAnalysis(makeStore(), siteList, lazy.sites);
    expect(lazy.requested()).toEqual([]); // nothing until it is opened
    analysis.open();
    expect(q('calendar')).not.toBeNull();
    expect(q('compare-table')).toBeNull();
    expect(q('compare-status').textContent).toContain('1 de 3');
    await lazy.arrive('two');
    expect(q('compare-status').textContent).toContain('2 de 3');
    await lazy.arrive('three');
    expect(q('compare-table').querySelectorAll('tbody tr')).toHaveLength(3);
    analysis.dispose();
  });

  test('choosing a site that has not arrived waits for it, keeping the choice', async () => {
    const analysis = createAnalysis(makeStore(), siteList, lazy.sites);
    analysis.open();
    const select = q('analysis-site');
    select.value = 'two';
    select.dispatchEvent(new Event('change'));
    expect(q('calendar')).toBeNull();
    expect(q('analysis-site').value).toBe('two');
    await lazy.arrive('two');
    expect(q('calendar')).not.toBeNull();
    analysis.dispose();
  });

  test('a site that fails can be tried again', async () => {
    const analysis = createAnalysis(makeStore(), siteList, lazy.sites);
    analysis.open();
    await lazy.arrive('two');
    await lazy.fail('three');
    q('compare-retry').click();
    await lazy.arrive('three');
    expect(q('compare-table')).not.toBeNull();
    analysis.dispose();
  });

  test('data that arrives after closing does not bring it back', async () => {
    const analysis = createAnalysis(makeStore(), siteList, lazy.sites);
    analysis.open();
    analysis.close();
    await lazy.arrive('two');
    await lazy.arrive('three');
    expect(document.querySelector('.analysis-dialog').children).toHaveLength(0);
    analysis.dispose();
  });
});
