import { FACILITY_PROJECTS } from '../data/operations';
import type {
  Donor,
  DonorWish,
  GameClock,
  GameState,
  Postseason,
  ScheduledGame,
  School,
} from '../types/game';
import { NORMAL_DONOR_MOOD, donationBaseline } from './economy';
import { clamp, gameWinChance } from './ratings';

const WISH_GRANTED = { mood: 15, support: 3 };
const WISH_MISSED = { mood: -12, support: -2 };

const DRIVE_RATE = 0.02;
const DRIVE_SUPPORT_COST = 4;

const DONOR_PROFILES = [
  { name: 'Harlan Vance', title: 'Lead Booster, Summit Club' },
  { name: 'Priya Raman', title: 'Tech Founder and Alum' },
  { name: 'Walt Kessler', title: 'Construction Magnate' },
];

const randomItem = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

function pickWish(school: School, taken: DonorWish['kind'][]): DonorWish {
  const buildable = FACILITY_PROJECTS.filter((p) => school.facilities[p.key] < 90);
  const project = buildable.length > 0 ? randomItem(buildable) : undefined;
  const nilTarget = Math.max(1, Math.round((school.financials.nilCollectivePool * 0.25) / 1e6)) * 1e6;
  const coach = school.headCoach;

  const wishes: DonorWish[] = [
    { kind: 'rival', text: 'Beat our rival this season.' },
    { kind: 'wins', text: `Win at least ${school.expectationWins} games.` },
    { kind: 'bowl', text: 'Take us to a bowl or the playoff.' },
    { kind: 'nil', text: `Move $${nilTarget / 1e6}M into the NIL pool.`, amount: nilTarget },
  ];
  if (project) wishes.push({ kind: 'facility', text: `Build: ${project.label}.`, facilityKey: project.key });
  if (coach.isInterim || coach.hotSeat >= 50) {
    wishes.push({ kind: 'coach', text: 'Hire a new head coach.' });
  }
  return randomItem(wishes.filter((wish) => !taken.includes(wish.kind)));
}

function assignWishes(school: School, donors: Donor[]): Donor[] {
  const taken: DonorWish['kind'][] = [];
  return donors.map((donor) => {
    const wish = pickWish(school, taken);
    taken.push(wish.kind);
    return { ...donor, wish };
  });
}

export function createDonors(school: School): Donor[] {
  return assignWishes(
    school,
    DONOR_PROFILES.map((profile) => ({
      ...profile,
      mood: NORMAL_DONOR_MOOD,
      wish: { kind: 'wins', text: '' },
    }))
  );
}

function addSupport(school: School, amount: number): void {
  school.stakeholders.boosterSupport = clamp(school.stakeholders.boosterSupport + amount, 0, 100);
}

/** Marks a wish as done the moment the AD delivers it. Changes the school's support. */
export function grantWish(
  donors: Donor[],
  school: School,
  isGranted: (wish: DonorWish) => boolean
): Donor[] {
  return donors.map((donor) => {
    if (donor.wish.done || !isGranted(donor.wish)) return donor;
    addSupport(school, WISH_GRANTED.support);
    return {
      ...donor,
      mood: clamp(donor.mood + WISH_GRANTED.mood, 0, 100),
      wish: { ...donor.wish, done: true },
    };
  });
}

/** Counts NIL transfers toward any donor who asked for them. */
export function creditNilWish(donors: Donor[], school: School, amount: number): Donor[] {
  const credited = donors.map((donor) =>
    donor.wish.kind === 'nil' && !donor.wish.done
      ? { ...donor, wish: { ...donor.wish, progress: (donor.wish.progress ?? 0) + amount } }
      : donor
  );
  return grantWish(
    credited,
    school,
    (wish) => wish.kind === 'nil' && (wish.progress ?? 0) >= (wish.amount ?? 0)
  );
}

/** Settles the season's wishes, then hands out new ones. Changes the school's support. */
export function reviewDonors(
  donors: Donor[],
  school: School,
  schedule: ScheduledGame[],
  postseason: Postseason | undefined,
  metWinTarget: boolean
): { donors: Donor[]; happy: string[]; unhappy: string[] } {
  const beatRival = schedule.some((game) => game.isRivalry && game.result === 'W');
  const madePostseason = Boolean(
    postseason?.bowl ||
      postseason?.bracket[0]?.some((game) => game.teams.some((team) => team.isPlayer))
  );
  const settled = grantWish(
    donors,
    school,
    ({ kind }) =>
      (kind === 'rival' && beatRival) ||
      (kind === 'bowl' && madePostseason) ||
      (kind === 'wins' && metWinTarget)
  ).map((donor) => {
    if (donor.wish.done) return donor;
    addSupport(school, WISH_MISSED.support);
    return { ...donor, mood: clamp(donor.mood + WISH_MISSED.mood, 0, 100) };
  });
  return {
    donors: assignWishes(school, settled),
    happy: settled.filter((d) => d.wish.done).map((d) => d.name),
    unhappy: settled.filter((d) => !d.wish.done).map((d) => d.name),
  };
}

function winStreak(schedule: ScheduledGame[]): number {
  let streak = 0;
  for (const game of schedule.filter((g) => g.played).reverse()) {
    if (game.result !== 'W') break;
    streak += 1;
  }
  return streak;
}

/** One drive a year. It raises more with happy boosters, a CEO coach, and a winning streak. */
export function fundraisingEstimate({
  school,
  schedule,
}: Pick<GameState, 'school' | 'schedule'>): { amount: number; streak: number; ceoBonus: boolean } {
  const streak = Math.min(4, winStreak(schedule));
  const ceoBonus = school.headCoach.archetype === 'CEO';
  const amount =
    donationBaseline(school) *
    DRIVE_RATE *
    (school.stakeholders.boosterSupport / 70) *
    (1 + streak * 0.15) *
    (ceoBonus ? 1.15 : 1);
  return { amount: Math.round(amount / 10_000) * 10_000, streak, ceoBonus };
}

export function canHoldDrive(state: GameState): boolean {
  return state.outreach.driveYear !== state.clock.year;
}

export function holdFundraisingDrive(state: GameState, target: 'cash' | 'nil'): GameState {
  if (!canHoldDrive(state)) return state;
  const { amount } = fundraisingEstimate(state);
  const school = structuredClone(state.school);
  if (target === 'cash') school.financials.cashOnHand += amount;
  else school.financials.nilCollectivePool += amount;
  addSupport(school, -DRIVE_SUPPORT_COST);
  return {
    ...state,
    school,
    // More NIL money can lift the team's rating
    schedule: state.schedule.map((game) =>
      game.played
        ? game
        : {
            ...game,
            winProbability: gameWinChance(school, game),
          }
    ),
    outreach: { ...state.outreach, driveYear: state.clock.year },
  };
}

export type PressLine = 'back-coach' | 'rally-fans' | 'promise-wins';

interface PressOption {
  id: PressLine;
  label: string;
  description: string;
  good: Partial<Record<PressTarget, number>>;
  bad: Partial<Record<PressTarget, number>>;
}
type PressTarget = 'fanMorale' | 'boosterSupport' | 'boardConfidence' | 'mediaReputation' | 'hotSeat';

export const PRESS_OPTIONS: PressOption[] = [
  {
    id: 'back-coach',
    label: 'Back your coach',
    description: 'Take the heat off the sideline.',
    good: { hotSeat: -8, mediaReputation: 2 },
    bad: { boosterSupport: -4, mediaReputation: -4 },
  },
  {
    id: 'rally-fans',
    label: 'Rally the fans',
    description: 'Talk up the atmosphere and fill some seats.',
    good: { fanMorale: 4, mediaReputation: 2 },
    bad: { boardConfidence: -3, mediaReputation: -4 },
  },
  {
    id: 'promise-wins',
    label: 'Promise big things',
    description: 'Donors love ambition, until you miss.',
    good: { boosterSupport: 4, fanMorale: 2, mediaReputation: 2 },
    bad: { hotSeat: 8, boardConfidence: -4, mediaReputation: -4 },
  },
];

/** Percent chance a press conference goes badly. A friendly press corps or CEO coach lowers it. */
export function pressRisk(school: School): number {
  const ceoReduction = school.headCoach.archetype === 'CEO' ? 8 : 0;
  return clamp(60 - school.stakeholders.mediaReputation * 0.5 - ceoReduction, 8, 55);
}

const pressKey = (clock: GameClock) => `${clock.year}-${clock.phase}`;

export function canHoldPress(state: GameState): boolean {
  return state.outreach.pressKey !== pressKey(state.clock);
}

export function holdPressConference(state: GameState, line: PressLine): GameState {
  const option = PRESS_OPTIONS.find((o) => o.id === line);
  if (!option || !canHoldPress(state)) return state;
  const backfired = Math.random() * 100 < pressRisk(state.school);
  const school = structuredClone(state.school);
  const changes = Object.entries(backfired ? option.bad : option.good) as Array<[PressTarget, number]>;
  for (const [target, amount] of changes) {
    if (target === 'hotSeat') {
      school.headCoach.hotSeat = clamp(school.headCoach.hotSeat + amount, 0, 100);
    } else {
      school.stakeholders[target] = clamp(school.stakeholders[target] + amount, 0, 100);
    }
  }
  return {
    ...state,
    school,
    outreach: {
      ...state.outreach,
      pressKey: pressKey(state.clock),
      pressResult: { line: option.label, backfired },
    },
  };
}
