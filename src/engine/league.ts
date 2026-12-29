import { CONF_OPPONENTS, type ConferenceOpponent } from '../data/conferences';
import { STARTER_SCHOOLS } from '../data/schools';
import type { LeagueTeam, ScheduledGame, School } from '../types/game';
import { computeTeamRating, winChance } from './ratings';

/** Week 4 opens conference play for the rivals; the player starts a week later. */
const FIRST_LEAGUE_WEEK = 4;

export interface StandingsRow extends LeagueTeam {
  isPlayer: boolean;
}

/** Every team in a conference, playable or not, at its usual strength. */
export function conferenceTeams(conferenceId: string): ConferenceOpponent[] {
  const opponents = CONF_OPPONENTS[conferenceId];
  const listed = new Set(opponents.map(({ name }) => name));
  const others = STARTER_SCHOOLS.filter(
    ({ name, conference }) => conference.id === conferenceId && !listed.has(name)
  ).map((school) => ({
    name: school.name,
    mascot: school.mascot,
    baseRating: computeTeamRating(school),
  }));
  return [...opponents, ...others];
}

/** Rivals in the order the player faces them, which also sets their own schedules. */
export function createLeague(schedule: ScheduledGame[]): LeagueTeam[] {
  return schedule
    .filter((game) => game.isConference)
    .map((game) => ({
      name: game.opponentName,
      mascot: game.opponentMascot,
      rating: game.opponentRating,
      wins: 0,
      losses: 0,
      confWins: 0,
      confLosses: 0,
      beat: [],
    }));
}

function recordLeagueGame(winner: LeagueTeam, loser: LeagueTeam): void {
  winner.wins += 1;
  winner.confWins += 1;
  winner.beat.push(loser.name);
  loser.losses += 1;
  loser.confLosses += 1;
}

/**
 * Plays every rival's game for one week. In a round robin, two teams meet in the
 * round equal to the sum of their slots (mod team count). The player is slot 0,
 * so rival N plays the player in round N, exactly as the schedule has it.
 */
export function playLeagueWeek(
  league: LeagueTeam[],
  schedule: ScheduledGame[],
  week: number
): LeagueTeam[] {
  const next = structuredClone(league);
  const teamCount = next.length + 1;
  const round = week - FIRST_LEAGUE_WEEK;

  next.forEach((team, index) => {
    const slot = index + 1;
    const opponentSlot = (((round - slot) % teamCount) + teamCount) % teamCount;

    if (round < 0 || opponentSlot === slot) {
      // Off week in conference play: a non-conference game against a weaker team.
      if (Math.random() * 100 < winChance(team.rating, team.rating - 5)) team.wins += 1;
      else team.losses += 1;
    } else if (opponentSlot === 0) {
      const game = schedule.find((g) => g.week === week);
      if (game?.result === 'L') {
        team.wins += 1;
        team.confWins += 1;
      } else if (game?.result === 'W') {
        team.losses += 1;
        team.confLosses += 1;
      }
    } else if (slot < opponentSlot) {
      const opponent = next[opponentSlot - 1];
      if (Math.random() * 100 < winChance(team.rating, opponent.rating)) {
        recordLeagueGame(team, opponent);
      } else {
        recordLeagueGame(opponent, team);
      }
    }
  });
  return next;
}

/** Orders by conference record, then results among the tied teams, then overall wins. */
export function sortStandings<T extends LeagueTeam>(teams: T[]): T[] {
  const margin = (team: T) => team.confWins - team.confLosses;
  const winsOverTied = (team: T) =>
    teams.filter((other) => margin(other) === margin(team) && team.beat.includes(other.name)).length;
  return [...teams].sort(
    (a, b) =>
      margin(b) - margin(a) ||
      winsOverTied(b) - winsOverTied(a) ||
      b.wins - a.wins ||
      b.rating - a.rating
  );
}

export function buildStandings(
  school: School,
  playerRating: number,
  league: LeagueTeam[],
  schedule: ScheduledGame[]
): StandingsRow[] {
  const playerGames = schedule.filter((game) => game.isConference && game.played);
  const player: StandingsRow = {
    name: school.name,
    mascot: school.mascot,
    rating: playerRating,
    ...school.record,
    beat: playerGames.filter((g) => g.result === 'W').map((g) => g.opponentName),
    isPlayer: true,
  };
  const lostTo = new Set(playerGames.filter((g) => g.result === 'L').map((g) => g.opponentName));
  const rivals = league.map((team) => ({
    ...team,
    beat: lostTo.has(team.name) ? [...team.beat, school.name] : team.beat,
    isPlayer: false,
  }));
  return sortStandings([player, ...rivals]);
}

/** Plays a full season for a conference the player isn't in. */
export function simulateLeague(teams: Array<Pick<LeagueTeam, 'name' | 'mascot' | 'rating'>>): LeagueTeam[] {
  const league: LeagueTeam[] = teams.map((team) => ({
    ...team,
    wins: 0,
    losses: 0,
    confWins: 0,
    confLosses: 0,
    beat: [],
  }));
  league.forEach((team, index) => {
    for (let game = 0; game < 4; game += 1) {
      if (Math.random() * 100 < winChance(team.rating, team.rating - 5)) team.wins += 1;
      else team.losses += 1;
    }
    for (const opponent of league.slice(index + 1)) {
      if (Math.random() * 100 < winChance(team.rating, opponent.rating)) {
        recordLeagueGame(team, opponent);
      } else {
        recordLeagueGame(opponent, team);
      }
    }
  });
  return sortStandings(league);
}

export interface NationalRankingRow {
  rank: number;
  name: string;
  conference: string;
  rating: number;
  wins: number;
  losses: number;
  isPlayer: boolean;
  projected: boolean;
  inPlayoffCut: boolean;
}

export interface ConferenceSummary {
  id: string;
  name: string;
  shortName: string;
  tier: School['conference']['tier'];
  annualMediaPayout: number;
  avgRating: number;
  teamCount: number;
}

/** Summary of all four conferences for side-by-side comparison. */
export function getConferenceDirectory(): ConferenceSummary[] {
  const seen = new Set<string>();
  const list: ConferenceSummary[] = [];
  for (const school of STARTER_SCHOOLS) {
    const { conference } = school;
    if (seen.has(conference.id)) continue;
    seen.add(conference.id);
    const teams = conferenceTeams(conference.id);
    const avgRating = Math.round(
      teams.reduce((sum, team) => sum + team.baseRating, 0) / Math.max(1, teams.length)
    );
    list.push({
      id: conference.id,
      name: conference.name,
      shortName: conference.shortName,
      tier: conference.tier,
      annualMediaPayout: conference.annualMediaPayout,
      avgRating,
      teamCount: teams.length,
    });
  }
  return list.sort((a, b) => b.annualMediaPayout - a.annualMediaPayout);
}

/**
 * Country-wide rankings for the Playoff Watch / Top 12.
 * Uses actual postseason contenders once set, or a deterministic projection
 * across all four conferences during the season so the player can track bubble status.
 */
export function buildNationalRankings(
  school: School,
  league: LeagueTeam[],
  schedule: ScheduledGame[],
  postseasonContenders?: Array<{
    name: string;
    conference: string;
    rating: number;
    wins: number;
    losses: number;
    isPlayer: boolean;
  }>
): NationalRankingRow[] {
  if (postseasonContenders && postseasonContenders.length > 0) {
    const score = (team: { wins: number; rating: number }) => team.wins * 3 + team.rating * 0.3;
    return [...postseasonContenders]
      .sort((a, b) => score(b) - score(a))
      .map((team, idx) => ({
        rank: idx + 1,
        ...team,
        projected: false,
        inPlayoffCut: idx < 8,
      }));
  }

  const playerRating = computeTeamRating(school);
  const gamesPlayed = schedule.filter((g) => g.played).length;
  const ownConference = buildStandings(school, playerRating, league, schedule).map((row) => ({
    name: row.name,
    conference: school.conference.shortName,
    rating: row.rating,
    wins: row.wins,
    losses: row.losses,
    isPlayer: row.isPlayer,
    projected: false,
  }));

  const others: Array<{
    name: string;
    conference: string;
    rating: number;
    wins: number;
    losses: number;
    isPlayer: boolean;
    projected: boolean;
  }> = [];

  for (const confId of Object.keys(CONF_OPPONENTS)) {
    if (confId === school.conference.id) continue;
    const conf = STARTER_SCHOOLS.find((s) => s.conference.id === confId)?.conference;
    if (!conf) continue;
    const teams = conferenceTeams(confId);
    const confAvg = teams.reduce((sum, t) => sum + t.baseRating, 0) / Math.max(1, teams.length);
    for (const team of teams) {
      const expectedWinPct = winChance(team.baseRating, confAvg - 1) / 100;
      const wins = Math.round(gamesPlayed * expectedWinPct);
      const losses = Math.max(0, gamesPlayed - wins);
      others.push({
        name: team.name,
        conference: conf.shortName,
        rating: team.baseRating,
        wins,
        losses,
        isPlayer: false,
        projected: gamesPlayed > 0,
      });
    }
  }

  const score = (team: { wins: number; rating: number }) => team.wins * 3 + team.rating * 0.3;
  return [...ownConference, ...others]
    .sort((a, b) => score(b) - score(a) || b.rating - a.rating)
    .map((team, idx) => ({
      rank: idx + 1,
      ...team,
      inPlayoffCut: idx < 8,
    }));
}
