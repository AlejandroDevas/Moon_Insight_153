import { t } from '../i18n.js';

/**
 * The loading screen, written in index.html so it is there from the first paint. It is also where a failure to open the
 * page is told: it covers everything, while the rest of the interface may not exist yet.
 */
const part = (name) => document.getElementById(`splash${name}`);

/** Say what is being loaded. */
export function setSplashText(key) {
  const splash = part('');
  if (!splash) return;
  part('-text').textContent = t(key);
  part('-retry').hidden = true;
  part('-home').hidden = true;
  splash.querySelector('.splash-bar').hidden = false;
}

/** Say what went wrong and wait for the visitor to ask for another attempt. `homeUrl` offers the start screen too. */
export function askToRetry(key, homeUrl = null) {
  const retry = part('-retry');
  if (!retry) return new Promise(() => {});
  part('-text').textContent = t(key);
  part('').querySelector('.splash-bar').hidden = true;
  retry.textContent = t('scene.retry');
  retry.hidden = false;
  const home = part('-home');
  home.hidden = !homeUrl;
  if (homeUrl) {
    home.href = homeUrl;
    home.textContent = t('app.otherSite');
  }
  return new Promise((resolve) => retry.addEventListener('click', resolve, { once: true }));
}

export function hideSplash() {
  const splash = part('');
  if (!splash) return;
  splash.classList.add('splash-out');
  setTimeout(() => splash.remove(), 400);
}
