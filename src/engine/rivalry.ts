import { RIVALS } from '../data/conferences';
import { dollars, money } from '../data/eventTypes';
import { OPENING_YEAR, RIVALRIES } from '../data/rivalries';
import type { DecisionEffect, GameState, InboxMessage, ScheduledGame } from '../types/game';
import { gameWinChance } from './ratings';

export interface Meeting {
  year: number;
  won: boolean;
  /** Our points first. Missing in years without a recorded score. */
  score?: [us: number, them: number];
  /** Whether the player was the AD that year. */
  isOurs: boolean;
}

export interface RivalrySeries {
  opponent: string;
  trophy: string;
  firstYear: number;
  wins: number;
  losses: number;
  /** Wins in a row, or losses in a row if negative. */
  streak: number;
  holdsTrophy: boolean;
  /** The player's own record in the rivalry at this school. */
  asDirector: { wins: number; losses: number };
  /** Games since the career began, newest first. */
  meetings: Meeting[];
}

type SeriesState = Pick<GameState, 'school' | 'schedule' | 'history' | 'clock'>;

/** Who won in a year the player worked elsewhere. The same answer every time it's asked. */
function wonWithoutUs(schoolId: string, year: number, chance: number): boolean {
  let hash = year;
  for (const letter of schoolId) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 2654435761) >>> 0;
  return hash / 2 ** 32 < chance;
}

/** The all-time series, worked out from the school's past and the player's career. */
export function rivalrySeries({ school, schedule, history, clock }: SeriesState): RivalrySeries {
  const { trophy, firstYear, ...past } = RIVALRIES[school.id];
  const seasons = new Map(
    history
      .filter(({ schoolName }) => (schoolName ?? school.name) === school.name)
      .map((season) => [season.year, season]),
  );
  const meetings: Meeting[] = [];
  for (let year = OPENING_YEAR; year < clock.year; year += 1) {
    const season = seasons.get(year);
    if (!season) {
      const won = wonWithoutUs(school.id, year, past.wins / (past.wins + past.losses));
      meetings.unshift({ year, won, isOurs: false });
    } else if (season.beatRival !== undefined) {
      // Seasons from before the result was recorded are left out
      meetings.unshift({ year, won: season.beatRival, score: season.rivalScore, isOurs: true });
    }
  }
  const game = schedule.find(({ isRivalry }) => isRivalry);
  if (game?.played) {
    meetings.unshift({
      year: clock.year,
      won: game.result === 'W',
      score: [game.teamScore!, game.opponentScore!],
      isOurs: true,
    });
  }

  const count = (list: Meeting[], won: boolean) => list.filter((m) => m.won === won).length;
  const ours = meetings.filter(({ isOurs }) => isOurs);
  const streak = [...meetings].reverse().reduce((run, { won }) => {
    if (won) return run > 0 ? run + 1 : 1;
    return run < 0 ? run - 1 : -1;
  }, past.streak);
  return {
    opponent: RIVALS[school.id],
    trophy,
    firstYear,
    wins: past.wins + count(meetings, true),
    losses: past.losses + count(meetings, false),
    streak,
    holdsTrophy: streak > 0,
    asDirector: { wins: count(ours, true), losses: count(ours, false) },
    meetings,
  };
}

/** The all-time record in words, such as "We lead 61-58 all-time". */
export function describeSeries({ wins, losses }: Pick<RivalrySeries, 'wins' | 'losses'>): string {
  if (wins === losses) return `The series is tied ${wins}-${losses}`;
  return wins > losses
    ? `We lead ${wins}-${losses} all-time`
    : `We trail ${losses}-${wins} all-time`;
}

/** Extra effects when the trophy changes hands. Keeping it, or failing to win it, adds nothing. */
const WON_IT_BACK: DecisionEffect = { fanMorale: 4, boosterSupport: 3, boardConfidence: 2 };
const GAVE_IT_UP: DecisionEffect = { fanMorale: -4, boosterSupport: -3, boardConfidence: -2 };
const BET_WON: DecisionEffect = { fanMorale: 5, mediaReputation: 4 };
const BET_LOST: DecisionEffect = { fanMorale: -5, mediaReputation: -5 };

const totalEffects = (...list: DecisionEffect[]): DecisionEffect => {
  const total: DecisionEffect = {};
  for (const effects of list) {
    for (const [key, amount] of Object.entries(effects) as Array<[keyof DecisionEffect, number]>) {
      total[key] = (total[key] ?? 0) + amount;
    }
  }
  return total;
};

/** What the rivalry game changes, on top of an ordinary rivalry win or loss. */
export function rivalryEffects(
  { result, rivalryPlan }: ScheduledGame,
  heldTrophy: boolean,
): DecisionEffect {
  const won = result === 'W';
  return totalEffects(
    won && !heldTrophy ? WON_IT_BACK : {},
    !won && heldTrophy ? GAVE_IT_UP : {},
    rivalryPlan === 'bet' ? (won ? BET_WON : BET_LOST) : {},
  );
}

/** Rivalry week's decision, which has to be made before the game. */
export function rivalryWeekMessage(state: SeriesState): InboxMessage | null {
  const { school, schedule, clock } = state;
  const game = schedule.find(({ isRivalry }) => isRivalry);
  if (!game || game.played) return null;
  const { opponent, trophy, holdsTrophy, streak, ...record } = rivalrySeries(state);
  const run = Math.abs(streak);
  const cost = money(state, 0.4);
  const odds = gameWinChance(school, game);
  const boosted = gameWinChance(school, { ...game, rivalryPlan: 'push' });
  const history = holdsTrophy
    ? run > 1
      ? `We have won ${run} in a row and hold the ${trophy}.`
      : `We hold the ${trophy} after last year’s win.`
    : run > 1
      ? `They have won ${run} in a row and hold the ${trophy}.`
      : `They hold the ${trophy} after last year’s win.`;

  return {
    id: `rivalry-week-${clock.year}`,
    from: 'Tessa Wynn',
    role: 'Sports Information Director',
    subject: `Rivalry Week: ${opponent}`,
    body: `${game.isHome ? `${opponent} comes to ${school.facilities.stadiumName}` : `We go to ${opponent}`} this week. ${history} ${describeSeries(record)}. We have a ${odds}% chance to win. How do you want to handle the week?`,
    week: clock.week,
    year: clock.year,
    category: 'media',
    urgent: true,
    read: false,
    weeksLeft: 1,
    ifIgnored: {
      effects: { fanMorale: -2 },
      outcomeText: 'You said nothing all week, and fans noticed.',
    },
    choices: [
      {
        id: 'go-all-in',
        label: 'Go all in on this game',
        description: `Extra staff, scouting and practice time for ${dollars(cost)}. It raises our chance to win from ${odds}% to ${boosted}%.`,
        outcomeText: 'The staff worked through the night all week. The team looks ready.',
        effects: { cashOnHand: -cost },
        minCash: cost,
        rivalryPlan: { kind: 'push' },
      },
      {
        id: 'make-a-bet',
        label: `Bet the ${opponent} AD`,
        description: 'The loser wears the winner’s colors on live TV.',
        outcomeText: 'The bet is on, and every sports show is talking about it.',
        effects: {},
        rivalryPlan: { kind: 'bet', ifWon: BET_WON, ifLost: BET_LOST },
      },
      {
        id: 'keep-it-quiet',
        label: 'Treat it like any other week',
        description: 'No speeches and no stunts. The Board likes it that way.',
        outcomeText: 'It was a calm week on campus, and the Board was glad of it.',
        effects: { boardConfidence: 1 },
      },
    ],
  };
}
