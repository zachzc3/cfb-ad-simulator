import type { GameState } from '../types/game';
import { createDonors } from './boosters';
import { contractBuyout, generateCandidates } from './coaches';
import { createLeague, playLeagueWeek } from './league';
import { SAVE_VERSION, isPendingDecision } from './state';

const STORAGE_KEY = 'cfb-ad-simulator-save';

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy mode errors in scaffold
  }
}

/** Fills in fields added since a save was written, so older careers keep working. */
function upgradeSave(saved: GameState): GameState {
  return addDonors(addCoachMarket(addLeague(addDeadlines(saved))));
}

function addDonors(saved: GameState): GameState {
  if (saved.donors) return saved;
  return { ...saved, donors: createDonors(saved.school), outreach: {}, complianceEvents: [] };
}

/** Contracts never used to end. Give expired ones a final year to be extended. */
function addCoachMarket(saved: GameState): GameState {
  if (saved.candidates) return saved;
  const school = structuredClone(saved.school);
  school.headCoach.contractYearsRemaining = Math.max(1, school.headCoach.contractYearsRemaining);
  school.headCoach.buyout = contractBuyout(school.headCoach);
  return { ...saved, school, candidates: generateCandidates(school) };
}

/** Plays out the conference games that saves from before standings never recorded. */
function addLeague(saved: GameState): GameState {
  if (saved.league) return saved;
  const league = saved.schedule
    .filter((game) => game.played)
    .reduce(
      (teams, game) => playLeagueWeek(teams, saved.schedule, game.week),
      createLeague(saved.schedule)
    );
  return { ...saved, league };
}

function addDeadlines(saved: GameState): GameState {
  if (saved.boardStatus) return saved;

  // Decisions had no deadlines before. Keep the newest few open and close the
  // backlog without a penalty.
  let kept = 0;
  const inbox = saved.inbox.map((msg) => {
    if (!isPendingDecision(msg)) return msg;
    kept += 1;
    return kept <= 3
      ? { ...msg, weeksLeft: 3 }
      : { ...msg, expired: true, urgent: false, read: true, resolvedOutcome: 'Closed as old business.' };
  });

  return {
    ...saved,
    inbox,
    boardStatus: 'secure',
    careerStarted: !saved.showNewCareer || saved.log.length > 1,
  };
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== SAVE_VERSION) return null;
    return upgradeSave(parsed);
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
