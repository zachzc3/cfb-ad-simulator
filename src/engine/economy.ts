import { STARTER_SCHOOLS } from '../data/schools';
import type { Donor, GameState, School } from '../types/game';

/** Yearly growth. Costs outpace income, so standing still slowly loses money. */
export const COST_GROWTH = 0.04;
const REVENUE_GROWTH = 0.02;

/** Share of the NIL pool paid out to players at the end of each season. */
export const NIL_SPEND_RATE = 0.5;
/** Boosters' yearly NIL gift at typical support, as a share of the school's starting pool. */
const NIL_GIFT_RATE = 0.3;

/** How a typical year's local (non-media) revenue splits. */
const TICKET_SHARE = 0.45;
const DONATION_SHARE = 0.35;
const LICENSING_SHARE = 0.2;

/** Share of any yearly surplus the university keeps for the rest of campus. */
export const CAMPUS_SHARE = 0.5;

/** The school as it was before the player arrived: its idea of a normal year. */
function startingSchool(school: School): School {
  return STARTER_SCHOOLS.find((s) => s.id === school.id) ?? school;
}

function attendanceFor(fanMorale: number, winsOverTarget: number): number {
  const percent = Math.round(50 + fanMorale * 0.45 + winsOverTarget * 1.5);
  return Math.max(35, Math.min(100, percent));
}

export interface BudgetProjection {
  projectedWins: number;
  attendance: number; // percent of capacity
  media: number;
  tickets: number;
  donations: number;
  majorGifts: number;
  licensing: number;
  postseason: number;
  revenue: number;
  expenses: number;
  campusShare: number;
  net: number;
}

export interface NilProjection {
  spent: number;
  boosterGifts: number;
  revenueShare: number;
  nextPool: number;
}

type BudgetInputs = Pick<GameState, 'school' | 'schedule' | 'clock' | 'history' | 'postseason' | 'donors'>;

/** Major donors' part of a normal year's donations, split evenly between them. */
const MAJOR_GIFT_SHARE = 0.1;

/** Donors at this mood give their usual amount. */
export const NORMAL_DONOR_MOOD = 60;
/** Below this mood a donor gives nothing. */
export const WITHHOLD_MOOD = 25;

/** A normal year's donations. */
export function donationBaseline(school: School): number {
  const { financials, conference } = school;
  return Math.max(0, financials.revenueProjected - conference.annualMediaPayout) * DONATION_SHARE;
}

/** What a donor gives this year. Unhappy donors give less, and angry ones nothing. */
export function donorGift(school: School, donor: Donor, donorCount: number): number {
  if (donor.mood < WITHHOLD_MOOD) return 0;
  return Math.round((donationBaseline(school) * MAJOR_GIFT_SHARE * (donor.mood / NORMAL_DONOR_MOOD)) / donorCount);
}

/** True once this year's bill and Board review are done. */
export function isSeasonClosed({ history, clock }: Pick<GameState, 'history' | 'clock'>): boolean {
  return history[0]?.year === clock.year;
}

/** Annual allocations lock from kickoff until the year is billed. */
export function isBudgetLocked(state: Pick<GameState, 'history' | 'clock'>): boolean {
  const { phase } = state.clock;
  return (phase === 'regular-season' || phase === 'postseason') && !isSeasonClosed(state);
}

/** Revenue-share dollars reach the NIL pool at half value. */
export function nilFromRevenueShare(amount: number): number {
  return Math.round(amount * 0.5);
}

/** Actual wins plus expected wins from the games left. */
function projectWins(state: BudgetInputs): number {
  const { school, schedule } = state;
  // Between the year-end bill and the new schedule, assume an on-target season.
  if (isSeasonClosed(state)) {
    return school.expectationWins;
  }
  return schedule.reduce(
    (total, game) =>
      total + (game.played ? Number(game.result === 'W') : (game.winProbability ?? 50) / 100),
    0
  );
}

/**
 * The year's budget as it stands today. Once every game is played this is the
 * final bill. `revenueProjected` holds the baseline for a typical year.
 */
export function projectBudget(state: BudgetInputs): BudgetProjection {
  const { financials, stakeholders, conference } = state.school;
  const projectedWins = projectWins(state);
  // Measured against the school's original target, so a raised target doesn't cut revenue.
  const { stakeholders: normal, expectationWins: normalWins } = startingSchool(state.school);
  const winsOverTarget = projectedWins - normalWins;
  const attendance = attendanceFor(stakeholders.fanMorale, winsOverTarget);

  const media = conference.annualMediaPayout;
  const local = Math.max(0, financials.revenueProjected - media);
  const tickets = Math.round((local * TICKET_SHARE * attendance) / attendanceFor(normal.fanMorale, 0));
  const donations = Math.round(
    donationBaseline(state.school) * (1 - MAJOR_GIFT_SHARE) * (1 + (stakeholders.boosterSupport - normal.boosterSupport) * 0.004)
  );
  const licensing = Math.round(local * LICENSING_SHARE * (1 + winsOverTarget * 0.04));

  const postseason = isSeasonClosed(state) ? 0 : (state.postseason?.payout ?? 0);

  const majorGifts = state.donors.reduce(
    (total, donor) => total + donorGift(state.school, donor, state.donors.length),
    0
  );

  const revenue = media + tickets + donations + majorGifts + licensing + postseason;
  const expenses = financials.expensesProjected;
  const campusShare = Math.round(Math.max(0, revenue - expenses) * CAMPUS_SHARE);
  return {
    projectedWins,
    attendance,
    media,
    tickets,
    donations,
    majorGifts,
    licensing,
    postseason,
    revenue,
    expenses,
    campusShare,
    net: revenue - expenses - campusShare,
  };
}

/** What the NIL pool does at the end of the season. */
export function projectNil(school: School): NilProjection {
  const { financials: starting, stakeholders: normal } = startingSchool(school);
  const { nilCollectivePool, revenueShareCap } = school.financials;
  const spent = Math.round(nilCollectivePool * NIL_SPEND_RATE);
  const boosterGifts = Math.round(
    (starting.nilCollectivePool * NIL_GIFT_RATE * school.stakeholders.boosterSupport) /
      normal.boosterSupport
  );
  const revenueShare = nilFromRevenueShare(revenueShareCap - starting.revenueShareCap);
  return {
    spent,
    boosterGifts,
    revenueShare,
    nextPool: Math.max(0, nilCollectivePool - spent + boosterGifts + revenueShare),
  };
}

/** Goodwill from a cash transfer, scaled to what is a big gift at this school. */
export function transferGoodwill(school: School, amount: number): { fans: number; boosters: number } {
  const size = amount / startingSchool(school).financials.nilCollectivePool;
  return { fans: Math.round(size * 6), boosters: Math.round(size * 10) };
}

/** Moves the budget baselines to next year. Mutates the given school. */
export function growBudget(school: School): void {
  const { financials, conference } = school;
  financials.revenueProjected = Math.round(financials.revenueProjected * (1 + REVENUE_GROWTH));
  financials.expensesProjected = Math.round(financials.expensesProjected * (1 + COST_GROWTH));
  conference.annualMediaPayout = Math.round(conference.annualMediaPayout * (1 + REVENUE_GROWTH));
}
