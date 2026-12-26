import type { GameRecap, GameState, PostseasonGame, School, StarPlayer } from '../types/game';

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

const BLOWOUT_MARGIN = 17;
const CLOSE_MARGIN = 4;
const LONG_SHOT = 35;
const FAVORITE = 65;
const BOWL_WINS = 6;

interface GameFacts {
  school: School;
  opponent: string;
  points: number;
  opponentPoints: number;
  winChance: number;
  /** Where it was played. Leave out for a neutral site. */
  isHome?: boolean;
  isRivalry?: boolean;
  /** What the result meant, in order of importance. */
  meaning: string[];
}

/** Players who score or throw. Only one is featured, so their numbers can't disagree. */
const SCORERS = ['Quarterback', 'Running back', 'Receiver', 'Tight end'];

/** A stat line that fits the player's position, how good they are, and the score. */
function statLine({ position, impact }: StarPlayer, points: number): string {
  const possible = Math.floor(points / 7);
  const scores = (most: number) => Math.min(possible, randomInt(0, most) + Number(impact >= 3));
  const withScores = (yards: string, touchdowns: number) =>
    touchdowns > 0 ? `${yards}, ${count(touchdowns, 'touchdown')}` : yards;

  switch (position) {
    case 'Quarterback': {
      const touchdowns = scores(3);
      const yards = randomInt(130, 190) + touchdowns * 35 + impact * 12;
      return withScores(`${yards} passing yards`, touchdowns);
    }
    case 'Running back': {
      const touchdowns = scores(2);
      return withScores(
        `${randomInt(45, 80) + touchdowns * 18 + impact * 10} rushing yards`,
        touchdowns,
      );
    }
    case 'Receiver':
    case 'Tight end': {
      const touchdowns = scores(1);
      const catches = randomInt(3, 6) + Math.floor(impact / 2);
      return withScores(`${catches} catches, ${catches * randomInt(10, 15)} yards`, touchdowns);
    }
    case 'Left tackle': {
      const sacks = randomInt(0, Math.max(0, 4 - impact));
      return `led a line that allowed ${sacks === 0 ? 'no sacks' : count(sacks, 'sack')}`;
    }
    case 'Edge rusher':
      return count(randomInt(1, 1 + Math.ceil(impact / 2)), 'sack');
    case 'Defensive tackle':
      return `${count(randomInt(1, 2) + Math.floor(impact / 2), 'tackle')} for loss`;
    case 'Linebacker':
      return `${randomInt(6, 9) + impact} tackles`;
    case 'Cornerback':
      return impact >= 3 && Math.random() < 0.3 ? '2 interceptions' : '1 interception';
    default:
      return `${randomInt(5, 8) + impact} tackles${Math.random() < impact * 0.12 ? ', 1 interception' : ''}`;
  }
}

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
  const { school, opponent, points, opponentPoints, winChance, isRivalry } = facts;
  const us = school.name;
  const margin = points - opponentPoints;
  const hero = players[0]?.impact >= 3 ? [`${players[0].name} leads ${us} past ${opponent}`] : [];

  if (margin > 0) {
    if (winChance <= LONG_SHOT)
      return pick([`${us} stuns ${opponent}`, `Upset: ${us} takes down ${opponent}`]);
    if (isRivalry) return pick([`${us} owns the rivalry this year`, `Bragging rights go to ${us}`]);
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
  if (isRivalry)
    return pick([`${opponent} takes the rivalry`, `A long year ahead: ${us} loses to ${opponent}`]);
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
      line: statLine(player, points),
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
export function recapSeasonGame(school: School, schedule: GameState['schedule']): GameRecap {
  const played = schedule.filter((game) => game.played);
  const game = played[played.length - 1];
  return writeRecap({
    school,
    opponent: game.opponentName,
    points: game.teamScore!,
    opponentPoints: game.opponentScore!,
    winChance: game.winProbability ?? 50,
    isHome: game.isHome,
    isRivalry: game.isRivalry,
    meaning: seasonMeaning(
      school,
      played.map(({ result }) => result),
      game.result === 'W',
    ),
  });
}

/** Writes up a postseason game the player's team was in. */
export function recapPostseasonGame(
  school: School,
  game: PostseasonGame,
  winChance: number,
  meaning: string,
): GameRecap {
  const us = game.teams[0].isPlayer ? 0 : 1;
  return writeRecap({
    school,
    opponent: game.teams[1 - us].name,
    points: game.scores![us],
    opponentPoints: game.scores![1 - us],
    winChance,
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
