import { describe, expect, it } from 'vitest';
import {
  clearSave,
  loadActiveSlot,
  loadGame,
  readSlot,
  saveActiveSlot,
  saveGame,
  summarizeCareer,
} from '../src/engine/storage';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import type { GameState } from '../src/types/game';
import { SAVE_KEY, advanceTo, secureCareer, storeOldSave } from './helpers';

/** What each release added to the save, oldest first. Add a line when a release adds more. */
const ADDED_FIELDS: Array<Array<keyof GameState>> = [
  ['boardStatus'],
  ['league'],
  ['candidates'],
  ['donors', 'outreach', 'complianceEvents'],
  ['followUps'],
  ['legacy'],
];

describe('saves', () => {
  it('load exactly as they were saved', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'regular-season', 5);
    saveGame(state, 1);
    expect(loadGame(1)).toEqual(JSON.parse(JSON.stringify(state)));
    clearSave(1);
    expect(loadGame(1)).toBeNull();
  });

  it('start fresh when the save is damaged', () => {
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(loadGame(1)).toBeNull();
  });

  it.each(ADDED_FIELDS.map((added, i) => ({ first: added[0], missing: ADDED_FIELDS.slice(i).flat() })))(
    'from before "$first" existed still load and play on',
    ({ missing }) => {
      const state = advanceTo(secureCareer('gulf-coastal'), 'regular-season', 8);
      storeOldSave(state, missing);
      const loaded = loadGame(1)!;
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
    expect(loadGame(1)!.school.headCoach.contractYearsRemaining).toBe(1);
  });

  it('are not billed twice for a year that was already closed', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'postseason');
    state.inbox = [];
    state.history = [
      { ...advanceTo(state, 'coaching-carousel').history[0], year: state.clock.year },
    ];
    storeOldSave(state, ['league', 'postseason', 'candidates']);
    let loaded = loadGame(1)!;
    const cash = loaded.school.financials.cashOnHand;
    while (loaded.clock.phase === 'postseason') loaded = advanceWeek(loaded);
    expect(loaded.history).toHaveLength(1);
    expect(loaded.school.financials.cashOnHand).toBe(cash);
  });
});

describe('save slots', () => {
  it('show a career from before slots in slot 1', () => {
    const state = advanceTo(secureCareer('gulf-coastal'), 'regular-season', 4);
    storeOldSave(state, ADDED_FIELDS.flat());
    expect(loadActiveSlot()).toBe(1);
    expect(readSlot(1)).toMatchObject({
      status: 'career',
      career: { schoolName: `${state.school.name} ${state.school.mascot}`, clock: state.clock },
    });
    expect(readSlot(2).status).toBe('empty');
    expect(readSlot(3).status).toBe('empty');
  });

  it('keep careers apart', () => {
    saveGame(createInitialGameState('cascadia-state'), 1);
    saveGame(createInitialGameState('gulf-coastal'), 2);
    saveGame(createInitialGameState('high-plains-u'), 3);
    clearSave(2);
    expect(loadGame(1)!.school.id).toBe('cascadia-state');
    expect(loadGame(2)).toBeNull();
    expect(loadGame(3)!.school.id).toBe('high-plains-u');
  });

  it('are never overwritten by a game with no school chosen', () => {
    saveGame(createInitialGameState('gulf-coastal'), 1);
    saveGame(createInitialGameState(), 1);
    expect(loadGame(1)!.school.id).toBe('gulf-coastal');
  });

  it('report a damaged save instead of calling the slot empty', () => {
    localStorage.setItem(SAVE_KEY, '{not json');
    expect(readSlot(1).status).toBe('unreadable');
  });

  it('remember the last slot played, and ignore a bad value', () => {
    saveActiveSlot(3);
    expect(loadActiveSlot()).toBe(3);
    localStorage.setItem('cfb-ad-simulator-active-slot', '9');
    expect(loadActiveSlot()).toBe(1);
  });

  it('count each season once in the career record', () => {
    let state = secureCareer('cascadia-state');
    state = advanceTo(state, 'postseason');
    const midYear = summarizeCareer(state);
    expect(midYear.wins + midYear.losses).toBe(12);
    state = advanceTo(state, 'coaching-carousel');
    expect(summarizeCareer(state)).toMatchObject({
      wins: state.history[0].wins,
      losses: state.history[0].losses,
    });
    state = advanceTo(state, 'offseason');
    expect(summarizeCareer(state).wins).toBe(state.history[0].wins);
  });
});
