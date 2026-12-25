import { STARTER_SCHOOLS } from '../src/data/schools';
import { advanceWeek, createInitialGameState, isPendingDecision } from '../src/engine/state';
import type { GameState, InboxMessage, SeasonPhase } from '../src/types/game';

export const SCHOOL_IDS = STARTER_SCHOOLS.map((school) => school.id);
export const SAVE_KEY = 'cfb-ad-simulator-save';

/** Advances until the given phase and week, and fails if that never comes. */
export function advanceTo(start: GameState, phase: SeasonPhase, week = 1): GameState {
  let state = start;
  for (let i = 0; i < 60; i++) {
    if (state.clock.phase === phase && state.clock.week === week) return state;
    if (state.fired) throw new Error(`Fired before reaching ${phase} week ${week}`);
    state = advanceWeek(state);
  }
  throw new Error(`Never reached ${phase} week ${week}`);
}

/** A new career whose AD can't be fired in the first season. */
export function secureCareer(schoolId: string): GameState {
  const state = createInitialGameState(schoolId);
  state.school.stakeholders.boardConfidence = 100;
  return state;
}

export function findMessage(state: GameState, idPrefix: string): InboxMessage | undefined {
  return state.inbox.find((msg) => msg.id.startsWith(idPrefix));
}

export function pendingDecisions(state: GameState): InboxMessage[] {
  return state.inbox.filter(isPendingDecision);
}

/** Saves a career with some fields missing, as an older version would have. */
export function storeOldSave(state: GameState, missing: Array<keyof GameState>): void {
  const old: Partial<GameState> = structuredClone(state);
  for (const key of missing) delete old[key];
  localStorage.setItem(SAVE_KEY, JSON.stringify(old));
}
