import { describe, expect, test } from 'vitest';
import { loadGame, read } from './gamePage.js';

/** Plays `seconds` on a screen that draws `hz` times a second, holding one key; `jitter` moves each frame by up to that many ms. */
function play({ hz, seconds = 1, jitter = 0 }) {
  const window = loadGame('?lang=es');
  window.requestAnimationFrame = () => 0; // the test gives the frames
  read(window, `game.started = true; game.introHelpTriggered = true; game.scene = 'surface'; monsters.length = 0; player.x = 300; player.y = 2300; keys['ArrowRight'] = true;`);
  const frame = (ms) => window.gameLoop(ms);
  frame(10_000);
  const from = read(window, 'player.x');
  const steps = [];
  for (let i = 1; i <= hz * seconds; i++) {
    const before = read(window, 'player.x');
    frame(10_000 + (i * 1000) / hz + (i % 2 ? jitter : -jitter));
    steps.push(Math.round((read(window, 'player.x') - before) / 4.2));
  }
  return { distance: read(window, 'player.x') - from, steps, window };
}

describe('the speed of the game', () => {
  test.each([30, 60, 90, 120, 144])('is the same on a screen of %i Hz', (hz) => {
    // 60 steps of 4.2 units a second: what the game was made for; one step of margin at the end
    expect(Math.abs(play({ hz }).distance - 60 * 4.2)).toBeLessThanOrEqual(4.2 + 0.01);
  });

  test('a 60 Hz screen moves once per frame, even when the frames are not quite even', () => {
    expect(new Set(play({ hz: 60, jitter: 0.6 }).steps)).toEqual(new Set([1]));
  });

  test('coming back after a long pause does not run all the time that went by', () => {
    const { window } = play({ hz: 60 });
    const before = read(window, 'player.x');
    window.gameLoop(500_000);
    expect(read(window, 'player.x') - before).toBeLessThanOrEqual(4.2 * 6 + 0.01);
  });
});
