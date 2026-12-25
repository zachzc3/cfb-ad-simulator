import { describe, expect, it } from 'vitest';
import {
  GOAL_REWARD,
  availableGoals,
  chooseGoal,
  closeSeasonLegacy,
  goalStatus,
  reviewLegacy,
} from '../src/engine/legacy';
import {
  acceptJobOffer,
  advanceWeek,
  createInitialGameState,
} from '../src/engine/state';
import { loadGame, saveGame } from '../src/engine/storage';
import type { GameState, SeasonSummary } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

/** A career with these finished seasons, given oldest first. */
function careerWith(schoolId: string, seasons: Array<Partial<SeasonSummary>>): GameState {
  const state = createInitialGameState(schoolId);
  state.history = seasons
    .map((season, index) => ({
      year: 2026 + index,
      schoolName: state.school.name,
      wins: 7,
      losses: 5,
      confWins: 4,
      confLosses: 4,
      expectationWins: 8,
      bowlEligible: true,
      coachName: 'Pat Doe',
      netCashChange: 0,
      postseasonResult: 'No bowl',
      ...season,
    }))
    .reverse();
  state.clock.year = 2026 + seasons.length;
  return state;
}

const milestoneYear = (state: GameState, id: string) =>
  reviewLegacy(state).milestones.find((milestone) => milestone.id === id)!.year;

describe('trophies', () => {
  it('come from the postseason results in the history', () => {
    const { trophies } = reviewLegacy(
      careerWith('empire-state-u', [
        { postseasonResult: 'Lost conference title game · Won Frontier Bowl' },
        { postseasonResult: 'GLC champions · National champions' },
        { postseasonResult: 'GLC champions · Lost playoff final' },
        { postseasonResult: 'Lost Frontier Bowl' },
        { postseasonResult: undefined },
      ])
    );
    expect(trophies.map(({ year, label }) => `${year} ${label}`)).toEqual([
      '2028 GLC Championship',
      '2027 National Championship',
      '2027 GLC Championship',
      '2026 Frontier Bowl',
    ]);
  });

  it('match what the postseason really awarded', () => {
    for (let i = 0; i < 40; i++) {
      const state = advanceTo(secureCareer(SCHOOL_IDS[i % SCHOOL_IDS.length]), 'coaching-carousel');
      const { titleGame, bowl, champion } = state.postseason!;
      const { name } = state.school;
      const kinds = reviewLegacy(state).trophies.map((trophy) => trophy.kind);
      expect(kinds.includes('conference')).toBe(titleGame.winner === name);
      expect(kinds.includes('bowl')).toBe(bowl?.winner === name);
      expect(kinds.includes('national')).toBe(champion === name);
    }
  });
});

describe('milestones', () => {
  it('keep the year they were first reached, even after a run ends', () => {
    const met = { wins: 9, losses: 3 };
    const state = careerWith('cascadia-state', [met, met, met, met, met, { wins: 2, losses: 10 }]);
    expect(milestoneYear(state, 'target-run')).toBe(2030);
  });

  it('do not join up runs with a gap', () => {
    const title = { postseasonResult: 'National champions' };
    expect(milestoneYear(careerWith('cascadia-state', [title, {}, title]), 'repeat')).toBeUndefined();
    expect(milestoneYear(careerWith('cascadia-state', [{}, title, title]), 'repeat')).toBe(2028);
  });

  it('only call a title an upset at an underdog school', () => {
    const title = { postseasonResult: 'National champions' };
    expect(milestoneYear(careerWith('high-plains-u', [title]), 'underdog')).toBe(2026);
    expect(milestoneYear(careerWith('empire-state-u', [title]), 'underdog')).toBeUndefined();
  });
});

describe('climbing', () => {
  const title = { postseasonResult: 'SCC champions · No bowl', schoolName: 'Magnolia State' };

  it('from an underdog to a power-conference title is a milestone', () => {
    expect(milestoneYear(careerWith('high-plains-u', [{}, title]), 'long-climb')).toBe(2027);
    expect(milestoneYear(careerWith('peachtree-u', [{}, title]), 'long-climb')).toBeUndefined();
  });

  it('is a second act only after a firing', () => {
    expect(milestoneYear(careerWith('high-plains-u', [{}, title]), 'comeback')).toBe(2027);
    const promoted = careerWith('high-plains-u', [{ movedUp: true }, title]);
    expect(milestoneYear(promoted, 'comeback')).toBeUndefined();
  });
});

describe('career goals', () => {
  it('ignore seasons from before the goal was chosen', () => {
    const profit = { netCashChange: 1 };
    let state = careerWith('cascadia-state', [profit, profit, profit]);
    state = chooseGoal(state, 'balance-books');
    expect(goalStatus(state)!.progress).toBe(0);
    state.history = [{ ...state.history[0], year: 2029 }, ...state.history];
    expect(goalStatus(state)!.progress).toBe(1);
  });

  it('are recorded once, then make room for another', () => {
    const state = chooseGoal(careerWith('empire-state-u', []), 'conference-rule');
    const title = { postseasonResult: 'GLC champions · No bowl' };
    state.history = careerWith('empire-state-u', [title, title, title]).history;
    const closed = closeSeasonLegacy(state);
    expect(closed.goal?.id).toBe('conference-rule');
    const after = { ...state, legacy: closed.legacy };
    expect(after.legacy).toEqual({ completed: [{ id: 'conference-rule', year: 2028 }] });
    expect(availableGoals(after).map((goal) => goal.id)).not.toContain('conference-rule');
    expect(chooseGoal(after, 'conference-rule')).toBe(after);
  });

  it('pay out in the game when the season closes', () => {
    const start = secureCareer('cascadia-state');
    start.school.stakeholders.boosterSupport = 40;
    const eve = advanceTo(start, 'postseason');
    // Give the goal four seasons that already count, so this one decides it
    const profit = careerWith('cascadia-state', Array(4).fill({ netCashChange: 1 })).history;
    eve.history = profit.map((season) => ({ ...season, year: season.year - 10 }));
    eve.school.financials.expensesProjected -= 30_000_000;
    const chasing = { ...eve, legacy: { goal: { id: 'balance-books', seasonsBefore: 0 }, completed: [] } };
    const close = (state: GameState) => {
      let next = state;
      while (next.clock.phase === 'postseason') next = advanceWeek(next);
      return next;
    };
    const done = close(chasing);
    expect(done.legacy.completed).toEqual([{ id: 'balance-books', year: done.clock.year }]);
    expect(findMessage(done, 'legacy-')!.subject).toBe('Career Goal Reached');
    expect(GOAL_REWARD.boosterSupport).toBeGreaterThan(0);
  });

  it('offer the underdog goal only where it fits', () => {
    const ids = (school: string) =>
      availableGoals(createInitialGameState(school)).map((goal) => goal.id);
    expect(ids('high-plains-u')).toContain('underdog-story');
    expect(ids('empire-state-u')).not.toContain('underdog-story');
  });
});

describe('legacy score', () => {
  it('adds up its own breakdown', () => {
    const state = careerWith('empire-state-u', [
      { wins: 12, losses: 0, postseasonResult: 'GLC champions · National champions' },
      { wins: 9, losses: 3 },
    ]);
    const { score, breakdown } = reviewLegacy(state);
    expect(score).toBe(breakdown.reduce((total, line) => total + line.points, 0));
    // 21 wins, 2 targets, 1 playoff, 65 of trophies, 85 of milestones
    expect(score).toBe(21 + 10 + 10 + 65 + 85);
  });

  it('follows an AD to a new school and counts each firing once', () => {
    let state = createInitialGameState('empire-state-u');
    while (!state.fired) state = advanceWeek(state);
    const firingPoints = (career: GameState) =>
      reviewLegacy(career).breakdown.find(({ label }) => label === 'Firings')?.points;
    const { score } = reviewLegacy(state);
    expect(firingPoints(state)).toBe(-25);

    let next = acceptJobOffer(state, state.fired!.offerSchoolIds[0]);
    expect(reviewLegacy(next).score).toBe(score);
    next.school.stakeholders.boardConfidence = 100;
    next = advanceTo(next, 'coaching-carousel');
    expect(firingPoints(next)).toBe(-25);
  });

  it('credits careers from before it existed', () => {
    const state = careerWith('empire-state-u', [{ postseasonResult: 'National champions' }]);
    saveGame({ ...state, legacy: undefined } as unknown as GameState, 1);
    const loaded = loadGame(1)!;
    expect(reviewLegacy(loaded).trophies).toHaveLength(1);
    expect(reviewLegacy(loaded).score).toBeGreaterThan(50);
  });
});
