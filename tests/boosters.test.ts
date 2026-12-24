import { describe, expect, it } from 'vitest';
import { FACILITY_PROJECTS } from '../src/data/operations';
import {
  canHoldPress,
  holdFundraisingDrive,
  holdPressConference,
  pressRisk,
} from '../src/engine/boosters';
import { projectBudget } from '../src/engine/economy';
import {
  allocateCashToNil,
  createInitialGameState,
  hireHeadCoach,
  upgradeFacility,
} from '../src/engine/state';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

describe('donors', () => {
  it('ask for three different things', () => {
    for (const id of SCHOOL_IDS) {
      const { donors } = createInitialGameState(id);
      expect(new Set(donors.map((donor) => donor.wish.kind)).size).toBe(3);
    }
  });

  it('are pleased once by NIL money, a facility or a new coach', () => {
    const [project, otherProject] = FACILITY_PROJECTS;
    const state = createInitialGameState('cascadia-state');
    state.school.financials.cashOnHand = 90_000_000;
    state.donors[0].wish = { kind: 'nil', text: '', amount: 2_000_000 };
    state.donors[1].wish = { kind: 'facility', text: '', facilityKey: project.key };
    state.donors[2].wish = { kind: 'coach', text: '' };

    const half = allocateCashToNil(state, 1_000_000);
    expect(half.donors[0].wish.done).toBeFalsy();
    const paid = allocateCashToNil(half, 1_000_000);
    expect(paid.donors[0]).toMatchObject({ mood: 75, wish: { done: true } });
    expect(allocateCashToNil(paid, 1_000_000).donors[0].mood).toBe(75);

    expect(upgradeFacility(state, project).donors[1].wish.done).toBe(true);
    if (otherProject.key !== project.key) {
      expect(upgradeFacility(state, otherProject).donors[1].wish.done).toBeFalsy();
    }
    expect(hireHeadCoach(state, state.candidates[0]).donors[2].wish.done).toBe(true);
  });

  it('are judged on the season, then ask for something new', () => {
    for (let i = 0; i < 20; i++) {
      const start = secureCareer(SCHOOL_IDS[i % SCHOOL_IDS.length]);
      const target = start.school.expectationWins;
      start.donors[0].wish = { kind: 'rival', text: '' };
      start.donors[1].wish = { kind: 'wins', text: '' };
      const state = advanceTo(start, 'coaching-carousel');
      const beatRival = state.schedule.some((game) => game.isRivalry && game.result === 'W');
      expect(state.donors[0].mood).toBe(beatRival ? 75 : 48);
      expect(state.donors[1].mood).toBe(state.history[0].wins >= target ? 75 : 48);
      expect(state.donors.every((donor) => !donor.wish.done && donor.wish.text)).toBe(true);
    }
  });

  it('give nothing when very unhappy', () => {
    const state = createInitialGameState('cascadia-state');
    for (const donor of state.donors) donor.mood = 20;
    expect(projectBudget(state).majorGifts).toBe(0);
  });
});

describe('outreach', () => {
  it('allows one fundraising drive a year', () => {
    const state = createInitialGameState('cascadia-state');
    const cash = holdFundraisingDrive(state, 'cash');
    expect(cash.school.financials.cashOnHand).toBeGreaterThan(
      state.school.financials.cashOnHand
    );
    expect(holdFundraisingDrive(cash, 'nil')).toBe(cash);
  });

  it('allows one press conference a phase', () => {
    const met = holdPressConference(createInitialGameState('cascadia-state'), 'rally-fans');
    expect(holdPressConference(met, 'rally-fans')).toBe(met);
    expect(canHoldPress(advanceTo(met, 'spring'))).toBe(true);
  });

  it('makes a better media reputation safer', () => {
    const { school } = createInitialGameState('cascadia-state');
    const riskAt = (mediaReputation: number) =>
      pressRisk({ ...school, stakeholders: { ...school.stakeholders, mediaReputation } });
    expect(riskAt(90)).toBeLessThan(riskAt(40));
  });
});
