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

  it('match how often careless ADs get fired', () => {
    const firedShare = (level: DifficultyLevel, careers: number) => {
      const ids = schoolsAt(level);
      const fired = ids.reduce((total, id) => total + firedCareers(id, random, careers).length, 0);
      return fired / (ids.length * careers);
    };
    const easier = firedShare('easier', 40);
    const fair = firedShare('fair', 60);
    const hard = firedShare('hard', 40);
    // Easier and fair are close, so leave room for luck
    expect(easier).toBeLessThan(fair + 0.1);
    expect(easier).toBeLessThan(hard - 0.1);
    expect(fair).toBeLessThan(hard);
    // Even the hard jobs leave a careless AD a chance, and the easier ones still have a risk
    expect(easier).toBeGreaterThan(0.02);
    expect(hard).toBeLessThan(0.75);
  });
});
