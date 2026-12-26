import { CONF_OPPONENTS } from '../data/conferences';
import { STARTER_SCHOOLS } from '../data/schools';
import type {
  DecisionEffect,
  GameState,
  LeagueTeam,
  Postseason,
  PostseasonGame,
  PostseasonTeam,
  ScheduledGame,
  School,
} from '../types/game';
import { buildStandings, conferenceTeams, simulateLeague } from './league';
import { recapPostseasonGame } from './recap';
import { playStats, type GameStats } from './stats';
import { clamp, computeTeamRating, postseasonWinChance, simulateScore } from './ratings';

const PLAYOFF_SIZE = 8;
const BOWL_WINS = 6;
/** Boards with a win target this high expect the playoff every year. */
const PLAYOFF_OR_BUST_WINS = 10;
const TITLE_GAME_PAYOUT = 500_000;

export const PLAYOFF_ROUNDS = [
  { label: 'Quarterfinal', payout: 1_000_000 },
  { label: 'Semifinal', payout: 1_000_000 },
  { label: 'National Championship', payout: 2_000_000 },
];

/** Better-ranked teams get the richer bowls. */
const BOWLS = [
  { name: 'Golden Harbor Bowl', lowestRank: 14, payout: 1_000_000 },
  { name: 'Copper Canyon Bowl', lowestRank: 22, payout: 600_000 },
  { name: 'Frontier Bowl', lowestRank: Infinity, payout: 300_000 },
];

interface PostseasonStep {
  postseason: Postseason;
  effects: DecisionEffect;
  logs: string[];
  announcement?: { subject: string; body: string };
  /** Key players' numbers, if the player's team had a game. */
  stats?: GameStats;
  /** True once the player has no games left. */
  done: boolean;
}

function toPostseasonTeam(team: LeagueTeam, conference: string, isPlayer = false): PostseasonTeam {
  const { name, rating, wins, losses } = team;
  return { name, conference, rating, wins, losses, isPlayer };
}

/** Sets the conference title game and plays out the rest of the country. */
export function startPostseason(
  school: School,
  league: LeagueTeam[],
  schedule: ScheduledGame[]
): Postseason {
  const standings = buildStandings(school, computeTeamRating(school), league, schedule).map((row) =>
    toPostseasonTeam(row, school.conference.shortName, row.isPlayer)
  );
  const contenders = [...standings];
  const otherChampions: string[] = [];

  for (const conferenceId of Object.keys(CONF_OPPONENTS)) {
    if (conferenceId === school.conference.id) continue;
    const { shortName } = STARTER_SCHOOLS.find((s) => s.conference.id === conferenceId)!.conference;
    const members = conferenceTeams(conferenceId).map(({ name, mascot, baseRating }) => ({
      name,
      mascot,
      rating: clamp(baseRating + (Math.random() * 6 - 3), 42, 96),
    }));

    const teams = simulateLeague(members).map((team) => toPostseasonTeam(team, shortName));
    const title = playGame({ label: `${shortName} Championship`, teams: [teams[0], teams[1]] });
    const champion = teams.find((team) => team.name === title.winner)!;
    champion.wins += 1;
    otherChampions.push(champion.name);
    contenders.push(...teams);
  }

  return {
    titleGame: {
      label: `${school.conference.shortName} Championship`,
      teams: [standings[0], standings[1]],
    },
    contenders,
    otherChampions,
    bracket: [],
    payout: 0,
    result: '',
  };
}

function playGame(game: PostseasonGame): PostseasonGame {
  const [first, second] = game.teams;
  const firstWon = Math.random() * 100 < postseasonWinChance(first.rating, second.rating);
  return {
    ...game,
    scores: simulateScore(firstWon, first.rating, second.rating),
    winner: firstWon ? first.name : second.name,
  };
}

const includesPlayer = (game: PostseasonGame) => game.teams.some((team) => team.isPlayer);

/** Wins matter most, and team quality separates similar records. */
export function rankContenders(teams: PostseasonTeam[]): PostseasonTeam[] {
  const score = (team: PostseasonTeam) => team.wins * 3 + team.rating * 0.3;
  return [...teams].sort((a, b) => score(b) - score(a));
}

/**
 * Eight teams: both power-conference champions, the best mid-major champion, and
 * the five best teams left. Seeds follow the rankings.
 */
function selectPlayoff(ranked: PostseasonTeam[], champions: string[]): PostseasonTeam[] {
  const powerConferences = new Set(
    STARTER_SCHOOLS.filter((s) => s.conference.tier === 'power').map((s) => s.conference.shortName)
  );
  const rankedChampions = ranked.filter((team) => champions.includes(team.name));
  const automatic = rankedChampions.filter((team) => powerConferences.has(team.conference));
  const bestMidMajor = rankedChampions.find((team) => !powerConferences.has(team.conference));
  if (bestMidMajor) automatic.push(bestMidMajor);

  const atLarge = ranked
    .filter((team) => !automatic.includes(team))
    .slice(0, PLAYOFF_SIZE - automatic.length);
  const field = new Set([...automatic, ...atLarge]);
  return ranked.filter((team) => field.has(team)).map((team, index) => ({ ...team, seed: index + 1 }));
}

function pairRound(label: string, teams: PostseasonTeam[]): PostseasonGame[] {
  const games: PostseasonGame[] = [];
  for (let i = 0; i < teams.length; i += 2) games.push({ label, teams: [teams[i], teams[i + 1]] });
  return games;
}

function winnerOf(game: PostseasonGame): PostseasonTeam {
  return game.teams.find((team) => team.name === game.winner)!;
}

/** Plays the open round, then sets up the next one or crowns the champion. */
function playPlayoffRound(postseason: Postseason): void {
  const round = postseason.bracket.length - 1;
  const played = postseason.bracket[round].map(playGame);
  postseason.bracket[round] = played;
  const winners = played.map(winnerOf);
  if (winners.length === 1) postseason.champion = winners[0].name;
  else postseason.bracket.push(pairRound(PLAYOFF_ROUNDS[round + 1].label, winners));
}

function describeGame(game: PostseasonGame): string {
  const playerIndex = game.teams[0].isPlayer ? 0 : 1;
  const [own, theirs] = [game.scores![playerIndex], game.scores![1 - playerIndex]];
  return `${own > theirs ? 'WIN' : 'LOSS'} ${own}-${theirs} vs ${game.teams[1 - playerIndex].name} (${game.label})`;
}

export function playPostseasonWeek(
  current: Postseason,
  school: School,
  week: number
): PostseasonStep {
  const postseason = structuredClone(current);
  const logs: string[] = [];
  const effects: DecisionEffect = {};
  const add = (change: DecisionEffect) => {
    for (const [key, amount] of Object.entries(change) as Array<[keyof DecisionEffect, number]>) {
      effects[key] = (effects[key] ?? 0) + amount;
    }
  };

  // Moves made between games can change the player's rating.
  const refreshPlayer = (game: PostseasonGame) => {
    for (const team of game.teams) if (team.isPlayer) team.rating = computeTeamRating(school);
  };

  let stats: GameStats | undefined;
  const addRecap = (game: PostseasonGame, meaning: string) => {
    const player = game.teams.find((team) => team.isPlayer)!;
    const opponent = game.teams.find((team) => !team.isPlayer)!;
    const odds = postseasonWinChance(player.rating, opponent.rating);
    stats = playStats(school.roster?.stars ?? [], game.scores![game.teams.indexOf(player)]);
    game.recap = recapPostseasonGame(school, game, odds, meaning, stats);
  };

  let announcement: PostseasonStep['announcement'];
  let done: boolean;

  if (week === 1) {
    refreshPlayer(postseason.titleGame);
    const game = playGame(postseason.titleGame);
    postseason.titleGame = game;
    const champion = postseason.contenders.find((team) => team.name === game.winner)!;
    champion.wins += 1;

    if (includesPlayer(game)) {
      postseason.payout += TITLE_GAME_PAYOUT;
      logs.push(describeGame(game));
      addRecap(
        game,
        champion.isPlayer ? 'We are conference champions.' : `The conference title goes to ${champion.name}.`
      );
      if (champion.isPlayer) {
        postseason.result = `${game.label.replace(' Championship', '')} champions`;
        add({ prestige: 1, boardConfidence: 4, boosterSupport: 4, fanMorale: 6, coachHotSeat: -12 });
      } else {
        postseason.result = 'Lost conference title game';
        add({ fanMorale: -3 });
      }
    } else {
      logs.push(`${game.winner} won the ${game.label}`);
    }

    const ranked = rankContenders(postseason.contenders);
    const field = selectPlayoff(ranked, [game.winner!, ...postseason.otherChampions]);
    const bySeed = [1, 8, 4, 5, 2, 7, 3, 6].map((seed) => field[seed - 1]);
    postseason.bracket = [pairRound(PLAYOFF_ROUNDS[0].label, bySeed)];

    const expectsPlayoff = school.expectationWins >= PLAYOFF_OR_BUST_WINS;
    const playerSeed = field.find((team) => team.isPlayer)?.seed;
    const playerRank = ranked.findIndex((team) => team.isPlayer) + 1;
    if (playerSeed) {
      const opponent = postseason.bracket[0].find(includesPlayer)!.teams.find((t) => !t.isPlayer)!;
      postseason.payout += PLAYOFF_ROUNDS[0].payout;
      add({ boosterSupport: 2, fanMorale: 3 });
      if (!expectsPlayoff) add({ boardConfidence: 3 });
      logs.push(`Made the playoff as the No. ${playerSeed} seed`);
      announcement = {
        subject: 'You Made the Playoff',
        body: `You are the No. ${playerSeed} seed and open against ${opponent.name}, the No. ${opponent.seed} seed. Every round you reach pays more.`,
      };
      done = false;
    } else if (school.record.wins >= BOWL_WINS) {
      if (expectsPlayoff) add({ boardConfidence: -8 });
      const bowl = BOWLS.find((option) => playerRank <= option.lowestRank)!;
      const inPlayoff = new Set(field.map((team) => team.name));
      const player = ranked[playerRank - 1];
      const opponent = ranked
        .map((team, index) => ({ team, gap: Math.abs(index + 1 - playerRank) }))
        .filter(
          ({ team }) =>
            !team.isPlayer && !inPlayoff.has(team.name) && team.conference !== player.conference
        )
        .sort((a, b) => a.gap - b.gap)[0].team;
      postseason.bowl = { label: bowl.name, teams: [player, opponent] };
      postseason.payout += bowl.payout;
      logs.push(`Invited to the ${bowl.name}`);
      announcement = {
        subject: `You're Going to the ${bowl.name}`,
        body: `You finished No. ${playerRank} in the country and will play ${opponent.name} (${opponent.wins}-${opponent.losses}).${expectsPlayoff ? ' The Board expected a playoff spot and is not happy.' : ''}`,
      };
      done = false;
    } else {
      announcement = {
        subject: 'No Bowl This Year',
        body: `It takes ${BOWL_WINS} wins to reach a bowl, and we had ${school.record.wins}. The season is over.`,
      };
      if (expectsPlayoff) add({ boardConfidence: -8 });
      postseason.result ||= 'No bowl';
      done = true;
    }
  } else {
    if (postseason.bowl && !postseason.bowl.winner) {
      refreshPlayer(postseason.bowl);
      const bowl = playGame(postseason.bowl);
      postseason.bowl = bowl;
      const won = winnerOf(bowl).isPlayer;
      logs.push(describeGame(bowl));
      addRecap(bowl, `The season ends with a ${bowl.label} ${won ? 'win' : 'loss'}.`);
      postseason.result = [postseason.result, `${won ? 'Won' : 'Lost'} ${bowl.label}`]
        .filter(Boolean)
        .join(' · ');
      add(
        won
          ? { boardConfidence: 2, boosterSupport: 2, fanMorale: 4, coachHotSeat: -5 }
          : { fanMorale: -2, coachHotSeat: 2 }
      );
    }

    const round = postseason.bracket.length - 1;
    postseason.bracket[round].forEach(refreshPlayer);
    playPlayoffRound(postseason);
    const playerGame = postseason.bracket[round].find(includesPlayer);
    const survived = Boolean(playerGame && winnerOf(playerGame).isPlayer);
    if (playerGame) {
      logs.push(describeGame(playerGame));
      addRecap(
        playerGame,
        !survived
          ? 'Our playoff run ends here.'
          : postseason.champion
            ? 'We are national champions.'
            : `Next up: the ${PLAYOFF_ROUNDS[round + 1].label.toLowerCase()}.`
      );
      const titles = postseason.result.split(' · ').filter((part) => part.endsWith('champions'));
      if (!survived) {
        const { label } = PLAYOFF_ROUNDS[round];
        postseason.result = [...titles, `Lost playoff ${round === 2 ? 'final' : label.toLowerCase()}`].join(' · ');
        add({ fanMorale: -3, boosterSupport: -2 });
      } else if (postseason.champion) {
        postseason.result = [...titles, 'National champions'].join(' · ');
        add({ prestige: 3, boardConfidence: 15, boosterSupport: 10, fanMorale: 12, coachHotSeat: -40 });
      } else {
        postseason.payout += PLAYOFF_ROUNDS[round + 1].payout;
        add({ prestige: 1, boardConfidence: 3, boosterSupport: 3, fanMorale: 4, coachHotSeat: -8 });
      }
    }
    done = !survived || Boolean(postseason.champion);
  }

  if (done) {
    while (!postseason.champion) playPlayoffRound(postseason);
    logs.push(`${postseason.champion} won the national championship`);
  }
  return { postseason, effects, logs, announcement, stats, done };
}

/** The player's next postseason game, if there is one. */
export function nextPostseasonGame({
  clock,
  postseason,
}: Pick<GameState, 'clock' | 'postseason'>): PostseasonGame | undefined {
  if (clock.phase !== 'postseason' || !postseason) return undefined;
  const lastRound = postseason.bracket[postseason.bracket.length - 1] ?? [];
  return [postseason.titleGame, postseason.bowl, ...lastRound].find(
    (game): game is PostseasonGame => Boolean(game && !game.winner && includesPlayer(game))
  );
}
