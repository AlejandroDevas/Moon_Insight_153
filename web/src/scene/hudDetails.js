import { t } from '../i18n.js';
import { icon } from '../ui/icons.js';

const STORAGE_KEY = 'inside-moon-153.details-open';

function readOpen() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeOpen(on) {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
  } catch {
    /* no storage: the choice lasts for this visit */
  }
}

/**
 * The "Data" button of a phone: the map, the Sun and Earth readout and the hazards wait behind it, so the scene
 * starts clear. It only sets the class `details-open` on the HUD; ui.css decides what that shows, and leaves the
 * button out on wide screens, where everything fits. The choice is remembered.
 * @param {HTMLElement} hud
 * @param {HTMLDetailsElement} hazardCard folded when the data is put away: open, it keeps the driving controls hidden
 * @param {{onChange?: () => void}} [options] called when the visitor shows or hides the data
 * @returns {{el: HTMLElement, refreshTexts(): void}}
 */
export function createHudDetails(hud, hazardCard, { onChange } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scene-details';
  button.dataset.testid = 'details-toggle';
  const label = document.createElement('span');
  button.append(icon('layers'), label);
  hud.append(button);

  function show(open) {
    hud.classList.toggle('details-open', open);
    button.setAttribute('aria-expanded', String(open));
    if (!open) hazardCard.open = false;
  }
  button.addEventListener('click', () => {
    const open = !hud.classList.contains('details-open');
    writeOpen(open);
    show(open);
    onChange?.();
  });

  function refreshTexts() {
    label.textContent = t('details.title');
    button.setAttribute('aria-label', t('details.label'));
    button.title = t('details.label');
  }
  refreshTexts();
  show(readOpen());

  return { el: button, refreshTexts };
}
