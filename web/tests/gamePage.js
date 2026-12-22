import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { afterEach } from 'vitest';

export const GAME_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'juego');
export const HTML = readFileSync(join(GAME_DIR, 'index.html'), 'utf8');

// a canvas context that accepts any call: the game draws every frame, jsdom has no canvas
const anyCall = () => new Proxy(function () {}, { get: (t, key) => (key === Symbol.toPrimitive ? () => 0 : anyCall()), apply: () => anyCall(), set: () => true });

const open = [];
/** Opens the game page; `touch` makes it believe the main pointer is a finger, and `saved` is what this browser kept from a game before. */
export function loadGame(query = '', { touch = false, saved = null } = {}) {
  const dom = new JSDOM(HTML, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url: `http://localhost/juego/index.html${query}`,
    beforeParse(window) {
      window.HTMLCanvasElement.prototype.getContext = () => anyCall();
      window.AudioContext = function () { return anyCall(); }; // jsdom has no sound either
      if (saved !== null) window.localStorage.setItem('inside-moon-153.game', saved);
      window.matchMedia = (media) => ({ media, matches: touch, addEventListener() {}, removeEventListener() {} });
    },
  });
  open.push(dom);
  return dom.window;
}
afterEach(() => {
  while (open.length) open.pop().window.close();
});

export const read = (window, expression) => window.eval(expression);

/** Every text the page has in its HTML, visible or waiting in a closed window. */
export function pageTexts(window) {
  const out = [];
  const walker = window.document.createTreeWalker(window.document.body, window.NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (['SCRIPT', 'STYLE', 'OPTION'].includes(node.parentElement?.tagName)) continue;
    const text = node.nodeValue.trim().replace(/\s+/g, ' ');
    if (/\p{L}/u.test(text)) out.push(text);
  }
  return out;
}
