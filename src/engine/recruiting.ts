import { CONF_OPPONENTS } from '../data/conferences';
import { STARTER_SCHOOLS } from '../data/schools';
import type {
  GameState,
  PortalPlayer,
  Roster,
  School,
  SeasonSummary,
  SigningClass,
  StarPlayer,
} from '../types/game';
import { randomName } from './coaches';
import { conferenceTeams } from './league';
import { STAR_SLOTS, clamp, coreRating } from './ratings';

const POSITIONS = [
  'Quarterback', 'Running back', 'Receiver', 'Tight end', 'Left tackle',
  'Edge rusher', 'Defensive tackle', 'Linebacker', 'Cornerback', 'Safety',
];

export const IMPACT_LABELS = ['', 'Solid starter', 'Key starter', 'Star', 'Elite'];
export const CLASS_YEARS = ['', 'Freshman', 'Sophomore', 'Junior', 'Senior'];
const MAX_IMPACT = 4;
export const SENIOR = 4;

/** Percent chance that a key player tests the portal. The best get the most calls. */
const PORTAL_CHANCE = [0, 0, 35, 45, 55];
const PORTAL_TARGETS = 4;
export const MAX_TRANSFERS = 2;

/** How much of a program's rise or fall since the AD arrived shows up in its classes. */
const PROGRAM_PULL = 0.4;
const SEASON_PULL = 0.4;
const MAX_CLASS_SWING = 8;

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const startingSchool = (school: School) => STARTER_SCHOOLS.find((s) => s.id === school.id) ?? school;

/** Usual strength of every team in the country except this one. */
function rivalRatings(school: School): number[] {
  return Object.keys(CONF_OPPONENTS)
    .flatMap(conferenceTeams)
    .filter(({ name }) => name !== school.name)
    .map(({ baseRating }) => baseRating);
}

export const PROGRAM_COUNT = 36;

/** Where a class this far above or below the school's usual ranks nationally. */
function classRank(school: School, quality: number, luck = 0): number {
  const strength = coreRating(startingSchool(school)) + quality;
  return 1 + rivalRatings(school).filter((r) => r + (Math.random() * 2 - 1) * luck > strength).length;
}

export function createStar(impact: number, year: number, taken: Set<string>): StarPlayer {
  const name = randomName(taken);
  return { id: name.toLowerCase().replace(' ', '-'), name, position: pick(POSITIONS), year, impact };
}

/** A roster that is exactly what this school usually has. */
export function createRoster(school: School, year: number): Roster {
  const taken = new Set([school.headCoach.name]);
  return {
    classes: [1, 2, 3, 4].map((age) => ({
      year: year - age,
      quality: 0,
      rank: classRank(school, 0, 4),
    })),
    stars: [
      createStar(3, 4, taken),
      createStar(2, 3, taken),
      createStar(2, 3, taken),
      createStar(2, 2, taken),
      createStar(1, 2, taken),
    ],
  };
}

export interface RecruitingPlan {
  id: 'extra' | 'all-in';
  label: string;
  description: string;
  share: number; // of yearly expenses
  boost: number;
}

export const RECRUITING_PLANS: RecruitingPlan[] = [
  {
    id: 'extra',
    label: 'Extra trips',
    description: 'More visits and a bigger travel budget.',
    share: 0.01,
    boost: 1.5,
  },
  {
    id: 'all-in',
    label: 'All-in push',
    description: 'Private flights, big official visits and a full recruiting staff.',
    share: 0.025,
    boost: 3,
  },
];

export function planCost(school: School, plan: RecruitingPlan): number {
  return Math.round((school.financials.expensesProjected * plan.share) / 100_000) * 100_000;
}

/** Pays for this year's recruiting push. Once a year, before the class signs. */
export function fundRecruiting(state: GameState, planId: RecruitingPlan['id']): GameState {
  const plan = RECRUITING_PLANS.find(({ id }) => id === planId);
  const { roster, financials } = state.school;
  if (!plan || !roster || roster.plan || state.fired) return state;
  const cost = planCost(state.school, plan);
  if (financials.cashOnHand < cost) return state;
  return {
    ...state,
    school: {
      ...state.school,
      financials: { ...financials, cashOnHand: financials.cashOnHand - cost },
      roster: { ...roster, plan: planId },
    },
    log: [
      `${state.clock.year}: Paid $${(cost / 1e6).toFixed(1)}M for recruiting (${plan.label.toLowerCase()}).`,
      ...state.log,
    ].slice(0, 60),
  };
}

/** How the next class compares with the school's usual one, before luck and this season's results. */
function classOutlook(school: School): number {
  const start = startingSchool(school);
  const recruiter = (s: School) => Number(s.headCoach.archetype === 'Recruiter') * 1.5;
  const plan = RECRUITING_PLANS.find(({ id }) => id === school.roster?.plan);
  return (
    (coreRating(school) - coreRating(start)) * PROGRAM_PULL +
    recruiter(school) -
    recruiter(start) +
    (plan?.boost ?? 0)
  );
}

export function projectedRank(school: School): number {
  return classRank(school, classOutlook(school));
}

function signClass(school: School, season: SeasonSummary): SigningClass {
  const luck = Math.random() * 4 - 2;
  const results = (season.wins - season.expectationWins) * SEASON_PULL;
  const raw = classOutlook(school) + results + luck;
  const quality =
    Math.round(Math.max(-MAX_CLASS_SWING, Math.min(MAX_CLASS_SWING, raw)) * 10) / 10;
  return { year: season.year, quality, rank: classRank(school, quality, 2) };
}

/** NIL price of a player: more for better players and richer programs. */
function askingPrice(school: School, impact: number): number {
  const perPoint = 200_000 + startingSchool(school).financials.nilCollectivePool * 0.02;
  return Math.round((perPoint * impact * (0.7 + Math.random() * 0.7)) / 50_000) * 50_000;
}

/** Opens the transfer portal once the season ends. Seniors are leaving anyway. Mutates the school. */
export function openPortal(school: School): void {
  const { roster } = school;
  if (!roster) return;
  const taken = new Set([school.headCoach.name, ...roster.stars.map(({ name }) => name)]);
  roster.portal = {
    leaving: roster.stars
      .filter((star) => star.year < SENIOR && Math.random() * 100 < PORTAL_CHANCE[star.impact])
      .map((star) => ({ ...star, price: askingPrice(school, star.impact) })),
    available: Array.from({ length: PORTAL_TARGETS }, (_, i) => {
      const impact = i === 0 ? randomInt(3, MAX_IMPACT) : randomInt(2, 3);
      return { ...createStar(impact, randomInt(1, 3), taken), price: askingPrice(school, impact) };
    }),
    signed: [],
  };
}

type PortalList = 'leaving' | 'available';

/** Pays a player to stay, or to come here from another school. */
export function payPlayer(state: GameState, list: PortalList, playerId: string): GameState {
  const { roster, financials } = state.school;
  const portal = roster?.portal;
  const player = portal?.[list].find(({ id }) => id === playerId);
  if (!roster || !portal || !player || state.fired) return state;
  if (financials.nilCollectivePool < player.price) return state;
  if (list === 'available' && portal.signed.length >= MAX_TRANSFERS) return state;

  const others = (players: PortalPlayer[]) => players.filter(({ id }) => id !== playerId);
  const { price, ...star } = player;
  return {
    ...state,
    school: {
      ...state.school,
      financials: { ...financials, nilCollectivePool: financials.nilCollectivePool - price },
      roster: {
        ...roster,
        portal: {
          ...portal,
          [list]: others(portal[list]),
          signed: list === 'available' ? [...portal.signed, star] : portal.signed,
        },
      },
    },
    log: [
      `${state.clock.year} Portal: ${list === 'leaving' ? 'kept' : 'signed'} ${player.name} for $${(price / 1e6).toFixed(2)}M in NIL.`,
      ...state.log,
    ].slice(0, 60),
  };
}

export interface RosterNews {
  signing: SigningClass;
  graduated: StarPlayer[];
  left: StarPlayer[];
  joined: StarPlayer[];
  emerged: StarPlayer[];
}

/** Closes the portal, signs the new class and moves everyone up a year. Mutates the school. */
export function turnOverRoster(school: School, season: SeasonSummary): RosterNews | undefined {
  const { roster } = school;
  if (!roster) return undefined;
  const signing = signClass(school, season);
  const leaving = new Set(roster.portal?.leaving.map(({ id }) => id));
  const joined = roster.portal?.signed ?? [];
  const graduated = roster.stars.filter(({ year }) => year >= SENIOR);
  const left = roster.stars.filter(({ id }) => leaving.has(id));

  const returning = [
    ...roster.stars.filter((star) => star.year < SENIOR && !leaving.has(star.id)),
    ...joined,
  ].map((star) => ({
    ...star,
    stats: undefined,
    year: star.year + 1,
    impact: Math.min(MAX_IMPACT, star.impact + Number(Math.random() < 0.3)),
  }));
  const kept = returning.sort((a, b) => b.impact - a.impact).slice(0, STAR_SLOTS);

  // Good classes produce better replacements a couple of years later
  const classes = [signing, ...roster.classes].slice(0, 4);
  const upperClass = classes[2]?.quality ?? 0;
  const taken = new Set([school.headCoach.name, ...kept.map(({ name }) => name)]);
  const emerged = Array.from({ length: STAR_SLOTS - kept.length }, (_, i) => {
    // A player lost to the portal leaves a hole nobody was ready to fill
    const ready = i >= left.length;
    const impact = ready ? clamp(randomInt(1, 3) + upperClass / 3, 1, MAX_IMPACT) : 1;
    return createStar(impact, randomInt(2, 3), taken);
  });

  school.roster = { classes, stars: [...kept, ...emerged].sort((a, b) => b.impact - a.impact) };
  return { signing, graduated, left, joined, emerged };
}
