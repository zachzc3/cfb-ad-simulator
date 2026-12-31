export type DifficultyLevel = 'easier' | 'fair' | 'hard';

export interface Difficulty {
  level: DifficultyLevel;
  reason: string;
}

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  easier: 'Easier start',
  fair: 'Fair test',
  hard: 'Hard job',
};

/**
 * How forgiving each school is, by school id. The levels come from playing many careers with
 * careless answers and counting the firings, and tests/difficulty.test.tsx checks them that way.
 */
export const DIFFICULTY: Record<string, Difficulty> = {
  'desert-mesa': { level: 'easier', reason: 'Low expectations and a patient Board.' },
  'high-plains-u': { level: 'easier', reason: 'A small budget, but a schedule you can win.' },
  'badlands-tech': { level: 'easier', reason: 'Almost no money, and almost no pressure.' },
  'palouse-state': { level: 'easier', reason: 'A strong team, if you watch the budget.' },
  'wasatch-state': { level: 'easier', reason: 'The best team in the league, on thin margins.' },
  'cascadia-state': { level: 'fair', reason: 'An even schedule and a budget that needs care.' },
  'peachtree-u': { level: 'fair', reason: 'Great players, high costs and higher hopes.' },
  'riverbend-u': { level: 'hard', reason: 'Outmatched most Saturdays, with little to spare.' },
  'gulf-coastal': { level: 'hard', reason: 'Impatient donors and a budget that runs dry.' },
  'empire-state-u': { level: 'hard', reason: 'The Board wants 10 wins and spends like it.' },
  'wolverine-state': { level: 'hard', reason: 'High hopes in the toughest league there is.' },
  'erie-valley': { level: 'hard', reason: 'The weakest team in the toughest league.' },
};
