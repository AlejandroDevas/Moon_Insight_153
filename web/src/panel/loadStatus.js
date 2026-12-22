import { t } from '../i18n.js';

/**
 * The line that stands where some figures will be while their data arrives, or that says it could not be loaded.
 * @param {{id: string, text: string, onRetry?: (() => void) | null}} options with `onRetry`, a button to try again
 */
export function renderLoadStatus({ id, text, onRetry = null }) {
  const line = document.createElement('div');
  line.className = 'load-status';
  line.setAttribute('role', 'status');
  line.dataset.testid = `${id}-status`;
  line.append(text);
  if (onRetry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'analysis-link';
    button.dataset.testid = `${id}-retry`;
    button.textContent = t('scene.retry');
    button.addEventListener('click', onRetry);
    line.append(button);
  }
  return line;
}
