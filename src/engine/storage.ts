import type { GameClock, GameState } from '../types/game';
import { createDonors } from './boosters';
import { contractBuyout, generateCandidates } from './coaches';
import { createLeague, playLeagueWeek } from './league';
import { reviewLegacy } from './legacy';
import { createNationalStars, playStarWeek } from './nationalStars';
import { createRoster } from './recruiting';
import { SAVE_VERSION, isPendingDecision } from './state';

export const SLOTS = [1, 2, 3] as const;
export type SlotId = (typeof SLOTS)[number];

const STORAGE_KEY = 'cfb-ad-simulator-save';
const ACTIVE_SLOT_KEY = 'cfb-ad-simulator-active-slot';

/** Slot 1 keeps the key used before slots existed, so older careers stay where they are. */
function slotKey(slot: SlotId): string {
  return slot === 1 ? STORAGE_KEY : `${STORAGE_KEY}-${slot}`;
}

/** Saves a career and says whether it worked. A game with no school chosen yet is never written over a slot. */
export function saveGame(state: GameState, slot: SlotId): boolean {
  if (!state.careerStarted) return false;
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify(state));
    return true;
  } catch {
    // Storage is full or blocked
    return false;
  }
}

/** Fills in fields added since a save was written, so older careers keep working. */
export function upgradeSave(saved: GameState): GameState {
  return addNationalStars(
    addRoster(addLegacy(addFollowUps(addDonors(addCoachMarket(addLeague(addDeadlines(saved)))))))
  );
}

/** Creates the other schools' stars, with numbers for the games already played this season. */
function addNationalStars(saved: GameState): GameState {
  if (saved.nationalStars) return saved;
  const nationalStars = saved.schedule
    .filter((game) => game.played)
    .reduce(
      (stars, game) => playStarWeek(stars, saved.schedule, game.week).stars,
      createNationalStars(saved.school)
    );
  return { ...saved, nationalStars };
}

/** Starts older careers with a typical roster, which leaves their team rating as it was. */
function addRoster(saved: GameState): GameState {
  if (saved.school.roster) return saved;
  const roster = createRoster(saved.school, saved.clock.year);
  return { ...saved, school: { ...saved.school, roster } };
}

function addLegacy(saved: GameState): GameState {
  return saved.legacy ? saved : { ...saved, legacy: { completed: [] } };
}

function addFollowUps(saved: GameState): GameState {
  return saved.followUps ? saved : { ...saved, followUps: [] };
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

export function loadGame(slot: SlotId): GameState | null {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== SAVE_VERSION) return null;
    return upgradeSave(parsed);
  } catch {
    return null;
  }
}

export function clearSave(slot: SlotId): void {
  try {
    localStorage.removeItem(slotKey(slot));
  } catch {
    // Ignore
  }
}

export function loadActiveSlot(): SlotId {
  try {
    const saved = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
    return SLOTS.find((slot) => slot === saved) ?? 1;
  } catch {
    return 1;
  }
}

export function saveActiveSlot(slot: SlotId): void {
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
  } catch {
    // Ignore
  }
}

export interface CareerSummary {
  schoolName: string;
  color: string;
  clock: GameClock;
  wins: number;
  losses: number;
  fired: boolean;
  legacyScore: number;
}

export type SlotContents =
  | { status: 'empty' }
  | { status: 'unreadable' }
  | { status: 'career'; career: CareerSummary };

export function summarizeCareer(state: GameState): CareerSummary {
  const { school, clock, history, fired } = state;
  // Once a season closes, its record is already in the history.
  const seasons = history.some((season) => season.year === clock.year)
    ? history
    : [...history, school.record];
  return {
    schoolName: `${school.name} ${school.mascot}`,
    color: school.primaryColor,
    clock,
    wins: seasons.reduce((total, season) => total + season.wins, 0),
    losses: seasons.reduce((total, season) => total + season.losses, 0),
    fired: Boolean(fired),
    legacyScore: reviewLegacy(state).score,
  };
}

export function readSlot(slot: SlotId): SlotContents {
  const state = loadGame(slot);
  if (state) {
    return state.careerStarted
      ? { status: 'career', career: summarizeCareer(state) }
      : { status: 'empty' };
  }
  try {
    return { status: localStorage.getItem(slotKey(slot)) ? 'unreadable' : 'empty' };
  } catch {
    return { status: 'empty' };
  }
}
