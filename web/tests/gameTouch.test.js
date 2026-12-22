import { describe, expect, test } from 'vitest';
import { HTML, loadGame, pageTexts, read } from './gamePage.js';

const phone = (query = '?lang=es') => loadGame(query, { touch: true });
const KEYS = /\[(?:E|R|C|ESC|Shift|Space|Espacio|E ENTER|E ENTRAR|E TO ENTER|Espacio \/ Clic|Space \/ Click)\]|WASD|presiona|\bpress\b|[Ff]lechas|[Aa]rrow keys|[Cc]lic\b/;

const pointer = (window, target, type, init = {}) => {
  const event = new window.Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { pointerId: 1, pointerType: 'touch', clientX: 0, clientY: 0, ...init });
  target.dispatchEvent(event);
};
const held = (window) => read(window, "['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].filter((k) => keys[k])");
/** The pad drawn at 0,0 with 140 px a side. */
function pad(window) {
  const node = window.document.getElementById('dpad');
  node.getBoundingClientRect = () => ({ left: 0, top: 0, width: 140, height: 140, right: 140, bottom: 140 });
  return node;
}

describe('name and zoom', () => {
  test('the game has its own name, with no other brand of games', () => {
    expect(loadGame('?lang=es').document.title).toBe('Misión Rescate Lunar: Polo Sur');
    expect(HTML).not.toMatch(/roblox/i);
  });

  test('the page can be zoomed with two fingers', () => {
    const viewport = loadGame().document.querySelector('meta[name="viewport"]').content;
    expect(viewport).not.toMatch(/user-scalable|maximum-scale/);
  });
});

describe('words for fingers', () => {
  test.each(['es', 'en'])('on a touch screen no text talks about keys or the mouse (%s)', (lang) => {
    const window = phone(`?lang=${lang}`);
    const titles = [...window.document.querySelectorAll('[title]')].map((n) => n.title);
    const talks = read(window, 'npcs.flatMap((n) => [n.introDialogue, n.activeDialogue, n.doneDialogue]).map(forFingers)');
    const said = [...HTML.matchAll(/\btr\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)]
      .map((m) => (m[1] ?? m[2]).replace(/\\'/g, "'"))
      .map((key) => read(window, `tr(${JSON.stringify(key)})`));
    expect([...pageTexts(window), ...titles, ...talks, ...said].filter((text) => KEYS.test(text))).toEqual([]);
  });

  test('the sentences name the button to tap', () => {
    const es = phone();
    expect(read(es, 'tr("Acércate al Rover Lunar dorado para subirte con [R]")')).toBe('Acércate al Rover Lunar dorado y toca «Rover» para subirte');
    expect(read(es, 'forFingers(npcs[0].activeDialogue)')).toContain('toca «Hablar / Usar» cerca de él');
    const en = phone('?lang=en');
    expect(read(en, 'forFingers(npcs[0].activeDialogue)')).toContain('tap “Talk / Use” next to it');
  });

  test('removing a key leaves no loose space before a comma', () => {
    const route = phone().document.querySelector('[data-i18n-html="victory-route"]').textContent;
    expect(route).toContain('Sal de la nave, sigue');
  });

  test('with a keyboard the keys are still explained', () => {
    const window = loadGame('?lang=es');
    expect(read(window, 'tr("🚙 Rover Lunar [R]")')).toBe('🚙 Rover Lunar [R]');
    expect(window.document.getElementById('btnCloseShop').textContent).toContain('[ESC]');
    expect(window.document.body.classList.contains('touch')).toBe(false);
  });

  test('a first touch on a computer with a touch screen turns the touch controls on', () => {
    const window = loadGame('?lang=es');
    pointer(window, window.document.body, 'pointerdown', { pointerType: 'mouse' });
    expect(window.document.body.classList.contains('touch')).toBe(false);
    pointer(window, window.document.body, 'pointerdown');
    expect(window.document.body.classList.contains('touch')).toBe(true);
    expect(window.document.getElementById('btnCloseShop').textContent).not.toContain('[ESC]');
  });

  test('no text painted on the canvas skips the translator or the touch wording', () => {
    const raw = [...HTML.matchAll(/fillText\((.*)$/gm)].map((m) => m[1]).filter((call) => call.includes('[') && !/^(?:tr|forFingers)\(/.test(call));
    expect(raw).toEqual([]);
  });
});

describe('the direction pad', () => {
  test('goes in eight directions and follows the finger as it slides', () => {
    const window = phone();
    const node = pad(window);
    pointer(window, node, 'pointerdown', { clientX: 130, clientY: 70 });
    expect(held(window)).toEqual(['ArrowRight']);
    pointer(window, node, 'pointermove', { clientX: 120, clientY: 20 });
    expect(held(window)).toEqual(['ArrowUp', 'ArrowRight']);
    pointer(window, node, 'pointermove', { clientX: 70, clientY: 135 });
    expect(held(window)).toEqual(['ArrowDown']);
    pointer(window, node, 'pointermove', { clientX: 72, clientY: 69 });
    expect(held(window)).toEqual([]);
  });

  test.each(['pointerup', 'pointercancel', 'lostpointercapture'])('stops on %s', (type) => {
    const window = phone();
    const node = pad(window);
    pointer(window, node, 'pointerdown', { clientX: 5, clientY: 70 });
    expect(held(window)).toEqual(['ArrowLeft']);
    pointer(window, node, type);
    expect(held(window)).toEqual([]);
  });

  test('a second finger does not take over the pad', () => {
    const window = phone();
    const node = pad(window);
    pointer(window, node, 'pointerdown', { clientX: 5, clientY: 70 });
    pointer(window, node, 'pointerdown', { clientX: 135, clientY: 70, pointerId: 2 });
    expect(held(window)).toEqual(['ArrowLeft']);
    pointer(window, node, 'pointerup', { pointerId: 2 });
    expect(held(window)).toEqual(['ArrowLeft']);
  });

  test('nothing stays pressed when a window opens or the page loses the focus', () => {
    const window = phone();
    read(window, "keys['KeyW'] = true; openShopModal()");
    expect(read(window, "!!keys['KeyW']")).toBe(false);
    read(window, "keys['KeyW'] = true");
    window.dispatchEvent(new window.Event('blur'));
    expect(read(window, "!!keys['KeyW']")).toBe(false);
  });
});

describe('the action buttons', () => {
  const surface = (window) => read(window, "game.started = true; game.paused = false; switchScene('surface'); game.hasPhotonicPistol = true; monsters.forEach((m) => { m.hp = 0; });");

  test('Fire aims at the nearest monster', () => {
    const window = phone();
    surface(window);
    read(window, 'Object.assign(monsters[0], { hp: 50, x: player.x - 200, y: player.y }); Object.assign(monsters[1], { hp: 50, x: player.x, y: player.y + 300 });');
    window.document.getElementById('btnMobilePulse').click();
    expect(read(window, 'projectiles[0].vx')).toBeLessThan(-12.9);
    expect(read(window, 'player.facing')).toBe(-1);
  });

  test('with no monster near, Fire shoots the way the astronaut walks', () => {
    const window = phone();
    surface(window);
    read(window, "keys['ArrowUp'] = true; update(); keys['ArrowUp'] = false;");
    window.document.getElementById('btnMobilePulse').click();
    expect(read(window, 'projectiles[0].vy')).toBeCloseTo(-13);
  });

  test('Rover and Fire are offered only outside the lander', () => {
    const window = phone();
    expect(window.document.body.classList.contains('in-ship')).toBe(true);
    surface(window);
    expect(window.document.body.classList.contains('in-ship')).toBe(false);
    read(window, "switchScene('ship')");
    expect(window.document.body.classList.contains('in-ship')).toBe(true);
  });

  test('and they go away again when the rescue brings the player back to the lander', () => {
    const window = phone();
    surface(window);
    window.document.getElementById('btnRespawn').click();
    expect(read(window, 'game.scene')).toBe('ship');
    expect(window.document.body.classList.contains('in-ship')).toBe(true);
  });
});

describe('Talk / Use inside the lander', () => {
  const use = (window, x, y) => {
    read(window, `game.started = true; game.paused = false; player.x = ${x}; player.y = ${y}; handleInteraction()`);
    return { map: !window.document.getElementById('sitePlannerModal').classList.contains('hidden'), talksTo: read(window, 'selectedNpc && selectedNpc.id') };
  };

  test('people come before the map table when both are within reach', () => {
    // on the way from the hatch to Valeria (570, 265) the player steps on the table (570, 372)
    expect(use(phone(), 570, 325)).toEqual({ map: false, talksTo: 'valeria' });
  });

  test('opens the map at the table', () => {
    expect(use(phone(), 570, 400)).toEqual({ map: true, talksTo: null });
  });

  test('leaves the lander at the hatch', () => {
    const window = phone();
    use(window, 570, 540);
    expect(read(window, 'game.scene')).toBe('surface');
  });
});

describe('what the screen shows', () => {
  test('the objective is part of the top panel, so it cannot cover its buttons', () => {
    const { document } = phone();
    expect(document.getElementById('hudTop').contains(document.getElementById('objectiveBanner'))).toBe(true);
    expect(document.getElementById('objectiveBanner').className).not.toMatch(/\bfixed\b/);
  });

  test('a phone sees the whole crew inside the lander', () => {
    const window = phone();
    for (const width of [360, 375, 414]) {
      const zoom = read(window, `zoomFor(${width})`);
      const middle = read(window, 'SHIP_BOUNDS.x + SHIP_BOUNDS.w / 2');
      const xs = read(window, 'npcs.map((n) => n.x)');
      const half = width / zoom / 2;
      expect(Math.min(...xs) - 40).toBeGreaterThanOrEqual(middle - half);
      expect(Math.max(...xs) + 40).toBeLessThanOrEqual(middle + half);
    }
  });

  test('texts painted on the canvas never go under 12 px on the screen', () => {
    const window = phone();
    const zoom = read(window, 'view.zoom = 0.75');
    expect(read(window, 'parseFloat(labelFont(10).split(" ")[1])') * zoom).toBeGreaterThanOrEqual(12);
  });

  test('a computer keeps its view: no zoom, player in the middle', () => {
    expect(read(loadGame(), 'zoomFor(1440)')).toBe(1);
    expect(read(loadGame(), 'zoomFor(500)')).toBe(1);
  });

  test('a tap lands on the same place of the Moon that is drawn under the finger', () => {
    const window = phone();
    read(window, 'view.zoom = 0.5; camera.x = 100; camera.y = 200;');
    expect(read(window, 'toWorld({ clientX: 50, clientY: 30 })')).toEqual({ x: 200, y: 260 });
  });
});
