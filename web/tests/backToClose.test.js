import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createBackToClose } from '../src/ui/backToClose.js';

let win;
/** The browser goes back one entry: its popstate event. */
const goBack = () => win.handler();

beforeEach(() => {
  win = {
    handler: null,
    addEventListener: (_, fn) => (win.handler = fn),
    removeEventListener: () => (win.handler = null),
    history: { state: null, pushState: vi.fn(), back: vi.fn() },
  };
});

describe('the Back button closes what is open', () => {
  test('opening adds a history entry, and going back closes it without leaving the page', () => {
    const back = createBackToClose({ win });
    const close = vi.fn();
    back.opened('planner', close);
    expect(win.history.pushState).toHaveBeenCalledTimes(1);
    goBack();
    expect(close).toHaveBeenCalledTimes(1);
    back.closed('planner'); // the planner reports that it closed: there is nothing left to undo
    expect(win.history.back).not.toHaveBeenCalled();
  });

  test('closing with its own button takes the entry away, and that step back closes nothing else', () => {
    const back = createBackToClose({ win });
    const closePlanner = vi.fn();
    const closeAnalysis = vi.fn();
    back.opened('planner', closePlanner);
    back.opened('analysis', closeAnalysis);
    back.closed('analysis');
    expect(win.history.back).toHaveBeenCalledTimes(1);
    goBack();
    expect(closePlanner).not.toHaveBeenCalled();
    goBack();
    expect(closePlanner).toHaveBeenCalledTimes(1);
    expect(closeAnalysis).not.toHaveBeenCalled();
  });

  test('what was never registered (opened on a wide screen) touches no history', () => {
    const back = createBackToClose({ win });
    back.closed('planner');
    expect(win.history.back).not.toHaveBeenCalled();
    goBack(); // nothing open: nothing to do
  });

  test('a browser that refuses pushState does not break opening', () => {
    win.history.pushState = () => {
      throw new Error('refused');
    };
    const back = createBackToClose({ win });
    expect(() => back.opened('planner', () => {})).not.toThrow();
    back.closed('planner');
    expect(win.history.back).not.toHaveBeenCalled();
  });
});
