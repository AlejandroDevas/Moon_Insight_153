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

describe('the start page', () => {
  const page = new DOMParser().parseFromString(readFileSync(join(process.cwd(), 'inicio', 'index.html'), 'utf8'), 'text/html');

  test('has a button to enter the chosen site inside its card', () => {
    expect(page.querySelector('#info button#go')).not.toBeNull();
  });
});
