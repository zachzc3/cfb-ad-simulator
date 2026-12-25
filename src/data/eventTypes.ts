import type {
  DecisionChoice,
  GameState,
  InboxMessage,
  ScheduledGame,
  SeasonPhase,
} from '../types/game';

/** What an event can react to. */
export type EventContext = Pick<GameState, 'school' | 'schedule' | 'history' | 'clock'>;

type FromContext<T> = T | ((context: EventContext) => T);

export interface EventTemplate {
  id: string;
  phases: SeasonPhase[];
  from: string;
  role: string;
  subject: string;
  body: FromContext<string>;
  category: InboxMessage['category'];
  urgent: boolean;
  choices: FromContext<DecisionChoice[]>;
  /** Only offered when this is true. */
  when?: (context: EventContext) => boolean;
}

/** Local revenue that the dollar amounts in events are written for. */
const TYPICAL_REVENUE = 64_000_000;

/** Scales an amount in millions to the size of the school, in even $100K steps. */
export function money({ school }: EventContext, millions: number): number {
  const size = school.financials.revenueProjected / TYPICAL_REVENUE;
  const scaled = millions * Math.max(0.6, Math.min(1.2, size));
  return Math.max(1, Math.round(scaled * 10)) * 100_000;
}

/** Writes an amount the way event text does, such as $1.5M or $400K. */
export function dollars(amount: number): string {
  return amount >= 1_000_000 ? `$${(amount / 1_000_000).toFixed(1)}M` : `$${amount / 1_000}K`;
}

export function lastGame({ schedule }: EventContext): ScheduledGame | undefined {
  return schedule.filter((game) => game.played).at(-1);
}

/** Current streak: positive for wins, negative for losses. */
export function streak({ schedule }: EventContext): number {
  let count = 0;
  for (const game of schedule.filter((g) => g.played).reverse()) {
    const step = game.result === 'W' ? 1 : -1;
    if (count !== 0 && Math.sign(count) !== step) break;
    count += step;
  }
  return count;
}

export function rivalName({ schedule }: EventContext): string {
  return schedule.find((game) => game.isRivalry)?.opponentName ?? 'our rival';
}

/** Wins above (or below) the target in this school's last finished season. */
export function lastSeasonMargin({ history, school }: EventContext): number | undefined {
  const last = history[0];
  // After a job change, the last season belongs to the old school
  if (!last || (last.schoolName ?? school.name) !== school.name) return undefined;
  return last.wins - last.expectationWins;
}
