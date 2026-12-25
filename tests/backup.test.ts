import { describe, expect, it } from 'vitest';
import { createBackup, readBackup } from '../src/engine/backup';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import { loadGame, saveGame } from '../src/engine/storage';
import type { GameState } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

function backupOf(state: GameState): string {
  saveGame(state, 2);
  return createBackup(2)!.text;
}

/** A backup with one thing changed in it. */
function tampered(change: (career: any) => void): string {
  const file = JSON.parse(backupOf(advanceTo(secureCareer('cascadia-state'), 'coaching-carousel')));
  change(file.career);
  return JSON.stringify(file);
}

describe('career backups', () => {
  it('bring back the same career, at every point in two years', () => {
    for (const id of SCHOOL_IDS) {
      let state = secureCareer(id);
      for (let i = 0; i < 46 && !state.fired; i++) {
        const text = backupOf({ ...state, activeTab: 'dashboard' });
        const result = readBackup(text);
        expect(result).toEqual({ career: loadGame(2) });
        state = advanceWeek(state);
      }
    }
  });

  it('work after a firing', () => {
    let state = createInitialGameState('gulf-coastal');
    while (!state.fired) state = advanceWeek(state);
    expect(readBackup(backupOf(state))).toMatchObject({ career: { fired: state.fired } });
  });

  it('are named after the school and year', () => {
    backupOf(createInitialGameState('high-plains-u'));
    expect(createBackup(2)!.fileName).toBe('cfb-ad-high-plains-university-2026.json');
    expect(createBackup(3)).toBeNull();
  });

  it('from older versions are brought up to date', () => {
    const text = tampered((career) => {
      for (const field of ['league', 'donors', 'candidates', 'followUps', 'legacy']) delete career[field];
    });
    const result = readBackup(text);
    expect(result).toHaveProperty('career.legacy');
    expect(result).toHaveProperty('career.donors');
  });

  it.each(['', 'hello', '[]', 'null', '{}', '{"name":"my-app","version":2}'])(
    'turn away other files: %s',
    (text) => {
      expect(readBackup(text)).toEqual({ error: expect.stringContaining('isn’t a career backup') });
    }
  );

  it.each<[string, (career: any) => void]>([
    ['no school', (c) => delete c.school],
    ['an unknown school', (c) => (c.school.id = 'nowhere')],
    ['the wrong conference', (c) => (c.school.conference.id = 'nowhere')],
    ['text for money', (c) => (c.school.financials.cashOnHand = 'lots')],
    ['missing money', (c) => (c.school.financials.cashOnHand = null)],
    ['an unknown phase', (c) => (c.clock.phase = 'summer')],
    ['a broken game', (c) => (c.schedule[3] = null)],
    ['a broken message', (c) => (c.inbox[0] = { subject: {} })],
    ['a broken season', (c) => (c.history[0].coachName = { first: 'Pat' })],
    ['no version', (c) => delete c.version],
  ])('turn away a career with %s', (_, change) => {
    expect(readBackup(tampered(change))).toEqual({ error: expect.stringContaining('damaged') });
  });

  it('explain a file from a newer version', () => {
    expect(readBackup(tampered((c) => (c.version = 99)))).toEqual({
      error: expect.stringContaining('newer version'),
    });
  });

  it('always use the real school colors', () => {
    const result = readBackup(tampered((c) => (c.school.primaryColor = 'url(//example.com)')));
    expect(result).toHaveProperty('career.school.primaryColor', '#1b4332');
  });
});
