import type {
  Award,
  DecisionEffect,
  PlayerOfYear,
  PlayerStats,
  School,
  StarPlayer,
} from '../types/game';

const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
/** How many of this many tries work out. */
const tries = (attempts: number, chance: number) =>
  Array.from({ length: Math.max(0, attempts) }).filter(() => Math.random() < chance).length;

/** One game's numbers for each key player, by player id. */
export type GameStats = Record<string, PlayerStats>;

/**
 * Makes up every key player's numbers for a game. Passes and scores come out of
 * shared totals, so receivers never catch more than was thrown and nobody
 * outscores the team.
 */
export function playStats(stars: StarPlayer[], points: number): GameStats {
  const best = stars.length > 1 ? [...stars].sort((a, b) => b.impact - a.impact) : stars;
  const at = (first: string, second = first) =>
    best.filter(({ position }) => position === first || position === second);
  const game: GameStats = {};

  const passers = at('Quarterback');
  const runners = at('Running back');
  const passSkill = passers[0]?.impact ?? 2;
  const runSkill = runners[0]?.impact ?? 2;
  const touchdowns = Math.max(0, Math.floor(points / 7) - Number(Math.random() < 0.35));
  const passTouchdowns = tries(touchdowns, 0.55 + (passSkill - runSkill) * 0.05);
  const passYards = randomInt(120, 180) + passTouchdowns * 30 + passSkill * 22;

  // A second key quarterback shares the job, and a third waits
  const firstScores = Math.ceil(passTouchdowns * (passers.length === 1 ? 1 : 0.7));
  passers.forEach(({ id }, index) => {
    const share = passers.length === 1 ? 1 : ([0.7, 0.3][index] ?? 0);
    game[id] = {
      passYards: Math.round(passYards * share),
      passTouchdowns: index === 0 ? firstScores : index === 1 ? passTouchdowns - firstScores : 0,
    };
  });

  let runScoresLeft = touchdowns - passTouchdowns;
  runners.forEach(({ id, impact }, index) => {
    const scores = tries(runScoresLeft, 0.35 + impact * 0.12);
    runScoresLeft -= scores;
    const yards = randomInt(30, 70) + impact * 17 + scores * 8;
    game[id] = { rushYards: Math.round(yards * (index === 0 ? 1 : 0.6)), rushTouchdowns: scores };
  });

  let passScoresLeft = passTouchdowns;
  let passYardsLeft = passYards;
  for (const { id, impact } of at('Receiver', 'Tight end')) {
    const scores = tries(passScoresLeft, 0.15 + impact * 0.1);
    passScoresLeft -= scores;
    const catches = randomInt(2, 4) + impact;
    const yards = Math.min(catches * randomInt(9, 14), Math.floor(passYardsLeft * 0.55));
    passYardsLeft -= yards;
    game[id] = { catches, receivingYards: yards, receivingTouchdowns: scores };
  }

  const linemen = at('Left tackle');
  const sacksAllowed = tries(4, 0.55 - (linemen[0]?.impact ?? 2) * 0.1);
  for (const { id } of linemen) game[id] = { sacksAllowed };

  for (const { id, impact } of at('Edge rusher')) game[id] = { sacks: tries(impact + 1, 0.27) };
  for (const { id, impact } of at('Defensive tackle')) {
    game[id] = { tacklesForLoss: tries(impact + 2, 0.32) };
  }
  for (const { id, impact } of at('Linebacker')) game[id] = { tackles: randomInt(4, 8) + impact };
  for (const { id, impact } of at('Cornerback')) {
    game[id] = { passesBroken: tries(impact + 1, 0.35), interceptions: tries(1, impact * 0.1) };
  }
  for (const { id, impact } of at('Safety')) {
    game[id] = { tackles: randomInt(3, 7) + impact, interceptions: tries(1, impact * 0.07) };
  }
  return game;
}

/** A player with one more game in the season totals. */
export function addGame<T extends StarPlayer>(star: T, stats: PlayerStats): T {
  const total: PlayerStats = { ...star.stats, games: (star.stats?.games ?? 0) + 1 };
  for (const [key, amount] of Object.entries(stats) as Array<[keyof PlayerStats, number]>) {
    total[key] = (total[key] ?? 0) + amount;
  }
  return { ...star, stats: total };
}

/** Adds a game to the season totals. Mutates the school. */
export function recordStats(school: School, game: GameStats): void {
  if (!school.roster) return;
  school.roster.stars = school.roster.stars.map((star) => {
    const stats = game[star.id];
    return stats ? addGame(star, stats) : star;
  });
}

/** The numbers each position is known for: main ones always shown, others only when there are any. */
const STAT_LINES: Record<
  string,
  Array<[key: keyof PlayerStats, one: string, many: string, always?: boolean]>
> = {
  Quarterback: [
    ['passYards', 'passing yard', 'passing yards', true],
    ['passTouchdowns', 'touchdown', 'touchdowns'],
  ],
  'Running back': [
    ['rushYards', 'rushing yard', 'rushing yards', true],
    ['rushTouchdowns', 'touchdown', 'touchdowns'],
  ],
  Receiver: [
    ['catches', 'catch', 'catches', true],
    ['receivingYards', 'yard', 'yards', true],
    ['receivingTouchdowns', 'touchdown', 'touchdowns'],
  ],
  'Left tackle': [['sacksAllowed', 'sack allowed', 'sacks allowed', true]],
  'Edge rusher': [['sacks', 'sack', 'sacks', true]],
  'Defensive tackle': [['tacklesForLoss', 'tackle for loss', 'tackles for loss', true]],
  Linebacker: [['tackles', 'tackle', 'tackles', true]],
  Cornerback: [
    ['interceptions', 'interception', 'interceptions'],
    ['passesBroken', 'pass broken up', 'passes broken up', true],
  ],
  Safety: [
    ['tackles', 'tackle', 'tackles', true],
    ['interceptions', 'interception', 'interceptions'],
  ],
};
STAT_LINES['Tight end'] = STAT_LINES.Receiver;

/** A game's or a season's numbers in words. */
export function describeStats(position: string, stats: PlayerStats): string {
  return (STAT_LINES[position] ?? [])
    .filter(([key, , , always]) => always || (stats[key] ?? 0) > 0)
    .map(([key, one, many]) => {
      const amount = stats[key] ?? 0;
      return `${amount === 0 ? 'no' : amount.toLocaleString('en-US')} ${amount === 1 ? one : many}`;
    })
    .join(', ');
}

/** One number for how well a player at this position did. Higher is better. */
export function production(position: string, stats: PlayerStats): number {
  const get = (key: keyof PlayerStats) => stats[key] ?? 0;
  switch (position) {
    case 'Quarterback':
      return get('passYards') + get('passTouchdowns') * 25;
    case 'Running back':
      return get('rushYards') + get('rushTouchdowns') * 25;
    case 'Receiver':
    case 'Tight end':
      return get('receivingYards') + get('receivingTouchdowns') * 25;
    case 'Left tackle':
      return -get('sacksAllowed');
    case 'Edge rusher':
      return get('sacks');
    case 'Defensive tackle':
      return get('tacklesForLoss');
    case 'Linebacker':
      return get('tackles');
    case 'Cornerback':
      return get('passesBroken') + get('interceptions') * 4;
    default:
      return get('tackles') + get('interceptions') * 4;
  }
}

/**
 * Per-game production it takes to be all-conference, All-American, and the country's best.
 * A typical star just reaches the first bar. It takes a good year from an elite player to
 * reach the second, and a rare one to reach the third.
 */
const AWARD_BARS: Record<string, [conference: number, american: number, best: number]> = {
  Quarterback: [320, 368, 392],
  'Running back': [138, 174, 189],
  Receiver: [88, 110, 121],
  'Tight end': [88, 110, 121],
  'Left tackle': [-1, -0.5, -0.25],
  'Edge rusher': [1.1, 1.5, 1.9],
  'Defensive tackle': [1.6, 2.1, 2.5],
  Linebacker: [9, 10.25, 10.8],
  Cornerback: [2.6, 3.75, 4.6],
  Safety: [8.9, 10.5, 11.3],
};

export const AWARD_LABELS: Record<Award['kind'], string> = {
  'player-of-year': 'National Player of the Year',
  'all-american': 'All-American',
  'all-conference': 'All-Conference',
  mvp: 'Team MVP',
};

/** Fewer games than this isn't a season. */
const MIN_GAMES = 6;

/**
 * How good a season is so far, so that positions compare: 0 at the all-conference bar, 1 at the
 * All-American bar and 2 at the level of the country's best.
 */
export function awardLevel(position: string, stats: PlayerStats): number | undefined {
  const bars = AWARD_BARS[position];
  if (!bars || !stats.games) return undefined;
  const perGame = production(position, stats) / stats.games;
  const [conference, american, best] = bars;
  return perGame < american
    ? (perGame - conference) / (american - conference)
    : 1 + (perGame - american) / (best - american);
}

/** Hands out the year's awards to our players, biggest first. */
export function pickAwards(school: School, playerOfYear?: PlayerOfYear): Award[] {
  const candidates = (school.roster?.stars ?? []).flatMap((star) => {
    if (!star.stats || (star.stats.games ?? 0) < MIN_GAMES) return [];
    const level = awardLevel(star.position, star.stats);
    if (level === undefined) return [];
    return [{ star, level, line: describeStats(star.position, star.stats) }];
  });
  if (candidates.length === 0) return [];
  candidates.sort((a, b) => b.level - a.level);

  const award = (kind: Award['kind'], { star, line }: (typeof candidates)[number]): Award => ({
    kind,
    name: star.name,
    position: star.position,
    line,
  });
  const winner =
    playerOfYear?.school === school.name
      ? candidates.find(({ star }) => star.name === playerOfYear.name)
      : undefined;
  // The country's best player is always an All-American
  const isAmerican = (c: (typeof candidates)[number]) => c.level >= 1 || c === winner;
  return [
    ...(winner ? [award('player-of-year', winner)] : []),
    ...candidates.filter(isAmerican).map((c) => award('all-american', c)),
    ...candidates
      .filter((c) => c.level >= 0 && !isAmerican(c))
      .map((c) => award('all-conference', c)),
    award('mvp', candidates[0]),
  ];
}

/** The year's awards in words. Players with more than one are named once. */
export function describeAwards(awards: Award[]): string {
  const players = new Map<string, Award[]>();
  for (const award of awards) players.set(award.name, [...(players.get(award.name) ?? []), award]);
  return [...players.values()]
    .map((won) => {
      const [{ name, position, line }] = won;
      return `${name}, ${position.toLowerCase()}, ${won.map(({ kind }) => AWARD_LABELS[kind]).join(' and ')} (${line})`;
    })
    .join('; ');
}

/** A big award lifts the whole program a little. */
export function awardEffects(awards: Award[]): DecisionEffect {
  const best = awards.some(({ kind }) => kind === 'player-of-year');
  const americans = awards.filter(({ kind }) => kind === 'all-american').length;
  return { prestige: Number(best), fanMorale: americans * 2, mediaReputation: americans * 2 };
}
