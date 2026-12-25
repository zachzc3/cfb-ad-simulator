import { describe, expect, it } from 'vitest';
import { GUIDE_STEPS, currentStep, hideGuide, readStep, startGuide } from '../src/engine/guide';
import { chooseGoal } from '../src/engine/legacy';
import { advanceWeek, createInitialGameState, resolveInboxChoice } from '../src/engine/state';
import type { GameState } from '../src/types/game';
import { SCHOOL_IDS, pendingDecisions, secureCareer } from './helpers';

const stepId = (state: GameState) => currentStep(state)?.step.id;

describe('the first-season guide', () => {
  it('is off unless it was started', () => {
    expect(currentStep(createInitialGameState('cascadia-state'))).toBeUndefined();
    expect(currentStep(hideGuide(startGuide(createInitialGameState('cascadia-state'))))).toBeUndefined();
  });

  it.each(SCHOOL_IDS)('leads a player who follows it through a season at %s', (id) => {
    let state = startGuide(secureCareer(id));
    const seen: string[] = [];
    for (let i = 0; i < 80 && currentStep(state); i++) {
      const { step } = currentStep(state)!;
      if (seen[seen.length - 1] !== step.id) seen.push(step.id);
      if (step.id === 'inbox') {
        const [msg] = pendingDecisions(state);
        state = resolveInboxChoice(state, msg.id, msg.choices![0].id);
      } else if (step.id === 'goal') state = chooseGoal(state, 'dynasty');
      else if (step.done) state = advanceWeek(state);
      else state = readStep(state, step.id);
    }
    // Every step, in order, once each
    expect(seen).toEqual(GUIDE_STEPS.map((step) => step.id));
    expect(state.guide).toBeUndefined();
  });

  it('does not nag a player who only advances', () => {
    let state = startGuide(secureCareer('cascadia-state'));
    while (state.clock.phase !== 'regular-season') state = advanceWeek(state);
    expect(stepId(state)).toBe('games');
    while (state.history.length === 0) state = advanceWeek(state);
    expect(stepId(state)).toBe('review');
  });

  it('never goes back to a step', () => {
    let state = startGuide(secureCareer('high-plains-u'));
    let last = 0;
    for (let i = 0; i < 60; i++) {
      const status = currentStep(state);
      if (status) {
        expect(status.number).toBeGreaterThanOrEqual(last);
        last = status.number;
      }
      state = advanceWeek(state);
    }
  });
});
