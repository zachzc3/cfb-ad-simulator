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
