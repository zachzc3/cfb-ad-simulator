import type { GameState, InboxMessage, SeasonPhase } from '../types/game';
import { STARTER_SCHOOLS } from '../data/schools';

export const SAVE_VERSION = 1;

function createInitialInbox(year: number): InboxMessage[] {
  return [
    {
      id: 'welcome-board',
      from: 'Dr. Elena Morales',
      role: 'University President',
      subject: 'Welcome to the Athletic Director Chair',
      body: 'The Board of Regents expects financial stability, clean compliance, and a football program competing for conference titles. Send us your strategic priorities before fall camp.',
      week: 1,
      year,
      category: 'finance',
      urgent: true,
      read: false,
    },
    {
      id: 'booster-nil',
      from: 'Harlan Vance',
      role: 'Lead Booster, Summit Club',
      subject: 'NIL Collective Competitiveness',
      body: 'Our donors are willing to step up for the right plan, but they want to see momentum in recruiting and a serious commitment to keeping our starting roster intact.',
      week: 1,
      year,
      category: 'booster',
      urgent: false,
      read: false,
    },
  ];
}

export function createInitialGameState(): GameState {
  const school = structuredClone(STARTER_SCHOOLS[0]);
  const year = 2026;

  return {
    version: SAVE_VERSION,
    adName: 'Director',
    clock: {
      year,
      week: 1,
      phase: 'offseason',
    },
    school,
    inbox: createInitialInbox(year),
    log: [`${year} Offseason, Week 1: Took over as Athletic Director of ${school.name}.`],
    activeTab: 'dashboard',
  };
}

const PHASE_LABELS: Record<SeasonPhase, string> = {
  offseason: 'Offseason',
  spring: 'Spring Ball',
  preseason: 'Preseason Camp',
  'regular-season': 'Regular Season',
  postseason: 'Postseason',
  'coaching-carousel': 'Coaching Carousel',
};

export function formatPhase(phase: SeasonPhase): string {
  return PHASE_LABELS[phase];
}

function getNextClock(state: GameState): GameState['clock'] {
  const { year, week, phase } = state.clock;
  const maxWeeks: Record<SeasonPhase, number> = {
    offseason: 4,
    spring: 4,
    preseason: 4,
    'regular-season': 12,
    postseason: 4,
    'coaching-carousel': 4,
  };
  const order: SeasonPhase[] = [
    'offseason',
    'spring',
    'preseason',
    'regular-season',
    'postseason',
    'coaching-carousel',
  ];

  if (week < maxWeeks[phase]) {
    return { year, week: week + 1, phase };
  }

  const nextIdx = (order.indexOf(phase) + 1) % order.length;
  const nextPhase = order[nextIdx];
  const nextYear = nextPhase === 'offseason' ? year + 1 : year;
  return { year: nextYear, week: 1, phase: nextPhase };
}

export function advanceWeek(state: GameState): GameState {
  const nextClock = getNextClock(state);
  const entry = `${nextClock.year} ${formatPhase(nextClock.phase)}, Week ${nextClock.week}: Advanced calendar.`;

  return {
    ...state,
    clock: nextClock,
    log: [entry, ...state.log].slice(0, 50),
  };
}

export function formatCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}$${abs.toLocaleString()}`;
}
