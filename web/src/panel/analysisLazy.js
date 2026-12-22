import { t } from '../i18n.js';
import { showToast } from '../ui/toast.js';

const RELOADED_KEY = 'inside-moon-153.open-analysis';
const FAILED_MS = 5000;

const remember = (on) => {
  try {
    if (on) window.sessionStorage.setItem(RELOADED_KEY, '1');
    else window.sessionStorage.removeItem(RELOADED_KEY);
    return true;
  } catch {
    return false; // no storage: without the mark the page could reload forever, so it does not
  }
};
const reloaded = () => {
  try {
    return window.sessionStorage.getItem(RELOADED_KEY) !== null;
  } catch {
    return false;
  }
};
const defaultPageAnswers = () =>
  fetch(window.location.href, { cache: 'no-store' }).then(
    (response) => response.ok,
    () => false,
  );

/**
 * The Analysis window, loaded the first time it is opened. It is a large module that most visits
 * never use, so it stays out of the first download; the API is the one of `createAnalysis`.
 *
 * Browsers keep the page for some minutes. After a new version is published, a kept page asks for a file that is no
 * longer there: then the page reloads itself (the address holds the site and the date) and opens the window again.
 * @param {object} store
 * @param {Array<object>} siteList
 * @param {Map<string, object>} sites
 * @param {{load?: () => Promise<object>, reload?: () => void, pageAnswers?: () => Promise<boolean>, onOpenChange?: (open: boolean) => void}} [options]
 */
export function createLazyAnalysis(store, siteList, sites, {
  load = () => import('./analysis.js'),
  reload = () => window.location.reload(),
  pageAnswers = defaultPageAnswers,
  ...options
} = {}) {
  let window_ = null; // the real analysis, once loaded
  let loading = null;

  function ready() {
    loading ??= load().then(
      (module) => {
        window_ = module.createAnalysis(store, siteList, sites, options);
        return window_;
      },
      (error) => {
        loading = null; // the next try asks again
        throw error;
      },
    );
    return loading;
  }

  async function open() {
    const retry = reloaded();
    remember(false);
    let analysis;
    try {
      analysis = await ready();
    } catch {
      // the server answers, so what is missing is this version's file
      if (!retry && (await pageAnswers()) && remember(true)) reload();
      else showToast(t('analysis.openFailed'), FAILED_MS);
      return;
    }
    analysis.open();
  }

  return {
    /** Load the window if needed and open it. Resolves once it is open, or once the visitor knows why not. */
    open,
    /** After the reload described above, open the window the visitor had asked for. */
    resume: async () => {
      if (reloaded()) await open();
    },
    close: () => window_?.close(),
    isOpen: () => window_?.isOpen() ?? false,
    dispose() {
      window_?.dispose();
      window_ = null;
      loading = null;
    },
  };
}
