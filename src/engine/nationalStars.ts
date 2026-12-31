import { CONF_OPPONENTS } from '../data/conferences';
import { STARTER_SCHOOLS } from '../data/schools';
import type {
  GameRecap,
  GameState,
  NationalStar,
  PlayerOfYear,
  PlayerStats,
  Postseason,
  ScheduledGame,
  School,
  StarPlayer,
} from '../types/game';
import { buildNationalRankings, conferenceTeams } from './league';
import { simulateScore } from './ratings';
import { SENIOR, createStar } from './recruiting';
import { addGame, awardLevel, describeStats, playStats } from './stats';

/** The race needs a few games to mean anything. */
export const RACE_OPENS = 3;
/** More losses than this takes a player's team, and the player, out of the race. */
const MAX_RACE_LOSSES = 4;
/** The award goes to a player on a winning team. */
export const PLAYER_OF_YEAR_WINS = 8;
/** Losing a player this good to the portal means seeing them somewhere else. */
const NOTABLE_IMPACT = 3;

interface Team {
  name: string;
  conference: string;
  rating: number;
}

/** Every team in the country except this one. */
function otherTeams(schoolName: string): Team[] {
  return Object.keys(CONF_OPPONENTS).flatMap((id) => {
    const { shortName } = STARTER_SCHOOLS.find((s) => s.conference.id === id)!.conference;
    return conferenceTeams(id)
      .filter(({ name }) => name !== schoolName)
      .map(({ name, baseRating }) => ({ name, conference: shortName, rating: baseRating }));
  });
}

/** Better teams have better best players, with some surprises. */
function createNationalStar(team: Team, year: number, taken: Set<string>): NationalStar {
  const eliteChance = Math.min(0.9, Math.max(0.15, (team.rating - 50) / 40));
  const impact = Math.random() < eliteChance ? 4 : Math.random() < 0.7 ? 3 : 2;
  return { ...createStar(impact, year, taken), school: team.name, conference: team.conference };
}

const ownNames = (school: School) => [
  school.headCoach.name,
  ...(school.roster?.stars ?? []).map(({ name }) => name),
];

/** The best player at every other school. */
export function createNationalStars(school: School): NationalStar[] {
  const taken = new Set(ownNames(school));
  return otherTeams(school.name).map((team) =>
    createNationalStar(team, 1 + Math.floor(Math.random() * SENIOR), taken)
  );
}

/**
 * Moves every star up a year and replaces the seniors. Good players who left our school
 * show up at one of the country's better programs. Takes the school with its new roster.
 */
export function turnOverNationalStars(
  current: NationalStar[],
  school: School,
  transfers: StarPlayer[] = []
): NationalStar[] {
  const ours = new Set(ownNames(school));
  const taken = new Set([...ours, ...current.map(({ name }) => name), ...transfers.map(({ name }) => name)]);
  const next = otherTeams(school.name).map((team) => {
    const star = current.find((player) => player.school === team.name);
    if (!star || star.year >= SENIOR || ours.has(star.name)) {
      return createNationalStar(team, 1 + Math.floor(Math.random() * 3), taken);
    }
    const impact = Math.min(4, star.impact + Number(Math.random() < 0.3));
    return { ...star, stats: undefined, year: star.year + 1, impact };
  });

  const homes = otherTeams(school.name)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 12)
    .sort(() => Math.random() - 0.5);
  transfers
    .filter(({ name, impact }) => impact >= NOTABLE_IMPACT && !ours.has(name))
    .forEach(({ id, name, position, year, impact }, index) => {
      const slot = next.findIndex((star) => star.school === homes[index].name);
      const { school: home, conference } = next[slot];
      next[slot] = { id, name, position, year: year + 1, impact, school: home, conference };
    });
  return next;
}

/** Schools and what they scored. Everyone else plays a game we don't hear about. */
type Scores = Map<string, number>;

function playGames(stars: NationalStar[], scores: Scores, everyone: boolean) {
  const games = new Map<string, PlayerStats>();
  const next = stars.map((star) => {
    let points = scores.get(star.school);
    if (points === undefined) {
      if (!everyone) return star;
      const { rating } = teamsByName.get(star.school) ?? { rating: 75 };
      points = simulateScore(Math.random() < 0.5, rating, 75)[0];
    }
    const stats = playStats([star], Math.round(points))[star.id];
    games.set(star.school, stats);
    return addGame(star, stats);
  });
  return { stars: next, games };
}

const teamsByName = new Map(otherTeams('').map((team) => [team.name, team]));

/** Adds the other side's star to a recap. */
function addOpponentStar(
  recap: GameRecap | undefined,
  stars: NationalStar[],
  games: Map<string, PlayerStats>,
  opponent: string
): GameRecap | undefined {
  const star = stars.find(({ school }) => school === opponent);
  const stats = games.get(opponent);
  if (!recap || !star || !stats) return recap;
  const line = describeStats(star.position, stats);
  return {
    ...recap,
    opponentStar: { name: star.name, position: star.position, school: opponent, line },
  };
}

/** Plays a regular-season week for every star. Our opponent's uses the real score. */
export function playStarWeek(
  stars: NationalStar[],
  schedule: ScheduledGame[],
  week: number
): { stars: NationalStar[]; schedule: ScheduledGame[] } {
  const game = schedule.find((g) => g.week === week && g.played);
  const scores: Scores = new Map(game ? [[game.opponentName, game.opponentScore!]] : []);
  const played = playGames(stars, scores, true);
  return {
    stars: played.stars,
    schedule: schedule.map((g) =>
      g === game
        ? { ...g, recap: addOpponentStar(g.recap, played.stars, played.games, g.opponentName) }
        : g
    ),
  };
}

const allGames = ({ titleGame, bowl, bracket }: Postseason) => [
  titleGame,
  ...(bowl ? [bowl] : []),
  ...bracket.flat(),
];

/** Adds the postseason games just played to the stars' totals and the recaps. */
export function playStarPostseason(
  stars: NationalStar[],
  before: Postseason,
  after: Postseason
): { stars: NationalStar[]; postseason: Postseason } {
  const playedBefore = new Set(
    allGames(before)
      .filter((game) => game.winner)
      .map(({ label, teams }) => `${label}-${teams[0].name}`)
  );
  const fresh = allGames(after).filter(
    ({ label, teams, winner }) => winner && !playedBefore.has(`${label}-${teams[0].name}`)
  );
  // One at a time: several playoff rounds can finish at once after our team is out
  let next = stars;
  for (const game of fresh) {
    const [home, away] = game.teams;
    const [homeScore, awayScore] = game.scores!;
    const played = playGames(
      next,
      new Map([
        [home.name, homeScore],
        [away.name, awayScore],
      ]),
      false
    );
    next = played.stars;
    const opponent = home.isPlayer ? away.name : home.name;
    game.recap = addOpponentStar(game.recap, next, played.games, opponent);
  }
  return { stars: next, postseason: after };
}

export interface RaceEntry {
  rank: number;
  name: string;
  position: string;
  school: string;
  record: string;
  line: string;
  wins: number;
  isPlayer: boolean;
}

type RaceState = Pick<GameState, 'school' | 'league' | 'schedule' | 'postseason' | 'nationalStars'>;

/** Everyone still in the National Player of the Year race, best season first. */
export function playerOfYearRace(state: RaceState): RaceEntry[] {
  const { school, league, schedule, postseason, nationalStars } = state;
  const teams = new Map(
    buildNationalRankings(school, league, schedule, postseason?.contenders).map((team) => [
      team.name,
      team,
    ])
  );
  const ours = (school.roster?.stars ?? []).map((star) => ({ ...star, school: school.name }));
  return [...ours, ...nationalStars]
    .flatMap((star) => {
      const team = teams.get(star.school);
      const level = star.stats && awardLevel(star.position, star.stats);
      if (!team || level === undefined || (star.stats?.games ?? 0) < RACE_OPENS) return [];
      if (team.losses > MAX_RACE_LOSSES) return [];
      return [{ star, team, level }];
    })
    .sort((a, b) => b.level - a.level)
    .map(({ star, team }, index) => ({
      rank: index + 1,
      name: star.name,
      position: star.position,
      school: star.school,
      record: `${team.wins}-${team.losses}`,
      line: describeStats(star.position, star.stats!),
      wins: team.wins,
      isPlayer: team.isPlayer,
    }));
}

/** The winner once the season is over. */
export function pickPlayerOfYear(race: RaceEntry[]): PlayerOfYear | undefined {
  const winner = race.find(({ wins }) => wins >= PLAYER_OF_YEAR_WINS);
  if (!winner) return undefined;
  const { name, position, school, line } = winner;
  return { name, position, school, line };
}

/** The best player on a team we are about to face. */
export function findOpponentStar(
  stars: NationalStar[],
  opponent: string | undefined
): NationalStar | undefined {
  return stars.find(({ school }) => school === opponent);
}
