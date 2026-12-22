/**
 * On a phone, Back is how one leaves whatever covers the screen. Each panel that opens adds an entry to the
 * browser's history, so that going back closes it instead of leaving the page; a panel closed by its own button
 * takes its entry away again.
 * @param {{win?: Window}} [options]
 * @returns {{opened(id: string, close: () => void): void, closed(id: string): void, dispose(): void}}
 */
export function createBackToClose({ win = window } = {}) {
  const layers = []; // what is open, the last on top
  let ownSteps = 0; // steps back made here, whose popstate says nothing about the visitor

  function onPopState() {
    if (ownSteps > 0) {
      ownSteps -= 1;
      return;
    }
    layers.pop()?.close();
  }
  win.addEventListener('popstate', onPopState);

  return {
    opened(id, close) {
      try {
        win.history.pushState({ ...win.history.state, layer: id }, '');
      } catch {
        return; // some embedded browsers refuse: Back keeps its usual meaning
      }
      layers.push({ id, close });
    },
    closed(id) {
      const index = layers.findIndex((layer) => layer.id === id);
      if (index === -1) return; // Back closed it, or it was opened on a wide screen
      layers.splice(index, 1);
      ownSteps += 1;
      win.history.back();
    },
    dispose() {
      win.removeEventListener('popstate', onPopState);
    },
  };
}
