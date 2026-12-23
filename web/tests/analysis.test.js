import { afterEach, describe, expect, test, vi } from 'vitest';
import { setLocale } from '../src/i18n.js';
import { DEFAULT_THRESHOLDS } from '../src/metrics/scenario.js';
import { comparisonCsv, comparisonRows, createAnalysis } from '../src/panel/analysis.js';
import { createStore } from '../src/state.js';
import { HOUR, T0, loadTinySite, makeSite } from './helpers.js';

const tiny = loadTinySite();
const HOURS = 300; // longer than the default 6.5-day stay (156 h) but shorter than 14 days
const sunnyEl = Array.from({ length: HOURS }, (_, i) => (i < 150 ? 5 : -5));
const sunny = {
  ...makeSite({ sunEl: sunnyEl, earthEl: Array.from({ length: HOURS }, () => 3) }),
};
sunny.horizon = tiny.horizon;
const dark = makeSite({ sunEl: new Array(HOURS).fill(-5), earthEl: new Array(HOURS).fill(-5) });
const sites = new Map([
  ['sunny', sunny],
  ['dark', dark],
]);
const siteList = [
  { id: 'sunny', name: 'Sunny "site"' },
  { id: 'dark', name: 'Dark' },
];

function setup(options) {
  const store = createStore({
    scenarios: { A: { siteId: 'sunny', timeMs: T0 + 2 * HOUR }, B: null },
    windowMs: 24 * HOUR,
    thresholds: { ...DEFAULT_THRESHOLDS },
    locale: 'es',
  });
  const analysis = createAnalysis(store, siteList, sites, options);
  return { store, analysis };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setLocale('es');
  document.body.replaceChildren();
  document.body.className = '';
});

describe('comparisonRows / comparisonCsv', () => {
  const rows = comparisonRows(siteList, sites, T0, 24 * HOUR, DEFAULT_THRESHOLDS);

  test('one row per site with its metrics and verdict', () => {
    expect(rows.map((r) => r.id)).toEqual(['sunny', 'dark']);
    expect(rows[0].metrics.sunFraction).toBeGreaterThan(0.9);
    expect(rows[1].metrics.sunFraction).toBe(0);
    expect(rows[0].verdict.level).toBeDefined();
  });

  test('CSV has a header, one line per site, quoted names and dot decimals', () => {
    const lines = comparisonCsv(rows, 24 * HOUR).trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      'site,start_utc,window_days,sun_percent,earth_percent,longest_light_h,longest_night_h,longest_earth_gap_h,verdict',
    );
    expect(lines[1].startsWith('"Sunny ""site""",2026-01-01T00:00:00.000Z,1.0,')).toBe(true);
    expect(lines[2]).toContain(',0.0,0.0,');
  });
});

describe('createAnalysis', () => {
  test('is closed and empty until opened, then shows every section', () => {
    const { analysis } = setup();
    expect(analysis.el.hidden).toBe(true);
    expect(analysis.isOpen()).toBe(false);
    analysis.open();
    expect(analysis.isOpen()).toBe(true);
    expect(analysis.el.hidden).toBe(false);
    expect(document.body.classList.contains('analysis-open')).toBe(true);
    expect(analysis.el.querySelector('[role="dialog"]').getAttribute('aria-modal')).toBe('true');
    expect(analysis.el.querySelector('[data-testid="best-windows"]')).not.toBeNull();
    expect(analysis.el.querySelector('[data-testid="calendar"]')).not.toBeNull();
    expect(analysis.el.querySelector('[data-testid="sky-plot"]')).not.toBeNull();
    expect(analysis.el.querySelectorAll('[data-testid="compare-table"] tbody tr')).toHaveLength(2);
  });

  test('closes with the button and with Escape, restoring the page', () => {
    const { analysis } = setup();
    analysis.open();
    analysis.el.querySelector('[data-testid="analysis-close"]').click();
    expect(analysis.isOpen()).toBe(false);
    expect(document.body.classList.contains('analysis-open')).toBe(false);
    analysis.open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(analysis.isOpen()).toBe(false);
    expect(analysis.el.hidden).toBe(true);
  });

  test('"show in the scene" moves scenario A to that window and closes', () => {
    const { analysis, store } = setup();
    analysis.open();
    const stay = analysis.el.querySelector('[data-testid="analysis-stay"]');
    expect(stay.options).toHaveLength(3);
    const first = analysis.el.querySelector('[data-testid="best-windows"] tbody .analysis-link');
    first.click();
    expect(analysis.isOpen()).toBe(false);
    const { siteId, timeMs } = store.get().scenarios.A;
    expect(siteId).toBe('sunny');
    expect(timeMs).toBe(T0); // the sunniest 6.5-day window starts at the first hour
  });

  test('a stay longer than the data shows no windows', () => {
    const { analysis } = setup();
    analysis.open();
    const stay = analysis.el.querySelector('[data-testid="analysis-stay"]');
    stay.value = String(14 * 24 * HOUR);
    stay.dispatchEvent(new Event('change'));
    expect(analysis.el.querySelector('[data-testid="best-windows"]')).toBeNull();
    expect(analysis.el.textContent).toContain('No hay ventanas');
  });

  test('re-renders in the new language when the locale changes while open', () => {
    const { analysis, store } = setup();
    analysis.open();
    expect(analysis.el.textContent).toContain('Mejores ventanas de aterrizaje');
    setLocale('en');
    store.set({ locale: 'en' });
    expect(analysis.el.textContent).toContain('Best landing windows');
  });

  test('changing the site redraws for that site', () => {
    const { analysis } = setup();
    analysis.open();
    const select = analysis.el.querySelector('[data-testid="analysis-site"]');
    select.value = 'dark';
    select.dispatchEvent(new Event('change'));
    expect(analysis.el.querySelector('h2').textContent).toContain('Dark');
  });
});

describe('why a site or a date is not viable', () => {
  const column = (id) => {
    const table = document.querySelector(`[data-testid="${id}"]`);
    const index = [...table.querySelectorAll('th')].findIndex((th) => th.textContent === 'Motivo');
    return index === -1 ? null : [...table.querySelectorAll('tbody tr')].map((row) => row.children[index].textContent);
  };

  test('the comparison gives the reason beside each verdict, with the words of the planner', () => {
    const { analysis } = setup();
    analysis.open();
    const rows = comparisonRows(siteList, sites, T0 + 2 * HOUR, 6.5 * 24 * HOUR, DEFAULT_THRESHOLDS);
    const reasons = column('compare-table');
    expect(reasons).toHaveLength(2);
    expect(reasons[1]).toContain('El Sol queda demasiado bajo');
    expect(reasons[1].split(' · ')).toHaveLength(rows[1].verdict.failed.length);
  });

  test('when everything is viable there is no empty column', () => {
    const { store, analysis } = setup();
    store.set({ thresholds: { minSunElDeg: -90, maxDarkH: 9999, maxEarthGapH: 9999 } });
    analysis.open();
    expect(column('compare-table')).toBeNull();
    expect(column('best-windows')).toBeNull();
  });
});

describe('the Analysis window on a phone', () => {
  const calendar = () => document.querySelector('[data-testid="calendar"]');
  const viewWidth = () => Number(calendar().getAttribute('viewBox').split(' ')[2]);

  test('every cell carries the name of its column, for the cards that replace the tables', () => {
    const { analysis } = setup();
    analysis.open();
    for (const id of ['best-windows', 'compare-table']) {
      const table = document.querySelector(`[data-testid="${id}"]`);
      const heads = [...table.querySelectorAll('th')].map((th) => th.textContent);
      for (const row of table.querySelectorAll('tbody tr')) {
        expect([...row.children].map((td) => td.dataset.label ?? '')).toEqual(heads);
      }
    }
  });

  test('the tables are still tables for a screen reader once they are drawn as cards', () => {
    const { analysis } = setup();
    analysis.open();
    const table = document.querySelector('[data-testid="compare-table"]');
    expect(table.getAttribute('role')).toBe('table');
    expect(table.querySelector('th').getAttribute('role')).toBe('columnheader');
    expect(table.querySelector('tbody tr').getAttribute('role')).toBe('row');
    expect(table.querySelector('tbody td').getAttribute('role')).toBe('cell');
  });

  test('the calendar puts the Sun over the Earth instead of side by side, so its text can be read', () => {
    const wide = setup();
    wide.analysis.open();
    const sideBySide = viewWidth();
    wide.analysis.dispose();
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    setup().analysis.open();
    expect(viewWidth()).toBeLessThan(sideBySide * 0.6);
    const [sun, earth] = calendar().querySelectorAll('.cal-bg');
    expect(earth.getAttribute('x')).toBe(sun.getAttribute('x'));
    expect(Number(earth.getAttribute('y'))).toBeGreaterThan(Number(sun.getAttribute('y')) + Number(sun.getAttribute('height')));
  });

  test('says when it opens and closes', () => {
    const { store } = setup();
    const changes = [];
    const analysis = createAnalysis(store, siteList, sites, { onOpenChange: (open) => changes.push(open) });
    analysis.open();
    analysis.close();
    expect(changes).toEqual([true, false]);
  });
});

describe('the best windows are still to come', () => {
  const DAY = 24 * HOUR;
  const starts = (analysis) => [...analysis.el.querySelectorAll('[data-testid="best-windows"] tbody tr td:first-child')].map((cell) => Date.parse(cell.textContent.replace(' UTC', 'Z').replace(' ', 'T')));

  test('none starts before today, and the text says from when they are searched', () => {
    const now = T0 + 3 * DAY + 0.5 * HOUR;
    const { analysis } = setup({ now: () => now });
    analysis.open();
    expect(starts(analysis).length).toBeGreaterThan(0);
    for (const start of starts(analysis)) expect(start).toBeGreaterThanOrEqual(now);
    expect(analysis.el.querySelector('.analysis-help').textContent).toContain('entre 2026-01-04 y');
  });

  test('before the data begins, or once it has run out, the whole of it is searched', () => {
    for (const now of [T0 - 10 * DAY, T0 + 400 * DAY]) {
      const { analysis } = setup({ now: () => now });
      analysis.open();
      expect(starts(analysis)[0]).toBe(T0);
      expect(analysis.el.querySelector('.analysis-help').textContent).toContain('entre 2026-01-01 y');
      analysis.dispose();
    }
  });
});

describe('shortcuts to the parts of the window', () => {
  const chips = (analysis) => [...analysis.el.querySelectorAll('.analysis-nav button')];

  test('there is one per part, named in the active language, and each goes to its own', () => {
    const { analysis } = setup();
    const went = [];
    Element.prototype.scrollIntoView = function () { went.push(this.dataset.part); };
    analysis.open();
    expect(analysis.el.querySelector('.analysis-nav').getAttribute('aria-label')).toBe('Ir a');
    expect(chips(analysis).map((chip) => chip.textContent)).toEqual(['Ventanas', 'Calendario', 'Cielo', 'Sitios']);
    for (const chip of chips(analysis)) chip.click();
    expect(went).toEqual(['best', 'calendar', 'sky', 'compare']);
    expect(document.activeElement.textContent).toMatch(/^Comparación/); // a screen reader goes on from there
    delete Element.prototype.scrollIntoView;
  });
});
