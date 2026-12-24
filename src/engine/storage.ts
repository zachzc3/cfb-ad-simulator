import type { GameState } from '../types/game';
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
