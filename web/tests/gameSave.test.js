import { describe, expect, test } from 'vitest';
import { loadGame, read } from './gamePage.js';

const KEY = 'inside-moon-153.game';
const byId = (window, id) => window.document.getElementById(id);
const hidden = (window, id) => byId(window, id).classList.contains('hidden');
const kept = (window) => window.localStorage.getItem(KEY);
const leave = (window) => window.dispatchEvent(new window.Event('pagehide'));

/** A game with two missions done, some shopping and a third mission on its way. */
function playSome() {
  const window = loadGame('?lang=es');
  byId(window, 'btnSkipStory').click();
  read(window, `
    game.introHelpTriggered = true;
    openDialogueModal(npcs[0]); document.getElementById('btnAcceptMission').click(); completeMission(npcs[0]);
    game.earthVisible = true;
    openDialogueModal(npcs[1]); document.getElementById('btnAcceptMission').click(); completeMission(npcs[1]);
    game.points = 1000;
    for (const id of ['boots', 'thermal']) { const item = shopCatalog.find((i) => i.id === id); game.points -= item.cost; item.buy(); }
    inspectResearchNode(researchNodes[1]); document.getElementById('btnClaimResearch').click();
    player.lives = 2;
    game.lunarTime = 40; updateOrbitalParameters();
    openDialogueModal(npcs[2]); document.getElementById('btnAcceptMission').click();
  `);
  return window;
}

describe('the game keeps the progress', () => {
  test('coming back offers to go on, and everything earned is there', () => {
    const first = playSome();
    leave(first);
    const points = read(first, 'game.points');

    const window = loadGame('?lang=es', { saved: kept(first) });
    expect(hidden(window, 'savedGame')).toBe(false);
    expect(hidden(window, 'storyIntro')).toBe(true);
    expect(byId(window, 'savedGameSummary').textContent).toBe(`2 / 5 misiones · ${points} puntos`);
    byId(window, 'btnResumeGame').click();

    expect(hidden(window, 'storyScreen')).toBe(true);
    expect(read(window, '[...game.completedMissions]')).toEqual(read(first, '[...game.completedMissions]'));
    expect(read(window, 'game.points')).toBe(points);
    expect(read(window, 'game.activeMissionId')).toBe(read(first, 'npcs[2].missionId'));
    expect(read(window, 'player.speed')).toBe(6);
    expect(read(window, '[player.lives, player.maxLives]')).toEqual([2, 4]);
    expect(read(window, 'game.hasThermalSuit && game.hasPhotonicPistol && !game.hasScannerUpgrade')).toBe(true);
    expect(read(window, 'researchNodes.map((n) => n.claimed)')).toEqual([false, true, false]);
    expect(byId(window, 'timeSlider').value).toBe('40');
    expect(read(window, 'game.scene')).toBe('ship');

    // and the screen says so
    for (const id of ['btnOpenRadio']) expect(hidden(window, id)).toBe(false);
    expect(byId(window, 'hudMissionsCount').textContent).toBe('2 / 5');
    expect(byId(window, 'hudPoints').textContent).toBe(String(points));
    expect(byId(window, 'weaponBadge').textContent).toBe(byId(first, 'weaponBadge').textContent);
    expect(byId(window, 'objectiveText').textContent).toBe(byId(first, 'objectiveText').textContent);
  });

  test('between two missions it says who to talk to next', () => {
    const first = playSome();
    read(first, 'completeMission(npcs[2])');
    const window = loadGame('?lang=es', { saved: kept(first) });
    byId(window, 'btnResumeGame').click();
    expect(byId(window, 'objectiveText').textContent).toBe(byId(first, 'objectiveText').textContent);
    expect(byId(window, 'objectiveText').textContent).toMatch(/Paso 4\/5/);
  });

  test('a phone that closes the page without warning keeps it too', () => {
    const first = loadGame('?lang=es');
    byId(first, 'btnSkipStory').click();
    read(first, `openDialogueModal(npcs[0]); document.getElementById('btnAcceptMission').click(); completeMission(npcs[0]);`);
    expect(JSON.parse(kept(first)).missions).toHaveLength(1); // no pagehide here
  });

  test('the greeting of the commander is not repeated', async () => {
    const window = loadGame('?lang=es', { saved: kept(playSome()) });
    byId(window, 'btnResumeGame').click();
    await new Promise((done) => setTimeout(done, 800));
    expect(hidden(window, 'dialogueModal')).toBe(true);
  });

  test('losing the last heart and leaving brings the astronaut back with all of them', () => {
    const first = playSome();
    read(first, 'player.lives = 0; updateHUD()');
    const window = loadGame('?lang=es', { saved: kept(first) });
    byId(window, 'btnResumeGame').click();
    expect(read(window, 'player.lives')).toBe(4);
  });

  test('works in the other language, own coordinates included', () => {
    const first = playSome();
    byId(first, 'customLatInput').value = '-85';
    byId(first, 'customLonInput').value = '30';
    byId(first, 'btnApplyCoords').click();
    leave(first);
    const window = loadGame('?lang=en', { saved: kept(first) });
    expect(byId(window, 'savedGameSummary').textContent).toMatch(/^2 \/ 5 missions · \d+ points$/);
    byId(window, 'btnResumeGame').click();
    expect(read(window, 'lunarLandingSites[game.activeSiteKey].lat')).toBe(-85);
    expect(read(window, 'lunarLandingSites.custom.name')).not.toMatch(/Personalizadas/);
  });
});

describe('starting again', () => {
  test('shows the story, and the old game is only replaced on entering the ship', () => {
    const saved = kept(playSome());
    const window = loadGame('?lang=es', { saved });
    byId(window, 'btnNewGame').click();
    expect(hidden(window, 'savedGame')).toBe(true);
    expect(hidden(window, 'storyIntro')).toBe(false);
    leave(window);
    expect(kept(window)).toBe(saved);
    byId(window, 'btnSkipStory').click();
    leave(window);
    expect(kept(window)).toBeNull(); // nothing done yet: nothing to go on with
    expect(read(window, '[game.points, game.completedMissions.size]')).toEqual([0, 0]);
  });

  test('playing again after winning does not bring the finished game back', () => {
    const window = playSome();
    byId(window, 'btnRestartFullGame').click(); // reloads the page, which says goodbye first
    leave(window);
    expect(kept(window)).toBeNull();
  });
});

describe('without anything to go on with', () => {
  test('a first visit starts with the story, as always', () => {
    const window = loadGame('?lang=es');
    expect(hidden(window, 'savedGame')).toBe(true);
    expect(hidden(window, 'storyIntro')).toBe(false);
  });

  test.each(['not json', 'null', '{}', '[]', '{"v":1,"missions":"x","points":"many"}', '{"v":99,"missions":["m1_solar"],"points":10}'])('a save that makes no sense is ignored: %s', (saved) => {
    const window = loadGame('?lang=es', { saved });
    expect(hidden(window, 'savedGame')).toBe(true);
    byId(window, 'btnSkipStory').click();
    expect(read(window, 'game.started')).toBe(true);
  });

  test('a browser that keeps nothing still plays', () => {
    const window = loadGame('?lang=es');
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
    byId(window, 'btnSkipStory').click();
    read(window, `openDialogueModal(npcs[0]); document.getElementById('btnAcceptMission').click(); completeMission(npcs[0]);`);
    leave(window);
    expect(read(window, 'game.completedMissions.size')).toBe(1);
  });
});
