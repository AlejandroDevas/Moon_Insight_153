/**
 * On a phone, Back is how one leaves whatever covers the screen. The browser's history gets one entry for each thing
 * that is open, so that going back closes the last one instead of leaving the page; something closed by its own button
 * takes its entry away again. A step back asked for by the page takes a moment, so the entries are set right once
 * things settle: a menu that closes as it opens a panel simply hands its entry over.
 * @param {{win?: Window}} [options]
 * @returns {{opened(id: string, close: () => void): void, closed(id: string): void, dispose(): void}}
 */
export function createBackToClose({ win = window } = {}) {
  const layers = []; // what is open, the last on top
  let entries = 0; // the history entries added here
  let stepping = false; // the browser is taking entries away, and its popstate says nothing about the visitor
  let timer = null;

  function addEntries() {
    while (entries < layers.length) {
      try {
        win.history.pushState({ ...win.history.state, layer: layers[entries].id }, '');
      } catch {
        layers.length = entries; // some embedded browsers refuse: Back keeps its usual meaning
        return;
      }
      entries += 1;
    }
  }

  function settle() {
    timer = null;
    if (stepping) return;
    const extra = entries - layers.length;
    if (extra > 0) {
      stepping = true;
      entries = layers.length;
      win.history.go(-extra);
    } else addEntries();
  }

  function onPopState() {
    if (stepping) {
      stepping = false;
      settle();
      return;
    }
    if (entries === 0) return;
    entries -= 1;
    while (layers.length > entries) layers.pop().close();
  }
  win.addEventListener('popstate', onPopState);

  return {
    opened(id, close) {
      layers.push({ id, close });
      if (!stepping) addEntries();
    },
    closed(id) {
      const index = layers.findIndex((layer) => layer.id === id);
      if (index === -1) return; // Back closed it, or it was opened on a wide screen
      layers.splice(index, 1);
      timer ??= setTimeout(settle, 0);
    },
    dispose() {
      clearTimeout(timer);
      win.removeEventListener('popstate', onPopState);
    },
  };
}
