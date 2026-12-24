import { describe, expect, it } from 'vitest';
import { developCoach } from '../src/engine/coaches';
import {
  MAX_CONTRACT_YEARS,
  advanceWeek,
  createInitialGameState,
  extendHeadCoach,
  hireHeadCoach,
  isPendingDecision,
  resolveInboxChoice,
} from '../src/engine/state';
import type { GameState } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

describe.each(SCHOOL_IDS)('expiring contract at %s', (id) => {
  function finalWeek(): GameState {
    const state = secureCareer(id);
    state.school.headCoach.contractYearsRemaining = 1;
    state.school.headCoach.age = 45;
    return advanceTo(state, 'coaching-carousel', 2);
  }

  it('keeps a coach who is extended', () => {
    const state = finalWeek();
    expect(findMessage(state, 'contract-ending')).toBeDefined();
    const next = advanceWeek(extendHeadCoach(state));
    expect(next.school.headCoach.name).toBe(state.school.headCoach.name);
    expect(next.school.headCoach.isInterim).toBeFalsy();
  });

  it('puts in a cheaper interim, who can be replaced for free', () => {
    const state = finalWeek();
    state.inbox = [];
    const oldSalary = state.school.headCoach.annualSalary;
    const next = advanceWeek(state);
    const interim = next.school.headCoach;
    expect(interim).toMatchObject({ isInterim: true, buyout: 0 });
    expect(next.school.financials.expensesProjected).toBe(
      state.school.financials.expensesProjected + interim.annualSalary - oldSalary
    );

    next.school.financials.cashOnHand = -5_000_000;
    const hired = hireHeadCoach(next, next.candidates[0]);
    expect(hired.school.headCoach.name).toBe(next.candidates[0].name);
    expect(hired.school.financials.cashOnHand).toBe(-5_000_000);
    expect(hired.candidates).toHaveLength(next.candidates.length - 1);
  });
});

describe('outside offers', () => {
  function withOffer() {
    for (let i = 0; i < 200; i++) {
      const start = secureCareer('high-plains-u');
      start.school.headCoach.overall = 88;
      start.school.headCoach.age = 40;
      const state = advanceTo(start, 'coaching-carousel');
      const offer = findMessage(state, 'coach-offer');
      if (offer) return { state, offer, coach: state.school.headCoach };
    }
    throw new Error('No offer arrived');
  }

  it('keeps the coach at a higher salary when matched', () => {
    const { state, offer, coach } = withOffer();
    const next = resolveInboxChoice(state, offer.id, 'match').school.headCoach;
    expect(next.name).toBe(coach.name);
    expect(next.annualSalary).toBeGreaterThan(coach.annualSalary);
  });

  it('pays the buyout when the coach is let go', () => {
    const { state, offer, coach } = withOffer();
    const { school } = resolveInboxChoice(state, offer.id, 'let-go');
    expect(school.headCoach.isInterim).toBe(true);
    expect(school.financials.cashOnHand).toBe(state.school.financials.cashOnHand + coach.buyout);
  });

  it('loses the coach when ignored', () => {
    const { state } = withOffer();
    expect(advanceWeek(advanceWeek(state)).school.headCoach.isInterim).toBe(true);
  });

  it('closes once the coach has been replaced', () => {
    const { state, offer, coach } = withOffer();
    state.school.financials.cashOnHand = coach.buyout + 1;
    const hired = hireHeadCoach(state, state.candidates[0]);
    expect(isPendingDecision(hired.inbox.find((msg) => msg.id === offer.id)!)).toBe(false);
    expect(advanceWeek(advanceWeek(hired)).school.headCoach.name).toBe(state.candidates[0].name);
  });
});

describe('coach market and growth', () => {
  it('offers six different candidates', () => {
    const { candidates } = createInitialGameState('cascadia-state');
    expect(new Set(candidates.map((c) => c.name)).size).toBe(6);
  });

  it('caps repeated extensions', () => {
    let state = createInitialGameState('cascadia-state');
    for (let i = 0; i < 5; i++) state = extendHeadCoach(state);
    expect(state.school.headCoach.contractYearsRemaining).toBeLessThanOrEqual(MAX_CONTRACT_YEARS);
  });

  it('improves young coaches and wears down old ones', () => {
    const averageChange = (age: number) => {
      const { headCoach } = createInitialGameState('cascadia-state').school;
      let total = 0;
      for (let i = 0; i < 1000; i++) {
        const coach = { ...headCoach, overall: 75, age };
        developCoach(coach, 7, 7);
        total += coach.overall - 75;
      }
      return total / 1000;
    };
    expect(averageChange(38)).toBeGreaterThan(0.5);
    expect(Math.abs(averageChange(50))).toBeLessThan(0.3);
    expect(averageChange(60)).toBeLessThan(-0.5);
  });
});
