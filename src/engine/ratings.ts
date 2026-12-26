import type { Roster, School, ScheduledGame } from '../types/game';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/** Share of the roster's strength that comes from each class, newest first. */
export const CLASS_WEIGHTS = [0.1, 0.25, 0.35, 0.3];
export const STAR_SLOTS = 5;
/** Total impact of a typical school's key players. */
export const NORMAL_IMPACT = 10;
/** Team-rating points per point of impact. */
export const IMPACT_VALUE = 0.5;
const MAX_ROSTER_SWING = 7;

/** Rating points the roster adds or costs, compared with what the school usually has. */
export function rosterBonus(roster: Roster | undefined): number {
  if (!roster) return 0;
  const depth = roster.classes.reduce(
    (total, { quality }, index) => total + quality * (CLASS_WEIGHTS[index] ?? 0),
    0
  );
  const impact = roster.stars.reduce((total, star) => total + star.impact, 0) - NORMAL_IMPACT;
  return Math.max(-MAX_ROSTER_SWING, Math.min(MAX_ROSTER_SWING, depth + impact * IMPACT_VALUE));
}

/** Everything but the roster: coach, prestige, facilities and NIL. */
export function coreRating(school: School): number {
  const nilFactor = Math.min(18, school.financials.nilCollectivePool / 1_200_000);
  const facilityAvg =
    (school.facilities.stadiumGrade +
      school.facilities.trainingFacilityGrade +
      school.facilities.lockerRoomGrade) /
    3;
  return (
    school.headCoach.overall * 0.42 +
    school.prestige * 0.25 +
    facilityAvg * 0.18 +
    nilFactor * 0.9
  );
}

export function computeTeamRating(school: School): number {
  return clamp(coreRating(school) + rosterBonus(school.roster), 40, 99);
}

export function calculateWinProbability(
  school: School,
  opponentRating: number,
  isHome: boolean
): number {
  return winChance(computeTeamRating(school), opponentRating, isHome ? 4 : -2);
}

/** Rating points that going all in adds for the rivalry game. */
const RIVALRY_PUSH = 2;

/** Percent chance to win a game on the schedule. */
export function gameWinChance(
  school: School,
  game: Pick<ScheduledGame, 'opponentRating' | 'isHome' | 'rivalryPlan'>
): number {
  const push = game.rivalryPlan === 'push' ? RIVALRY_PUSH : 0;
  return calculateWinProbability(school, game.opponentRating - push, game.isHome);
}

/** Percent chance that a team wins. The edge is home-field points; 0 is a neutral site. */
export function winChance(teamRating: number, opponentRating: number, edge = 0): number {
  return clamp(50 + (teamRating + edge - opponentRating) * 2.7, 5, 95);
}

/** Postseason games are less predictable, so the better team's edge counts for less. */
export function postseasonWinChance(teamRating: number, opponentRating: number): number {
  return clamp(50 + (teamRating - opponentRating) * 1.8, 5, 95);
}

export function simulateScore(won: boolean, teamRating: number, oppRating: number): [number, number] {
  const diff = teamRating - oppRating;
  const baseWinner = clamp(24 + Math.max(0, diff * 0.35) + Math.random() * 18, 17, 52);
  const margin = clamp(3 + Math.random() * (won ? 17 : 14), 1, 31);
  const loserScore = Math.max(3, baseWinner - margin);
  return won ? [baseWinner, loserScore] : [loserScore, baseWinner];
}
