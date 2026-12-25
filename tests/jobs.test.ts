import { describe, expect, it } from 'vitest';
import { STARTER_SCHOOLS } from '../src/data/schools';
import {
  createJobOffer,
  findBiggerPrograms,
  findSmallerPrograms,
  jobOfferChance,
} from '../src/engine/jobs';
import { reviewLegacy } from '../src/engine/legacy';
import { advanceWeek, createInitialGameState, resolveInboxChoice } from '../src/engine/state';
import type { GameState, InboxMessage } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

const prestigeOf = (id: string) => STARTER_SCHOOLS.find((s) => s.id === id)!.prestige;

/** A career that has just closed a season and has an offer from a bigger school. */
function withOffer(schoolId = 'high-plains-u'): { state: GameState; offer: InboxMessage } {
  for (let i = 0; i < 100; i++) {
    const state = advanceTo(secureCareer(schoolId), 'coaching-carousel');
    const offer = findMessage(state, 'job-offer-');
    if (offer) return { state, offer };
  }
  throw new Error('No bigger school ever called');
}

describe('who calls', () => {
  it('is always a step up, and never too far', () => {
    for (const school of STARTER_SCHOOLS) {
      for (const program of findBiggerPrograms(school, [])) {
        expect(program.prestige).toBeGreaterThan(school.prestige);
        expect(program.prestige).toBeLessThanOrEqual(school.prestige + 12);
      }
    }
  });

  it('leaves a way up from every school except the very top', () => {
    const stuck = STARTER_SCHOOLS.filter((school) => findBiggerPrograms(school, []).length === 0);
    expect(stuck.map(({ id }) => id).sort()).toEqual(['empire-state-u', 'wolverine-state']);
  });

  it('includes better schools once you have built yours up', () => {
    const { school } = createInitialGameState('high-plains-u');
    const before = findBiggerPrograms(school, []).length;
    school.prestige = 70;
    expect(findBiggerPrograms(school, []).length).toBeGreaterThan(before);
  });

  it('leaves out schools you ran lately', () => {
    const { state } = withOffer();
    const [program] = findBiggerPrograms(state.school, []);
    const history = [state.history[0], { ...state.history[0], schoolName: program.name }];
    expect(findBiggerPrograms(state.school, history).map(({ id }) => id)).not.toContain(program.id);
  });

  it('needs a season that met the target', () => {
    const { state } = withOffer();
    const season = { ...state.history[0], expectationWins: 7, postseasonResult: 'No bowl' };
    expect(jobOfferChance({ ...season, wins: 6 })).toBe(0);
    expect(jobOfferChance({ ...season, wins: 9 })).toBeGreaterThan(jobOfferChance({ ...season, wins: 7 }));
    for (let i = 0; i < 50; i++) {
      expect(createJobOffer(state.school, [{ ...season, wins: 6 }], state.clock)).toBeUndefined();
    }
  });

  it('is only smaller schools after a firing', () => {
    for (const id of SCHOOL_IDS) {
      for (const offer of findSmallerPrograms(id)) expect(prestigeOf(offer)).toBeLessThan(prestigeOf(id));
    }
    expect(findSmallerPrograms('empire-state-u')).toHaveLength(2);
  });
});

describe('a job offer', () => {
  it('moves the AD to the new school with their career intact', () => {
    const { state, offer } = withOffer();
    const { takeJob } = offer.choices!.find((choice) => choice.id === 'take-job')!;
    const next = resolveInboxChoice(state, offer.id, 'take-job');
    expect(next.school.id).toBe(takeJob);
    expect(next.clock).toEqual({ year: state.clock.year + 1, week: 1, phase: 'offseason' });
    expect(next.school.record.wins).toBe(0);
    expect(next.history).toEqual([{ ...state.history[0], movedUp: true }]);
    expect(next.boardStatus).toBe('secure');

    // Leaving for a better job is not a firing, even once the next season is over
    const after = advanceTo({ ...next, school: { ...next.school } }, 'postseason');
    expect(reviewLegacy(next).breakdown.map(({ label }) => label)).not.toContain('Firings');
    expect(reviewLegacy(after).milestones.find(({ id }) => id === 'moving-up')!.year).toBe(
      state.clock.year
    );
  });

  it('keeps the AD in place when turned down or used as leverage', () => {
    for (const choice of ['stay', 'use-offer']) {
      const { state, offer } = withOffer();
      const next = resolveInboxChoice(state, offer.id, choice);
      expect(next.school.id).toBe(state.school.id);
      expect(next.clock).toEqual(state.clock);
      expect(next.history).toEqual(state.history);
    }
  });

  it('runs out before the new season', () => {
    const { state, offer } = withOffer();
    const next = advanceTo(state, 'offseason');
    expect(next.school.id).toBe(state.school.id);
    expect(next.inbox.find((msg) => msg.id === offer.id)).toMatchObject({ expired: true });
    expect(resolveInboxChoice(next, offer.id, 'take-job')).toBe(next);
  });

  it('never comes to an AD in trouble with the Board', () => {
    for (let i = 0; i < 60; i++) {
      let state = createInitialGameState(SCHOOL_IDS[i % SCHOOL_IDS.length]);
      while (state.history.length < 3 && !state.fired) {
        state = advanceWeek(state);
        const { phase, week, year } = state.clock;
        if (phase !== 'coaching-carousel' || week !== 1) continue;
        if (state.boardStatus !== 'secure' || state.fired) {
          expect(findMessage(state, `job-offer-${year}`)).toBeUndefined();
        }
      }
    }
  });
});
