import type { GameRecap, GameState, PostseasonGame, School, StarPlayer } from '../types/game';
import { describeSeries, type RivalrySeries } from './rivalry';
import { describeStats, type GameStats } from './stats';

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

const BLOWOUT_MARGIN = 17;
const CLOSE_MARGIN = 4;
const LONG_SHOT = 35;
const FAVORITE = 65;
const BOWL_WINS = 6;

/** The series after the game, and who had the trophy before it. */
export type RivalryResult = RivalrySeries & { heldTrophy: boolean };

interface GameFacts {
  school: School;
  opponent: string;
  points: number;
  opponentPoints: number;
  winChance: number;
  /** Where it was played. Leave out for a neutral site. */
  isHome?: boolean;
  rivalry?: RivalryResult;
  stats: GameStats;
  /** What the result meant, in order of importance. */
  meaning: string[];
}

/** Players who score or throw. A recap features one of them and one other player. */
const SCORERS = ['Quarterback', 'Running back', 'Receiver', 'Tight end'];

/** Up to two key players: one who scores and one who doesn't. Better players turn up more. */
function featurePlayers(school: School): StarPlayer[] {
  const drawFrom = (players: StarPlayer[]) =>
    pick(players.flatMap((p) => Array<StarPlayer>(p.impact).fill(p)));
  const stars = school.roster?.stars ?? [];
  const groups = [
    stars.filter(({ position }) => SCORERS.includes(position)),
    stars.filter(({ position }) => !SCORERS.includes(position)),
  ];
  return groups
    .filter((group) => group.length > 0)
    .map(drawFrom)
    .sort((a, b) => b.impact - a.impact);
}

function writeHeadline(facts: GameFacts, players: StarPlayer[]): string {
  const { school, opponent, points, opponentPoints, winChance, rivalry } = facts;
  const us = school.name;
  const margin = points - opponentPoints;
  const hero = players[0]?.impact >= 3 ? [`${players[0].name} leads ${us} past ${opponent}`] : [];

  if (rivalry) {
    const trophy = `the ${rivalry.trophy}`;
    if (margin > 0) {
      return rivalry.heldTrophy
        ? pick([`${us} keeps ${trophy}`, `The ${rivalry.trophy} stays with ${us}`])
        : pick([`${us} wins back ${trophy}`, `The ${rivalry.trophy} comes home to ${us}`]);
    }
    return rivalry.heldTrophy
      ? pick([`${opponent} takes ${trophy}`, `${us} gives up ${trophy}`])
      : pick([`${opponent} keeps ${trophy}`, `The ${rivalry.trophy} stays with ${opponent}`]);
  }
  if (margin > 0) {
    if (winChance <= LONG_SHOT)
      return pick([`${us} stuns ${opponent}`, `Upset: ${us} takes down ${opponent}`]);
    if (margin >= BLOWOUT_MARGIN)
      return pick([`${us} rolls over ${opponent}`, `${us} makes it look easy`, ...hero]);
    if (margin <= CLOSE_MARGIN) return pick([`${us} survives ${opponent}`, `${us} holds on late`]);
    return pick([
      `${us} beats ${opponent}`,
      `${us} takes care of ${opponent}`,
      `${us} pulls away from ${opponent}`,
      `${us} gets past ${opponent}`,
      `${us} handles ${opponent}`,
      ...hero,
    ]);
  }
  if (winChance >= FAVORITE)
    return pick([`${opponent} shocks ${us}`, `${us} slips against ${opponent}`]);
  if (-margin >= BLOWOUT_MARGIN)
    return pick([`${opponent} runs away from ${us}`, `A rough day against ${opponent}`]);
  if (-margin <= CLOSE_MARGIN) return pick([`${us} falls just short`, `${opponent} escapes ${us}`]);
  return pick([
    `${opponent} beats ${us}`,
    `${us} can’t keep up with ${opponent}`,
    `${us} comes up short against ${opponent}`,
    `${opponent} is too much for ${us}`,
  ]);
}

function writeOpener({ school, points, opponentPoints, isHome }: GameFacts): string {
  const margin = points - opponentPoints;
  const score = `${Math.max(points, opponentPoints)}-${Math.min(points, opponentPoints)}`;
  const place =
    isHome === undefined ? '' : isHome ? ` at ${school.facilities.stadiumName}` : ' on the road';

  if (margin >= BLOWOUT_MARGIN) return `It was never close in a ${score} win${place}.`;
  if (margin > 0 && margin <= CLOSE_MARGIN)
    return `It went down to the final minutes, a ${score} win${place}.`;
  if (margin > 0) return `A steady ${score} win${place}.`;
  if (-margin >= BLOWOUT_MARGIN) return `It got away early in a ${score} loss${place}.`;
  if (-margin <= CLOSE_MARGIN)
    return `One play either way would have changed it: a ${score} loss${place}.`;
  return `A ${score} loss${place}.`;
}

function writeRecap(facts: GameFacts): GameRecap {
  const { school, points, opponentPoints, winChance } = facts;
  const won = points > opponentPoints;
  const players = featurePlayers(school);
  const notes = [...facts.meaning];
  if (won && winChance <= LONG_SHOT) notes.push(`The odds gave us only a ${winChance}% chance.`);
  if (!won && winChance >= FAVORITE) notes.push(`We were ${winChance}% favorites.`);
  if (won && opponentPoints <= 13) notes.push(`The defense gave up only ${opponentPoints} points.`);
  if (!won && points <= 13) notes.push(`The offense managed only ${points} points.`);

  return {
    headline: writeHeadline(facts, players),
    story: [writeOpener(facts), ...notes.slice(0, 2)].join(' '),
    players: players.map((player) => ({
      name: player.name,
      position: player.position,
      line: describeStats(player.position, facts.stats[player.id] ?? {}),
    })),
  };
}

/** What a regular-season result meant. Takes the season so far, with this game played. */
function seasonMeaning(
  school: School,
  results: Array<'W' | 'L' | undefined>,
  won: boolean,
): string[] {
  const wins = results.filter((result) => result === 'W').length;
  const losses = results.length - wins;
  let streak = 0;
  while (streak < results.length && results[results.length - 1 - streak] === (won ? 'W' : 'L'))
    streak += 1;

  const notes: string[] = [];
  if (won && wins === school.expectationWins)
    notes.push(`That meets the Board’s target of ${wins} wins.`);
  if (won && wins === BOWL_WINS) notes.push(`Win No. ${BOWL_WINS} makes us eligible for a bowl.`);
  if (!won && losses === 1 && wins >= 3) notes.push(`It ends a ${wins}-0 start.`);
  if (won && losses === 0 && wins >= 5) notes.push(`We are still unbeaten at ${wins}-0.`);
  else if (streak >= 3) notes.push(`That’s ${streak} ${won ? 'wins' : 'losses'} in a row.`);
  return notes;
}

/** Writes up the latest regular-season game. */
export function recapSeasonGame(
  school: School,
  schedule: GameState['schedule'],
  stats: GameStats,
  rivalry?: RivalryResult,
): GameRecap {
  const played = schedule.filter((game) => game.played);
  const game = played[played.length - 1];
  return writeRecap({
    school,
    opponent: game.opponentName,
    points: game.teamScore!,
    opponentPoints: game.opponentScore!,
    winChance: game.winProbability ?? 50,
    isHome: game.isHome,
    rivalry,
    stats,
    meaning: [
      ...(rivalry ? [`${describeSeries(rivalry)}.`] : []),
      ...seasonMeaning(
        school,
        played.map(({ result }) => result),
        game.result === 'W',
      ),
    ],
  });
}

/** Writes up a postseason game the player's team was in. */
export function recapPostseasonGame(
  school: School,
  game: PostseasonGame,
  winChance: number,
  meaning: string,
  stats: GameStats,
): GameRecap {
  const us = game.teams[0].isPlayer ? 0 : 1;
  return writeRecap({
    school,
    opponent: game.teams[1 - us].name,
    points: game.scores![us],
    opponentPoints: game.scores![1 - us],
    winChance,
    stats,
    meaning: [meaning],
  });
}

export interface LatestGame {
  label: string;
  opponent: string;
  won: boolean;
  score: string;
  recap?: GameRecap;
}

/** The player's postseason games so far, in the order they were played. */
export function playedPostseasonGames({ postseason }: Pick<GameState, 'postseason'>): LatestGame[] {
  if (!postseason) return [];
  return [postseason.titleGame, postseason.bowl, ...postseason.bracket.flat()].flatMap((game) => {
    if (!game?.winner || !game.scores || !game.teams.some((team) => team.isPlayer)) return [];
    const us = game.teams[0].isPlayer ? 0 : 1;
    return [
      {
        label: game.label,
        opponent: `vs ${game.teams[1 - us].name}`,
        won: game.winner === game.teams[us].name,
        score: `${game.scores[us]}-${game.scores[1 - us]}`,
        recap: game.recap,
      },
    ];
  });
}

/** The last game the player's team played this season. */
export function latestGame(
  state: Pick<GameState, 'schedule' | 'postseason'>,
): LatestGame | undefined {
  const postseason = playedPostseasonGames(state);
  if (postseason.length > 0) return postseason[postseason.length - 1];
  const played = state.schedule.filter((game) => game.played);
  const game = played[played.length - 1];
  if (!game) return undefined;
  return {
    label: `Week ${game.week}`,
    opponent: `${game.isHome ? 'vs' : '@'} ${game.opponentName}`,
    won: game.result === 'W',
    score: `${game.teamScore}-${game.opponentScore}`,
    recap: game.recap,
  };
}
