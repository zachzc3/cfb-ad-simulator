import type { CoachCandidate } from '../data/operations';
import type { DecisionEffect, HeadCoach, School } from '../types/game';
import { clamp } from './ratings';

const FIRST_NAMES = [
  'Caleb', 'Derek', 'Andre', 'Wyatt', 'Nolan', 'Tyler', 'Darius', 'Marcus', 'Luke', 'Reggie',
  'Sam', 'Terrence', 'Cole', 'Isaiah', 'Brett', 'Malik', 'Jonah', 'Vince', 'Omar', 'Pete',
];
const LAST_NAMES = [
  'Mercer', 'Vance', 'Cole', 'Brooks', 'Pierce', 'Soto', 'Hartley', 'Okafor', 'Lindqvist', 'Barnes',
  'Delgado', 'Whitaker', 'Fontenot', 'Kealoha', 'Rudd', 'Castellano', 'Boone', 'Tran', 'McCray', 'Ellison',
];

export const COACH_PERKS: Record<HeadCoach['archetype'], { badge: string; detail: string }> = {
  Recruiter: {
    badge: '+1.5 Recruiting',
    detail: 'Adds +1.5 quality points to every signing class.',
  },
  Tactician: {
    badge: '+2 Game-Day Edge',
    detail: 'Adds +2 rating points of game-planning edge on Saturdays.',
  },
  Motivator: {
    badge: 'Locker-Room Lift',
    detail: '+1 extra fan morale on wins and 20% less hot-seat heat after losses.',
  },
  CEO: {
    badge: 'Donor & Media Boost',
    detail: '+15% fundraising proceeds and -8% press conference backfire risk.',
  },
  'Rising Star': {
    badge: 'Fast Learner',
    detail: 'Develops faster while young (age 43 and under).',
  },
};

const BIOS: Record<HeadCoach['archetype'], string[]> = {
  'Rising Star': [
    'Young play-caller with a bright future and no head-coaching experience.',
    'Fast-climbing coordinator. Still learning, but improving every season.',
  ],
  Recruiter: [
    'Relentless closer with deep regional ties and a proven portal pitch.',
    'Living rooms love this coach. Rivals do not.',
  ],
  Tactician: [
    'Game-planner known for squeezing extra wins out of tight rosters.',
    'Film-room obsessive whose defenses travel well.',
  ],
  Motivator: [
    'Players-first leader who thrives turning around bruised locker rooms.',
    'High energy, high standards, and a loyal following.',
  ],
  CEO: [
    'Program builder who commands national media and major donors.',
    'Delegates well, hires better, and has run big operations before.',
  ],
};

const RETIREMENT_AGE = 62;
const CANDIDATE_COUNT = 6;

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const roundSalary = (amount: number) => Math.round(amount / 50_000) * 50_000;

/** What the market pays a coach this good. */
export function marketSalary(overall: number): number {
  return roundSalary(Math.max(800_000, 1_550_000 * Math.exp(0.09 * (overall - 68))));
}

export function contractBuyout(coach: HeadCoach): number {
  if (coach.isInterim) return 0;
  return Math.round(coach.annualSalary * Math.max(1, coach.contractYearsRemaining) * 0.7);
}

export type CoachOutlook = 'Improving' | 'In their prime' | 'Fading';

export function coachOutlook(age: number): CoachOutlook {
  if (age <= 43) return 'Improving';
  return age <= 56 ? 'In their prime' : 'Fading';
}

export function randomName(taken: Set<string>): string {
  let name = '';
  do name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
  while (taken.has(name));
  taken.add(name);
  return name;
}

/** A year's hiring market. Better programs draw better coaches. */
export function generateCandidates(school: School): CoachCandidate[] {
  const taken = new Set([school.headCoach.name]);
  const middle = 47 + school.prestige * 0.42;
  return Array.from({ length: CANDIDATE_COUNT }, (_, index) => {
    // Spread the list so every market has a bargain and a splash hire.
    const overall = clamp(middle - 8 + index * 3.4 + randomInt(-2, 2), 55, 94);
    const age = randomInt(34, 61);
    const archetype: HeadCoach['archetype'] =
      age <= 40 ? 'Rising Star' : pick(['Recruiter', 'Tactician', 'Motivator', 'CEO']);
    const name = randomName(taken);
    return {
      id: name.toLowerCase().replace(' ', '-'),
      name,
      age,
      archetype,
      overall,
      annualSalary: roundSalary(marketSalary(overall) * (0.9 + Math.random() * 0.25)),
      yearsRequested: age >= 57 ? 3 : randomInt(3, 5),
      bio: pick(BIOS[archetype]),
    };
  });
}

/** Puts a new coach in charge and moves the salary difference into the budget. */
export function installCoach(school: School, coach: Omit<HeadCoach, 'buyout'>): void {
  school.financials.expensesProjected += coach.annualSalary - school.headCoach.annualSalary;
  school.headCoach = { ...coach, buyout: 0 };
  school.headCoach.buyout = contractBuyout(school.headCoach);
}

/** Promotes an assistant when the head coach leaves. */
export function appointInterim(school: School): void {
  const overall = clamp(school.headCoach.overall - randomInt(6, 11), 50, 85);
  installCoach(school, {
    name: randomName(new Set([school.headCoach.name])),
    age: randomInt(36, 52),
    archetype: pick(['Recruiter', 'Tactician', 'Motivator']),
    overall,
    annualSalary: 600_000,
    contractYearsRemaining: 1,
    hotSeat: 20,
    isInterim: true,
  });
}

/** Raise needed for the next deal. Final-year and underpaid coaches ask for more. */
export function extensionTerms(coach: HeadCoach): { years: number; raise: number } {
  const market = marketSalary(coach.overall);
  if (coach.isInterim) return { years: 2, raise: Math.max(0, market - coach.annualSalary) };
  const share = coach.contractYearsRemaining <= 1 ? 0.2 : 0.12;
  return {
    years: 2,
    raise: Math.round(
      Math.max(250_000, coach.annualSalary * share, (market - coach.annualSalary) * 0.5)
    ),
  };
}

/** One year of growth or decline, nudged by how the season went. */
export function developCoach(coach: HeadCoach, wins: number, target: number): void {
  const outlook = coachOutlook(coach.age);
  let change =
    outlook === 'Improving'
      ? coach.archetype === 'Rising Star'
        ? randomInt(1, 2)
        : randomInt(0, 2)
      : outlook === 'Fading'
        ? randomInt(-2, 0)
        : randomInt(-1, 1);
  if (wins > target) change += 1;
  else if (wins <= target - 3) change -= 1;
  coach.overall = clamp(coach.overall + change, 45, 97);
}

export function retires(coach: HeadCoach): boolean {
  if (coach.isInterim || coach.age < RETIREMENT_AGE) return false;
  return Math.random() * 100 < (coach.age - RETIREMENT_AGE + 1) * 12;
}

/** Winning coaches who have outgrown the program draw offers. Long deals scare suitors off. */
export function drawsOffer(school: School, wins: number, target: number): boolean {
  const coach = school.headCoach;
  if (coach.isInterim || coach.contractYearsRemaining < 2 || coach.overall < 70) return false;
  let chance = 8 + (coach.overall - school.prestige) * 1.5 + (wins - target) * 6;
  if (coach.contractYearsRemaining >= 4) chance /= 2;
  return Math.random() * 100 < clamp(chance, 0, 45);
}

/** Pay bump that keeps a coach who has an offer from a bigger school. */
export function matchOfferEffects(coach: HeadCoach): DecisionEffect {
  const raise = Math.max(coach.annualSalary * 0.25, marketSalary(coach.overall) * 1.1 - coach.annualSalary);
  return { annualSalary: roundSalary(raise), fanMorale: 4, coachHotSeat: -8 };
}
