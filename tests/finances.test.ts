import { describe, expect, it } from 'vitest';
import { projectBudget } from '../src/engine/economy';
import {
  MIN_COMPLIANCE_STAFFING,
  adjustOperatingBudget,
  advanceWeek,
  allocateCashToNil,
  canAdjustBudget,
  createInitialGameState,
} from '../src/engine/state';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

describe.each(SCHOOL_IDS)('finances at %s', (id) => {
  it('adds up every revenue line', () => {
    const b = projectBudget(createInitialGameState(id));
    expect(b.revenue).toBe(
      b.media + b.tickets + b.donations + b.majorGifts + b.licensing + b.postseason
    );
    expect(b.net).toBe(b.revenue - b.expenses - b.campusShare);
  });

  it('charges the year exactly once, and only what the recap reports', () => {
    for (let i = 0; i < 10; i++) {
      let state = advanceTo(secureCareer(id), 'regular-season', 12);
      const cashBefore = state.school.financials.cashOnHand;
      while (state.clock.phase !== 'coaching-carousel') state = advanceWeek(state);
      expect(state.history).toHaveLength(1);
      expect(state.school.financials.cashOnHand - cashBefore).toBe(state.history[0].netCashChange);
    }
  });

  it('never lets an NIL transfer pay for itself', () => {
    const state = createInitialGameState(id);
    const after = allocateCashToNil(state, 1_000_000);
    expect(projectBudget(after).net - projectBudget(state).net).toBeLessThan(1_000_000);
  });

  it('gains nothing from raising and cutting revenue share', () => {
    const start = createInitialGameState(id);
    let state = start;
    for (let i = 0; i < 10; i++) {
      state = adjustOperatingBudget(state, 1_000_000, 'nil');
      state = adjustOperatingBudget(state, -1_000_000, 'nil');
    }
    expect(state.school.financials).toEqual(start.school.financials);
  });
});

describe('budget limits', () => {
  it('locks allocations from kickoff until the year is billed', () => {
    const opening = createInitialGameState('cascadia-state');
    expect(canAdjustBudget(opening, 1_000_000, 'nil')).toBe(true);
    const kickoff = advanceTo(secureCareer('cascadia-state'), 'regular-season');
    expect(adjustOperatingBudget(kickoff, 1_000_000, 'nil')).toBe(kickoff);
    const billed = advanceTo(kickoff, 'coaching-carousel');
    expect(canAdjustBudget(billed, 1_000_000, 'nil')).toBe(true);
  });

  it('stops compliance cuts at the minimum', () => {
    let state = createInitialGameState('cascadia-state');
    for (let i = 0; i < 20; i++) state = adjustOperatingBudget(state, -500_000, 'compliance');
    expect(state.school.financials.complianceStaffing).toBe(MIN_COMPLIANCE_STAFFING);
  });

  it('refuses transfers the school cannot afford', () => {
    const state = createInitialGameState('high-plains-u');
    expect(allocateCashToNil(state, state.school.financials.cashOnHand + 1)).toBe(state);
  });
});
