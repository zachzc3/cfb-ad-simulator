import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { DIFFICULTY, DIFFICULTY_LABELS, type DifficultyLevel } from '../src/data/difficulty';
import { firedCareers, random } from './careerPlayer';
import { SCHOOL_IDS } from './helpers';

const schoolsAt = (level: DifficultyLevel) => SCHOOL_IDS.filter((id) => DIFFICULTY[id].level === level);

describe('difficulty labels', () => {
  it('cover every school, with some at each level', () => {
    expect(Object.keys(DIFFICULTY).sort()).toEqual([...SCHOOL_IDS].sort());
    for (const level of ['easier', 'fair', 'hard'] as const) {
      expect(schoolsAt(level).length).toBeGreaterThan(1);
    }
  });

  it('are shown when choosing a school', () => {
    const html = renderToString(<App />);
    for (const { level, reason } of Object.values(DIFFICULTY)) {
      expect(html).toContain(reason);
      expect(html).toContain(DIFFICULTY_LABELS[level]);
    }
  });

  // One test per level, because playing this many careers is slow
  const careers = { easier: 40, fair: 60, hard: 40 };
  const shares = new Map<DifficultyLevel, number>();
  const firedShare = (level: DifficultyLevel) => {
    const ids = schoolsAt(level);
    const count = () =>
      ids.reduce((total, id) => total + firedCareers(id, random, careers[level]).length, 0);
    const share = shares.get(level) ?? count() / (ids.length * careers[level]);
    shares.set(level, share);
    return share;
  };

  it.each(['easier', 'fair', 'hard'] as const)('call a school %s for a reason', (level) => {
    const share = firedShare(level);
    // Even the hard jobs leave a careless AD a chance, and the easier ones still have a risk
    expect(share).toBeGreaterThan(0.02);
    expect(share).toBeLessThan(0.75);
  });

  it('match how often careless ADs get fired', () => {
    const [easier, fair, hard] = [firedShare('easier'), firedShare('fair'), firedShare('hard')];
    // Easier and fair are close, so leave room for luck
    expect(easier).toBeLessThan(fair + 0.1);
    expect(easier).toBeLessThan(hard - 0.1);
    expect(fair).toBeLessThan(hard);
  });
});
