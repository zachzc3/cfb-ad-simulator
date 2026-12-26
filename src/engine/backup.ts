import { STARTER_SCHOOLS } from '../data/schools';
import type { GameState } from '../types/game';
import { PHASES, SAVE_VERSION, advanceWeek, createInitialGameState } from './state';
import { loadGame, summarizeCareer, upgradeSave, type SlotId } from './storage';

/** Marks a file as one of ours. */
const FILE_TYPE = 'cfb-ad-simulator-career';
/** Real careers are well under this many characters. */
const MAX_FILE_LENGTH = 5_000_000;

export interface Backup {
  fileName: string;
  text: string;
}

/** A saved career as a file to download. */
export function createBackup(slot: SlotId): Backup | null {
  const career = loadGame(slot);
  if (!career) return null;
  const school = career.school.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    fileName: `cfb-ad-${school}-${career.clock.year}.json`,
    text: JSON.stringify({ type: FILE_TYPE, career }),
  };
}

export type BackupResult = { career: GameState } | { error: string };

const NOT_A_BACKUP = 'That file isn’t a career backup from this game.';
const DAMAGED = 'That backup is damaged and can’t be loaded.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** True if a value has everything the sample has, with the same types. */
function hasShapeOf(sample: unknown, value: unknown): boolean {
  if (Array.isArray(sample)) return Array.isArray(value);
  if (isRecord(sample)) {
    return (
      isRecord(value) &&
      Object.entries(sample).every(([key, part]) => part === undefined || hasShapeOf(part, value[key]))
    );
  }
  if (typeof sample === 'number') return Number.isFinite(value);
  return typeof value === typeof sample;
}

const SAMPLE_SEASON = {
  year: 0,
  wins: 0,
  losses: 0,
  confWins: 0,
  confLosses: 0,
  expectationWins: 0,
  coachName: '',
  netCashChange: 0,
};
const SAMPLE_DONOR = { name: '', title: '', mood: 0, wish: { kind: '', text: '' } };
const SAMPLE_CHOICE = { id: '', label: '', description: '', outcomeText: '', effects: {} };
const SAMPLE_AWARD = { kind: '', name: '', position: '', line: '' };
const SAMPLE_MESSAGE = {
  id: '',
  from: '',
  role: '',
  subject: '',
  body: '',
  week: 0,
  year: 0,
  category: '',
  read: true,
};

/** Checks a career closely enough that a bad file can't break the game or its save slot. */
function isPlayable(career: GameState): boolean {
  const school = STARTER_SCHOOLS.find(({ id }) => id === career.school.id);
  if (!school || career.school.conference.id !== school.conference.id) return false;

  if (!PHASES.includes(career.clock.phase)) return false;

  const fresh = createInitialGameState(school.id);
  if (!hasShapeOf({ ...fresh, outreach: {} }, career)) return false;
  const roster = fresh.school.roster!;
  const portal = career.school.roster!.portal;
  const lists: Array<[sample: unknown, items: unknown[]]> = [
    [fresh.schedule[0], career.schedule],
    [fresh.league[0], career.league],
    [fresh.candidates[0], career.candidates],
    [SAMPLE_DONOR, career.donors],
    [SAMPLE_MESSAGE, career.inbox],
    [SAMPLE_CHOICE, career.inbox.flatMap((msg) => msg?.choices ?? [])],
    [SAMPLE_SEASON, career.history],
    [SAMPLE_AWARD, career.history.flatMap((season) => season?.awards ?? [])],
    [0, career.history.flatMap((season) => season?.rivalScore ?? [])],
    ['', career.log],
    [roster.classes[0], career.school.roster!.classes],
    [
      roster.stars[0],
      [...career.school.roster!.stars, ...(portal?.signed ?? [])],
    ],
    [{ ...roster.stars[0], price: 0 }, [...(portal?.leaving ?? []), ...(portal?.available ?? [])]],
  ];
  if (!lists.every(([sample, items]) => items.every((item) => hasShapeOf(sample, item)))) {
    return false;
  }

  // The rest is checked by using it: the totals, and a full year of play
  summarizeCareer(career);
  let next = career;
  for (let i = 0; i < 25; i += 1) next = advanceWeek(next);
  return Number.isFinite(next.school.financials.cashOnHand);
}

/** Reads a backup file. Backups from older versions of the game are brought up to date. */
export function readBackup(text: string): BackupResult {
  let file: unknown;
  try {
    file = text.length <= MAX_FILE_LENGTH ? JSON.parse(text) : null;
  } catch {
    return { error: NOT_A_BACKUP };
  }
  if (!isRecord(file) || file.type !== FILE_TYPE) return { error: NOT_A_BACKUP };
  if (!isRecord(file.career)) return { error: DAMAGED };
  if (Number(file.career.version) > SAVE_VERSION) {
    return { error: 'That backup is from a newer version of the game. Refresh this page and try again.' };
  }

  try {
    const saved = file.career as unknown as GameState;
    if (saved.version !== SAVE_VERSION) return { error: DAMAGED };
    const upgraded = upgradeSave(saved);
    const { primaryColor, secondaryColor } = STARTER_SCHOOLS.find(({ id }) => id === saved.school.id)!;
    const career: GameState = {
      ...upgraded,
      school: { ...upgraded.school, primaryColor, secondaryColor },
      activeTab: 'dashboard',
      careerStarted: true,
    };
    return isPlayable(career) ? { career } : { error: DAMAGED };
  } catch {
    return { error: DAMAGED };
  }
}
