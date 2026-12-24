import { describe, expect, it } from 'vitest';
import {
  AUDIT_THRESHOLD,
  advanceWeek,
  auditRisk,
  createInitialGameState,
  resolveInboxChoice,
} from '../src/engine/state';
import { findMessage, secureCareer } from './helpers';

/** A career that fails its first audit, with only that case in the inbox. */
function underInvestigation() {
  const start = secureCareer('cascadia-state');
  start.inbox = [];
  start.school.stakeholders.complianceStanding = 0;
  let state = start;
  while (state.clock.phase !== 'coaching-carousel') {
    state = advanceWeek(state);
    state.inbox = state.inbox.filter((msg) => msg.id.startsWith('investigation'));
  }
  return { state, caseId: findMessage(state, 'investigation')!.id };
}

describe('audits', () => {
  it('are safe at the threshold and certain to fail at zero', () => {
    const { school } = createInitialGameState('cascadia-state');
    school.stakeholders.complianceStanding = AUDIT_THRESHOLD;
    expect(auditRisk(school)).toBe(0);
    school.stakeholders.complianceStanding = 0;
    expect(auditRisk(school)).toBe(100);
  });
});

describe('investigations', () => {
  it.each(['cooperate', 'self-punish'])('close and improve standing after "%s"', (choice) => {
    const { state, caseId } = underInvestigation();
    const next = resolveInboxChoice(state, caseId, choice);
    const gain =
      next.school.stakeholders.complianceStanding - state.school.stakeholders.complianceStanding;
    expect(gain).toBeGreaterThan(0);
    expect(next.complianceEvents[0].change).toBe(gain);
    expect(resolveInboxChoice(next, caseId, choice)).toBe(next);
  });

  it('only fine a fight that is lost, at about the odds shown', () => {
    const { state, caseId } = underInvestigation();
    const fight = state.inbox[0].choices!.find((choice) => choice.id === 'fight')!;
    let won = 0;
    for (let i = 0; i < 1000; i++) {
      const next = resolveInboxChoice(state, caseId, 'fight');
      const cashChange = next.school.financials.cashOnHand - state.school.financials.cashOnHand;
      if (next.inbox[0].resolvedOutcome === fight.outcomeText) {
        won += 1;
        expect(cashChange).toBe(0);
      } else {
        expect(cashChange).toBeLessThan(0);
      }
    }
    expect(Math.abs(won / 10 - fight.gamble!.winChance)).toBeLessThan(5);
  });

  it('bring the full penalty when ignored', () => {
    const { state, caseId } = underInvestigation();
    const next = advanceWeek(advanceWeek(state));
    const closed = next.inbox.find((msg) => msg.id === caseId)!;
    expect(closed.expired).toBe(true);
    expect(next.school.financials.cashOnHand).toBeLessThan(state.school.financials.cashOnHand);
    expect(next.school.prestige).toBeLessThan(state.school.prestige);
  });
});
