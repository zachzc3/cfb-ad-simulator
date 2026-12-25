import { FACILITY_PROJECTS } from '../src/data/operations';
import {
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
  extendHeadCoach,
  hireHeadCoach,
  resolveInboxChoice,
  upgradeFacility,
} from '../src/engine/state';
import type { DecisionChoice, GameState } from '../src/types/game';
import { pendingDecisions } from './helpers';

export const CAREERS = 40;
const SEASONS = 10;

type Answer = (choices: DecisionChoice[]) => DecisionChoice;

export const careful: Answer = (choices) => {
  const score = ({ effects }: DecisionChoice) =>
    (effects.boardConfidence ?? 0) * 1.2 +
    (effects.fanMorale ?? 0) * 0.5 +
    (effects.boosterSupport ?? 0) * 0.4 +
    (effects.complianceStanding ?? 0) * 0.4 +
    (effects.prestige ?? 0) * 3 +
    (effects.cashOnHand ?? 0) / 400_000 +
    (effects.nilCollectivePool ?? 0) / 600_000;
  return [...choices].sort((a, b) => score(b) - score(a))[0];
};
export const random: Answer = (choices) => choices[Math.floor(Math.random() * choices.length)];

export function answerInbox(start: GameState, answer: Answer): GameState {
  let state = start;
  for (const msg of pendingDecisions(start)) {
    const cash = state.school.financials.cashOnHand;
    const affordable = msg.choices!.filter((c) => !c.minCash || cash >= c.minCash);
    if (affordable.length > 0) state = resolveInboxChoice(state, msg.id, answer(affordable).id);
  }
  return state;
}

export function staffCoach(state: GameState): GameState {
  const coach = state.school.headCoach;
  if (coach.isInterim) {
    // The best coach who costs about what the school already pays
    const budget = createInitialGameState(state.school.id).school.financials.expensesProjected * 0.055;
    const [best] = state.candidates
      .filter((c) => c.annualSalary < budget)
      .sort((a, b) => b.overall - a.overall);
    return best ? hireHeadCoach(state, best) : state;
  }
  return coach.contractYearsRemaining <= 1 ? extendHeadCoach(state) : state;
}

/** Tops up the NIL pool and improves the stadium, keeping some cash back. */
export function invest(start: GameState): GameState {
  if (start.clock.phase !== 'preseason' || start.clock.week !== 2) return start;
  const opening = createInitialGameState(start.school.id).school.financials;
  let state = start;
  while (
    state.school.financials.nilCollectivePool < opening.nilCollectivePool * 1.2 &&
    state.school.financials.cashOnHand > opening.cashOnHand * 0.4 + 1_000_000
  ) {
    state = allocateCashToNil(state, 1_000_000);
  }
  const stadium = FACILITY_PROJECTS.find((project) => project.key === 'stadiumGrade')!;
  const spare = state.school.financials.cashOnHand - opening.cashOnHand * 0.35;
  return spare > stadium.cost ? upgradeFacility(state, stadium) : state;
}

function assertValid(state: GameState): void {
  const { financials, stakeholders, prestige, headCoach } = state.school;
  const amounts = [...Object.values(financials), headCoach.annualSalary, headCoach.buyout];
  if (!amounts.every((n) => n === undefined || Number.isFinite(n))) {
    throw new Error(`Bad money value: ${JSON.stringify(financials)}`);
  }
  if (financials.nilCollectivePool < 0) throw new Error('Negative NIL pool');
  for (const [name, value] of Object.entries({ ...stakeholders, prestige, hotSeat: headCoach.hotSeat })) {
    if (!(value >= 0 && value <= 100)) throw new Error(`${name} out of range: ${value}`);
  }
}

/** Plays many careers and returns the ones that ended in a firing. The test files share this
 * code but run side by side, because playing the careers is slow. */
export function firedCareers(schoolId: string, answer?: Answer, careers = CAREERS): GameState[] {
  const fired: GameState[] = [];
  for (let i = 0; i < careers; i++) {
    let state = createInitialGameState(schoolId);
    while (!state.fired && state.history.length < SEASONS) {
      if (answer) state = staffCoach(answerInbox(state, answer));
      if (answer === careful) state = invest(state);
      state = advanceWeek(state);
      assertValid(state);
    }
    if (state.fired) fired.push(state);
  }
  return fired;
}
