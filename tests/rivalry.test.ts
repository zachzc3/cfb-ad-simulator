import { describe, expect, it } from 'vitest';
import { RIVALS } from '../src/data/conferences';
import { OPENING_YEAR, RIVALRIES } from '../src/data/rivalries';
import { STARTER_SCHOOLS } from '../src/data/schools';
import { gameWinChance } from '../src/engine/ratings';
import { rivalryEffects, rivalrySeries } from '../src/engine/rivalry';
import {
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
  generateSchedule,
  resolveInboxChoice,
} from '../src/engine/state';
import type { GameState, ScheduledGame } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

const rivalryGame = (state: GameState): ScheduledGame =>
  state.schedule.find((game) => game.isRivalry)!;
const rivalryWeek = (id: string) => advanceTo(secureCareer(id), 'regular-season', 12);
const choose = (state: GameState, choiceId: string) =>
  resolveInboxChoice(state, findMessage(state, 'rivalry-week-')!.id, choiceId);

/** Plays the rivalry game until it ends this way. */
function playUntil(state: GameState, result: 'W' | 'L'): GameState {
  for (let i = 0; i < 2000; i++) {
    const next = advanceWeek(state);
    if (rivalryGame(next).result === result) return next;
  }
  throw new Error(`Never got a ${result}`);
}

describe('each rivalry', () => {
  it.each(SCHOOL_IDS)('at %s has a past that adds up', (id) => {
    const { firstYear, wins, losses, streak } = RIVALRIES[id];
    expect(wins + losses).toBe(OPENING_YEAR - firstYear);
    expect(streak).not.toBe(0);
    expect(createInitialGameState(id).clock.year).toBe(OPENING_YEAR);
    expect(rivalrySeries(createInitialGameState(id))).toMatchObject({
      opponent: RIVALS[id], wins, losses, streak, holdsTrophy: streak > 0, meetings: [],
    });
  });

  it('has its own trophy', () => {
    expect(new Set(Object.values(RIVALRIES).map(({ trophy }) => trophy)).size).toBe(SCHOOL_IDS.length);
  });

  it('switches home fields every year, with as many home games as before', () => {
    for (const school of STARTER_SCHOOLS) {
      const [first, second] = [2026, 2027].map((year) => generateSchedule(school, year));
      expect(first[11].isRivalry && second[11].isRivalry).toBe(true);
      expect(first[11].isHome).not.toBe(second[11].isHome);
      for (const schedule of [first, second]) {
        expect(schedule.filter(({ isHome }) => isHome)).toHaveLength(6);
      }
    }
  });
});

describe('the series', () => {
  it.each(SCHOOL_IDS)('at %s counts each game once as seasons pass', (id) => {
    let state = secureCareer(id);
    const past = RIVALRIES[id];
    let [wins, losses, streak] = [past.wins, past.losses, past.streak];
    for (let i = 0; i < 3 && !state.fired; i++) {
      state.school.stakeholders.boardConfidence = 100;
      state = advanceWeek(advanceTo(state, 'regular-season', 12));
      const won = rivalryGame(state).result === 'W';
      wins += Number(won);
      losses += Number(!won);
      streak = won ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1;
      const expected = { wins, losses, streak, holdsTrophy: won };
      expect(rivalrySeries(state)).toMatchObject(expected);
      state = advanceTo(state, 'coaching-carousel');
      expect(rivalrySeries(state)).toMatchObject(expected);
      if (state.fired) return;
      state = advanceTo(state, 'offseason');
      const series = rivalrySeries(state);
      expect(series).toMatchObject(expected);
      expect(series.meetings[0].score![0] > series.meetings[0].score![1]).toBe(won);
      expect(series.asDirector.wins + series.asDirector.losses).toBe(i + 1);
    }
  });

  it('goes on while you work somewhere else', () => {
    const state = createInitialGameState('peachtree-u');
    const season = advanceTo(secureCareer('peachtree-u'), 'coaching-carousel').history[0];
    state.clock.year = 2031;
    // Two years here, then two elsewhere, then back
    state.history = [2030, 2029, 2028, 2027, 2026].map((year) => ({
      ...season, year, beatRival: true, schoolName: year < 2028 ? season.schoolName : 'Cascadia State',
    }));
    const series = rivalrySeries(state);
    expect(series.meetings.map(({ isOurs }) => isOurs)).toEqual([false, false, false, true, true]);
    expect(series.asDirector).toEqual({ wins: 2, losses: 0 });
    expect(rivalrySeries(state)).toEqual(series);
  });

  it('leaves out seasons from before results were recorded', () => {
    const state = advanceTo(advanceTo(secureCareer('cascadia-state'), 'coaching-carousel'), 'offseason');
    delete state.history[0].beatRival;
    delete state.history[0].rivalScore;
    expect(rivalrySeries(state).meetings).toEqual([]);
    delete state.history[0].schoolName;
    state.history[0].beatRival = true;
    expect(rivalrySeries(state).meetings).toEqual([
      { year: 2026, won: true, score: undefined, isOurs: true },
    ]);
  });
});

describe('rivalry week', () => {
  it('asks for a decision before the game, once a year', () => {
    const early = advanceTo(secureCareer('erie-valley'), 'regular-season', 11);
    expect(findMessage(early, 'rivalry-week-')).toBeUndefined();
    const week = advanceWeek(early);
    const message = findMessage(week, 'rivalry-week-')!;
    expect(message.body).toContain('Lighthouse Lamp');
    expect(message.body).toContain(`${rivalryGame(week).winProbability}%`);
    const after = advanceTo(advanceWeek(week), 'coaching-carousel');
    expect(after.inbox.filter(({ id }) => id.startsWith('rivalry-week-'))).toHaveLength(1);
    expect(findMessage(after, 'rivalry-week-')!.expired).toBe(true);
  });

  it('going all in costs money and raises the odds as promised, even after other moves', () => {
    const week = rivalryWeek('wasatch-state');
    const before = rivalryGame(week).winProbability!;
    const push = findMessage(week, 'rivalry-week-')!.choices!.find(({ id }) => id === 'go-all-in')!;
    const next = choose(week, 'go-all-in');
    const after = rivalryGame(next).winProbability!;
    expect(after).toBeGreaterThan(before);
    expect(push.description).toContain(`from ${before}% to ${after}%`);
    expect(next.school.financials.cashOnHand).toBe(
      week.school.financials.cashOnHand + push.effects.cashOnHand!
    );
    const later = allocateCashToNil(next, 100_000);
    expect(rivalryGame(later).winProbability).toBe(gameWinChance(later.school, rivalryGame(later)));
    expect(rivalryGame(advanceWeek(later)).winProbability).toBe(rivalryGame(later).winProbability);
  });

  it('a bet pays off with a win and costs with a loss', () => {
    const start = rivalryWeek('high-plains-u');
    start.school.stakeholders.mediaReputation = 50;
    const week = choose(start, 'make-a-bet');
    expect(week.school.stakeholders).toEqual(start.school.stakeholders);
    // An ordinary win adds 2
    expect(playUntil(week, 'W').school.stakeholders.mediaReputation).toBe(50 + 2 + 4);
    expect(playUntil(week, 'L').school.stakeholders.mediaReputation).toBe(50 - 5);
  });

  it('matters more when the trophy changes hands', () => {
    const game = rivalryGame(rivalryWeek('peachtree-u'));
    const effects = (result: 'W' | 'L', held: boolean) => rivalryEffects({ ...game, result }, held);
    expect(effects('W', true)).toEqual({});
    expect(effects('L', false)).toEqual({});
    expect(effects('W', false).fanMorale).toBeGreaterThan(0);
    expect(effects('L', true).fanMorale).toBeLessThan(0);
  });

  it('gets a headline that says who has the trophy now', () => {
    for (const id of ['peachtree-u', 'badlands-tech']) {
      const week = rivalryWeek(id);
      const held = rivalrySeries(week).holdsTrophy;
      for (const result of ['W', 'L'] as const) {
        const next = playUntil(week, result);
        const { headline, story } = rivalryGame(next).recap!;
        const kept = held === (result === 'W');
        expect(headline).toContain(RIVALRIES[id].trophy);
        expect(headline).toMatch(kept ? /keeps|stays/ : /wins back|comes home|takes|gives up/);
        expect(story).toMatch(/all-time|tied/);
        expect(next.log.some((entry) => entry.includes(RIVALRIES[id].trophy))).toBe(!kept);
      }
    }
  });
});
