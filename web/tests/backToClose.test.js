import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createBackToClose } from '../src/ui/backToClose.js';

let win;
let entries; // how many entries of ours the browser's history holds
/** The visitor presses Back: one entry less, and its popstate event. */
const goBack = () => {
  entries -= 1;
  win.handler();
};
/** A step back asked for by the page is not immediate: the browser does it, and says so, a moment later. */
const settle = () => vi.runAllTimers();

beforeEach(() => {
  vi.useFakeTimers();
  entries = 0;
  win = {
    handler: null,
    addEventListener: (_, fn) => (win.handler = fn),
    removeEventListener: () => (win.handler = null),
    history: {
      state: null,
      pushState: vi.fn(() => (entries += 1)),
      go: vi.fn((n) =>
        setTimeout(() => {
          entries += n;
          win.handler?.();
        }, 5),
      ),
    },
  };
});
afterEach(() => vi.useRealTimers());

describe('the Back button closes what is open', () => {
  test('opening adds a history entry, and going back closes it without leaving the page', () => {
    const back = createBackToClose({ win });
    const close = vi.fn(() => back.closed('planner')); // the planner reports that it closed: there is nothing left to undo
    back.opened('planner', close);
    expect(entries).toBe(1);
    goBack();
    expect(close).toHaveBeenCalledTimes(1);
    settle();
    expect(win.history.go).not.toHaveBeenCalled();
  });

  test('closing with its own button takes the entry away, and that step back closes nothing else', () => {
    const back = createBackToClose({ win });
    const closePlanner = vi.fn();
    const closeAnalysis = vi.fn();
    back.opened('planner', closePlanner);
    back.opened('analysis', closeAnalysis);
    back.closed('analysis');
    settle();
    expect(entries).toBe(1);
    expect(closePlanner).not.toHaveBeenCalled();
    goBack();
    expect(closePlanner).toHaveBeenCalledTimes(1);
    expect(closeAnalysis).not.toHaveBeenCalled();
  });

  test('a menu that closes as it opens a panel hands its entry over, whichever comes first', () => {
    for (const order of ['open first', 'close first']) {
      const back = createBackToClose({ win });
      const closeMenu = vi.fn();
      const closePlanner = vi.fn();
      back.opened('menu', closeMenu);
      if (order === 'close first') back.closed('menu');
      back.opened('planner', closePlanner);
      if (order === 'open first') back.closed('menu');
      settle();
      expect(entries).toBe(1);
      goBack();
      expect(closePlanner).toHaveBeenCalledTimes(1);
      expect(closeMenu).not.toHaveBeenCalled();
      expect(entries).toBe(0);
      back.dispose();
    }
  });

  test('something opened while the browser is still stepping back gets its entry afterwards', () => {
    const back = createBackToClose({ win });
    const closeSettings = vi.fn();
    back.opened('menu', () => {});
    back.closed('menu');
    vi.advanceTimersByTime(1); // the step back is under way
    expect(win.history.go).toHaveBeenCalledTimes(1);
    back.opened('settings', closeSettings);
    settle();
    expect(entries).toBe(1);
    expect(closeSettings).not.toHaveBeenCalled();
    goBack();
    expect(closeSettings).toHaveBeenCalledTimes(1);
  });

  test('what was never registered (opened on a wide screen) touches no history', () => {
    const back = createBackToClose({ win });
    back.closed('planner');
    settle();
    expect(win.history.go).not.toHaveBeenCalled();
    win.handler(); // nothing open: nothing to do
  });

  test('a browser that refuses pushState does not break opening', () => {
    win.history.pushState = () => {
      throw new Error('refused');
    };
    const back = createBackToClose({ win });
    expect(() => back.opened('planner', () => {})).not.toThrow();
    back.closed('planner');
    settle();
    expect(win.history.go).not.toHaveBeenCalled();
  });
});
