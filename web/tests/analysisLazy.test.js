import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { setLocale } from '../src/i18n.js';
import { createLazyAnalysis } from '../src/panel/analysisLazy.js';

let opened;
const module = { createAnalysis: () => ({ open: () => (opened += 1), close() {}, isOpen: () => opened > 0, dispose() {} }) };
const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
const toast = () => document.querySelector('.toast')?.textContent;

/** The page after a new version was published: its Analysis file is no longer on the server. */
const start = (options) => createLazyAnalysis({}, [], new Map(), { reload: vi.fn(), pageAnswers: async () => true, ...options });

beforeEach(() => {
  opened = 0;
  setLocale('es');
  window.sessionStorage.clear();
});
afterEach(() => document.body.replaceChildren());

describe('opening the Analysis window', () => {
  test('loads it the first time and opens it', async () => {
    const reload = vi.fn();
    await start({ load: async () => module, reload }).open();
    expect(opened).toBe(1);
    expect(reload).not.toHaveBeenCalled();
  });

  test('when its file is gone because there is a new version, the page reloads and opens it by itself', async () => {
    const reload = vi.fn();
    await start({ load: gone, reload }).open();
    expect(reload).toHaveBeenCalledTimes(1);

    const after = start({ load: async () => module, reload });
    await after.resume();
    expect(opened).toBe(1);
    await after.resume(); // only once: the next visit starts as always
    expect(opened).toBe(1);
  });

  test('does not open by itself on a normal visit', async () => {
    await start({ load: async () => module }).resume();
    expect(opened).toBe(0);
  });

  test('if it still fails after reloading it says so instead of reloading forever', async () => {
    const reload = vi.fn();
    await start({ load: gone, reload }).open();
    await start({ load: gone, reload }).resume();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(toast()).toContain('No se pudo abrir el Análisis');
  });

  test('without a connection it keeps the page, says so, and the next try can work', async () => {
    const reload = vi.fn();
    const load = vi.fn().mockImplementationOnce(gone).mockResolvedValue(module);
    const analysis = start({ load, reload, pageAnswers: async () => false });
    await analysis.open();
    expect(reload).not.toHaveBeenCalled();
    expect(toast()).toContain('conexión');
    await analysis.open();
    expect(opened).toBe(1);
  });
});
