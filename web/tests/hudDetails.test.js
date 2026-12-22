import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { setLocale } from '../src/i18n.js';
import { createHudDetails } from '../src/scene/hudDetails.js';

let hud;
let card;
beforeEach(() => {
  window.localStorage.clear();
  hud = document.createElement('div');
  card = document.createElement('details');
  hud.append(card);
  document.body.append(hud);
});
afterEach(() => {
  setLocale('es');
  document.body.replaceChildren();
});

describe('the Data button of the 3D view', () => {
  test('starts closed: the map, the sky and the hazards wait behind it', () => {
    const details = createHudDetails(hud, card);
    expect(hud.classList.contains('details-open')).toBe(false);
    expect(details.el.getAttribute('aria-expanded')).toBe('false');
    expect(details.el.textContent).toBe('Datos');
  });

  test('opens and closes them, and says so to assistive technology', () => {
    const details = createHudDetails(hud, card);
    details.el.click();
    expect(hud.classList.contains('details-open')).toBe(true);
    expect(details.el.getAttribute('aria-expanded')).toBe('true');
    details.el.click();
    expect(hud.classList.contains('details-open')).toBe(false);
  });

  test('closing it folds the hazard card, so an open card out of sight never keeps the driving controls hidden', () => {
    const details = createHudDetails(hud, card);
    details.el.click();
    card.open = true;
    details.el.click();
    expect(card.open).toBe(false);
  });

  test('tells the scene, which moves its markers clear of the panels that appear', () => {
    let changes = 0;
    const details = createHudDetails(hud, card, { onChange: () => (changes += 1) });
    expect(changes).toBe(0);
    details.el.click();
    expect(changes).toBe(1);
  });

  test('remembers the choice for the next visit', () => {
    createHudDetails(hud, card).el.click();
    const next = document.createElement('div');
    createHudDetails(next, card);
    expect(next.classList.contains('details-open')).toBe(true);
  });

  test('follows the language', () => {
    const details = createHudDetails(hud, card);
    setLocale('en');
    details.refreshTexts();
    expect(details.el.textContent).toBe('Data');
    expect(details.el.getAttribute('aria-label')).toContain('Data');
  });
});
