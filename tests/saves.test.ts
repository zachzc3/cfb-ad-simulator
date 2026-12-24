import { describe, expect, it } from 'vitest';
import { clearSave, loadGame, saveGame } from '../src/engine/storage';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import type { GameState } from '../src/types/game';
import { SAVE_KEY, advanceTo, secureCareer, storeOldSave } from './helpers';

/** What each release added to the save, oldest first. Add a line when a release adds more. */
const ADDED_FIELDS: Array<Array<keyof GameState>> = [
  ['boardStatus'],
  ['league'],
  ['candidates'],
  ['donors', 'outreach', 'complianceEvents'],
];

describe('saves', () => {
  it('load exactly as they were saved', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'regular-season', 5);
    saveGame(state);
    expect(loadGame()).toEqual(JSON.parse(JSON.stringify(state)));
    clearSave();
    expect(loadGame()).toBeNull();
  });

  it('start fresh when the save is damaged', () => {
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(loadGame()).toBeNull();
  });

  it.each(ADDED_FIELDS.map((added, i) => ({ first: added[0], missing: ADDED_FIELDS.slice(i).flat() })))(
    'from before "$first" existed still load and play on',
    ({ missing }) => {
      const state = advanceTo(secureCareer('gulf-coastal'), 'regular-season', 8);
      storeOldSave(state, missing);
      const loaded = loadGame()!;
      for (const field of missing) expect(loaded[field]).toBeDefined();
      expect(loaded.school.name).toBe(state.school.name);
      const next = advanceTo(loaded, 'coaching-carousel');
      expect(next.league.every((team) => team.wins + team.losses === 12)).toBe(true);
    }
  );

  it('give a coach with an expired contract one final year', () => {
    const state = createInitialGameState('empire-state-u');
    state.school.headCoach.contractYearsRemaining = 0;
    storeOldSave(state, ['candidates']);
    expect(loadGame()!.school.headCoach.contractYearsRemaining).toBe(1);
  });

  it('are not billed twice for a year that was already closed', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'postseason');
    state.inbox = [];
    state.history = [
      { ...advanceTo(state, 'coaching-carousel').history[0], year: state.clock.year },
    ];
    storeOldSave(state, ['league', 'postseason', 'candidates']);
    let loaded = loadGame()!;
    const cash = loaded.school.financials.cashOnHand;
    while (loaded.clock.phase === 'postseason') loaded = advanceWeek(loaded);
    expect(loaded.history).toHaveLength(1);
    expect(loaded.school.financials.cashOnHand).toBe(cash);
  });
});
