export interface Rivalry {
  trophy: string; // follows "the"
  firstYear: number;
  /** The school's all-time record before the game starts in 2026. */
  wins: number;
  losses: number;
  /** Wins in a row coming into 2026, or losses in a row if negative. */
  streak: number;
}

/** The first season an AD can play. */
export const OPENING_YEAR = 2026;

/** The history between each playable school and its rival, by school id. */
export const RIVALRIES: Record<string, Rivalry> = {
  'cascadia-state': { trophy: 'Crosscut Saw', firstYear: 1919, wins: 51, losses: 56, streak: -2 },
  'palouse-state': { trophy: 'Ferry Bell', firstYear: 1904, wins: 64, losses: 58, streak: 1 },
  'desert-mesa': { trophy: 'Copper Kettle', firstYear: 1931, wins: 46, losses: 49, streak: -1 },
  'empire-state-u': { trophy: 'Iron Lantern', firstYear: 1897, wins: 66, losses: 63, streak: -1 },
  'wolverine-state': { trophy: 'Anchor Chain', firstYear: 1899, wins: 60, losses: 67, streak: -3 },
  'erie-valley': { trophy: 'Lighthouse Lamp', firstYear: 1912, wins: 49, losses: 65, streak: -4 },
  'gulf-coastal': { trophy: 'Captain’s Wheel', firstYear: 1908, wins: 55, losses: 63, streak: -2 },
  'peachtree-u': { trophy: 'Peach Crate', firstYear: 1901, wins: 68, losses: 57, streak: 2 },
  'riverbend-u': { trophy: 'Silver Paddle', firstYear: 1915, wins: 52, losses: 59, streak: -1 },
  'high-plains-u': { trophy: 'Branding Iron', firstYear: 1922, wins: 48, losses: 56, streak: -3 },
  'wasatch-state': { trophy: 'Summit Flag', firstYear: 1926, wins: 54, losses: 46, streak: 1 },
  'badlands-tech': { trophy: 'Frozen Boot', firstYear: 1938, wins: 37, losses: 51, streak: -5 },
};
