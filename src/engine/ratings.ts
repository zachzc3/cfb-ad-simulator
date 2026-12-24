import type { School } from '../types/game';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function computeTeamRating(school: School): number {
  const nilFactor = Math.min(18, school.financials.nilCollectivePool / 1_200_000);
  const facilityAvg =
    (school.facilities.stadiumGrade +
      school.facilities.trainingFacilityGrade +
      school.facilities.lockerRoomGrade) /
    3;
  const rating =
    school.headCoach.overall * 0.42 +
    school.prestige * 0.25 +
    facilityAvg * 0.18 +
    nilFactor * 0.9;
  return clamp(rating, 40, 99);
}

export function calculateWinProbability(
  school: School,
  opponentRating: number,
  isHome: boolean
): number {
  return winChance(computeTeamRating(school), opponentRating, isHome ? 4 : -2);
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
