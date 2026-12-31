import { DIFFICULTY, DIFFICULTY_LABELS } from '../data/difficulty';
import { STARTER_SCHOOLS } from '../data/schools';
import type { GameState, InboxMessage, School, SeasonSummary } from '../types/game';
import { clamp, computeTeamRating } from './ratings';

/** How much less prestigious a school must be to take on a fired AD. */
const STEP_DOWN = 8;
/** How much more prestigious a school must be to count as a better job. */
const STEP_UP = 3;
/** How far above the current program an offer can come from. */
const REACH = 12;
/** Schools the AD ran this recently don't call again. */
const YEARS_BEFORE_RETURN = 5;

/** Up to two smaller programs willing to hire an AD fired from this school. */
export function findSmallerPrograms(schoolId: string): string[] {
  const current = STARTER_SCHOOLS.find((s) => s.id === schoolId);
  if (!current) return [];
  return STARTER_SCHOOLS.filter((s) => s.prestige <= current.prestige - STEP_DOWN)
    .sort((a, b) => b.prestige - a.prestige)
    .slice(0, 2)
    .map((s) => s.id);
}

/** Bigger programs that would consider this AD. Building up the school widens the list. */
export function findBiggerPrograms(school: School, history: SeasonSummary[]): School[] {
  const start = STARTER_SCHOOLS.find((s) => s.id === school.id)?.prestige ?? school.prestige;
  const reach = Math.max(start, school.prestige) + REACH;
  const recent = new Set(history.slice(0, YEARS_BEFORE_RETURN).map((season) => season.schoolName));
  return STARTER_SCHOOLS.filter(
    ({ id, name, prestige }) =>
      id !== school.id && prestige >= start + STEP_UP && prestige <= reach && !recent.has(name)
  );
}

/** Percent chance that a bigger program calls after this season. */
export function jobOfferChance({ wins, expectationWins, postseasonResult = '' }: SeasonSummary): number {
  if (wins < expectationWins) return 0;
  let chance = 15 + (wins - expectationWins) * 10;
  if (postseasonResult.includes('champions')) chance += 15;
  if (postseasonResult.includes('National champions')) chance += 25;
  return clamp(chance, 0, 70);
}

const millions = (amount: number) => `$${(amount / 1_000_000).toFixed(1)}M`;

/** After a good season, a bigger program may offer the AD its job. */
export function createJobOffer(
  school: School,
  history: SeasonSummary[],
  clock: GameState['clock']
): InboxMessage | undefined {
  const programs = findBiggerPrograms(school, history);
  if (programs.length === 0 || Math.random() * 100 >= jobOfferChance(history[0])) return undefined;
  const offer = programs[Math.floor(Math.random() * programs.length)];
  const { financials, conference } = offer;
  const { level, reason } = DIFFICULTY[offer.id];
  const start = STARTER_SCHOOLS.find((s) => s.id === school.id) ?? school;
  const nilBoost = Math.round((start.financials.nilCollectivePool * 0.15) / 100_000) * 100_000;

  return {
    id: `job-offer-${clock.year}`,
    from: 'Renee Whitlock',
    role: 'Executive Search Consultant',
    subject: `${offer.name} Wants You`,
    body: `${offer.name} (${conference.shortName}) is looking for an athletic director, and your ${history[0].wins}-${history[0].losses} season got their attention. Team rating ${computeTeamRating(offer)}, ${millions(financials.cashOnHand)} in cash, and a Board that expects ${offer.expectationWins} wins. ${DIFFICULTY_LABELS[level]}: ${reason} You would start next season. Your legacy comes with you, but everything you built at ${school.name} stays behind.`,
    week: clock.week,
    year: clock.year,
    category: 'finance',
    urgent: true,
    read: false,
    weeksLeft: 2,
    choices: [
      {
        id: 'take-job',
        label: `Take the ${offer.name} job`,
        description: `Leave ${school.name} now. You can’t undo this.`,
        outcomeText: `You are the new athletic director at ${offer.name}.`,
        effects: {},
        takeJob: offer.id,
      },
      {
        id: 'use-offer',
        label: 'Ask your Board to beat it',
        description: 'They may pay up to keep you, or resent being asked.',
        outcomeText: 'Your Board came through, and the donors chipped in.',
        effects: { nilCollectivePool: nilBoost, boosterSupport: 4, boardConfidence: 3 },
        gamble: {
          winChance: clamp(school.stakeholders.boardConfidence, 30, 80),
          loseText: 'The Board called your bluff. You kept your job, but not their goodwill.',
          loseEffects: { boardConfidence: -8, boosterSupport: -3 },
        },
      },
      {
        id: 'stay',
        label: 'Turn it down publicly',
        description: 'Tell everyone you are staying.',
        outcomeText: 'The fans loved hearing you chose them.',
        effects: { fanMorale: 5, boardConfidence: 2 },
      },
    ],
    ifIgnored: {
      effects: { mediaReputation: -3 },
      outcomeText: `${offer.name} hired someone else.`,
    },
  };
}
