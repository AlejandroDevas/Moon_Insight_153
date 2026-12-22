import { afterEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSitePicker } from '../inicio/sitePicker.js';

afterEach(() => document.body.replaceChildren());

function setup() {
  const root = document.createElement('nav');
  document.body.append(root);
  const onSelect = vi.fn();
  const picker = createSitePicker(root, { onSelect });
  picker.render(['Haworth', 'Malapert', 'Nobile']);
  return { root, onSelect, picker, buttons: () => [...root.querySelectorAll('button')] };
}

describe('the list of landing sites on the start screen', () => {
  test('has one button per site, with the number its ring shows and its name', () => {
    const { buttons } = setup();
    expect(buttons().map((b) => b.textContent)).toEqual(['1Haworth', '2Malapert', '3Nobile']);
  });

  test('pressing a button chooses that site', () => {
    const { buttons, onSelect } = setup();
    buttons()[1].click();
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  test('marks only the chosen site, and none once it is closed', () => {
    const { buttons, picker } = setup();
    picker.select(2);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    picker.select(-1);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);
  });

  test('keeps the chosen site when the names change language', () => {
    const { buttons, picker } = setup();
    picker.select(0);
    picker.render(['Haworth (en)', 'Malapert (en)', 'Nobile (en)']);
    expect(buttons()).toHaveLength(3);
    expect(buttons()[0].textContent).toBe('1Haworth (en)');
    expect(buttons()[0].getAttribute('aria-pressed')).toBe('true');
  });
});

describe('the whole list, one site under another', () => {
  function setupList() {
    const root = document.createElement('nav');
    const toggle = document.createElement('button');
    document.body.append(toggle, root);
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    const picker = createSitePicker(root, { onSelect, toggle, onToggle });
    picker.render(['Haworth', 'Malapert'], { show: 'Ver los 2 sitios', hide: 'Ocultar la lista' });
    return { root, toggle, picker, onSelect, onToggle };
  }

  test('opens and closes with its button, which says what it will do', () => {
    const { root, toggle, onToggle } = setupList();
    expect(toggle.textContent).toBe('Ver los 2 sitios');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    expect(root.classList.contains('open')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.textContent).toBe('Ocultar la lista');
    toggle.click();
    expect(root.classList.contains('open')).toBe(false);
    expect(onToggle).toHaveBeenCalledTimes(2);
  });

  test('choosing a site closes it, so the card of the site has room', () => {
    const { root, toggle, picker } = setupList();
    toggle.click();
    picker.select(1);
    expect(root.classList.contains('open')).toBe(false);
  });

  test('changing the language while it is open keeps it open', () => {
    const { root, toggle, picker } = setupList();
    toggle.click();
    picker.render(['Haworth', 'Malapert'], { show: 'See the 2 sites', hide: 'Hide the list' });
    expect(root.classList.contains('open')).toBe(true);
    expect(toggle.textContent).toBe('Hide the list');
  });
});

describe('the start page', () => {
  const page = new DOMParser().parseFromString(readFileSync(join(process.cwd(), 'inicio', 'index.html'), 'utf8'), 'text/html');

  test('has a button to enter the chosen site inside its card', () => {
    expect(page.querySelector('#info button#go')).not.toBeNull();
  });

  test('has the button of the whole list, tied to it', () => {
    expect(page.querySelector('button#all').getAttribute('aria-controls')).toBe('sites');
  });
});
