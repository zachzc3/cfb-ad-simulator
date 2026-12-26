import { STARTER_SCHOOLS } from '../data/schools';
import type { Award, GameState, School, SeasonSummary } from '../types/game';

/** Schools that start below this prestige count as underdogs. */
const UNDERDOG_PRESTIGE = 70;

const WIN_POINTS = 1;
const TARGET_POINTS = 5;
const PLAYOFF_POINTS = 10;
const FIRING_POINTS = -25;
const AWARD_POINTS: Record<Award['kind'], number> = {
  'player-of-year': 20,
  'all-american': 5,
  'all-conference': 0,
  mvp: 0,
};

export type TrophyKind = 'national' | 'conference' | 'bowl';

export const TROPHY_POINTS: Record<TrophyKind, number> = { national: 50, conference: 15, bowl: 8 };

export interface Trophy {
  kind: TrophyKind;
  label: string;
  year: number;
  schoolName: string;
  coachName: string;
}

/** A finished season, with the school filled in for saves that never recorded it. */
type Season = SeasonSummary & { schoolName: string };

type Career = Pick<GameState, 'history' | 'school' | 'legacy' | 'fired'>;

/** Finished seasons, oldest first. */
function seasonsOf({ history, school }: Pick<GameState, 'history' | 'school'>): Season[] {
  return history
    .map((season) => ({ ...season, schoolName: season.schoolName ?? school.name }))
    .reverse();
}

function trophiesIn({ postseasonResult, year, schoolName, coachName }: Season): Trophy[] {
  const won = (kind: TrophyKind, label: string) => ({ kind, label, year, schoolName, coachName });
  return (postseasonResult ?? '').split(' · ').flatMap((part) => {
    if (part === 'National champions') return [won('national', 'National Championship')];
    if (part.endsWith(' champions')) {
      return [won('conference', `${part.replace(' champions', '')} Championship`)];
    }
    if (part.startsWith('Won ')) return [won('bowl', part.replace('Won ', ''))];
    return [];
  });
}

const won = (season: Season, kind: TrophyKind) =>
  trophiesIn(season).some((trophy) => trophy.kind === kind);
const madePlayoff = (season: Season) =>
  /playoff|National champions/.test(season.postseasonResult ?? '');
const metTarget = (season: Season) => season.wins >= season.expectationWins;
const isUnderdog = (schoolName: string) =>
  (STARTER_SCHOOLS.find((school) => school.name === schoolName)?.prestige ?? 100) <
  UNDERDOG_PRESTIGE;

const count = (seasons: Season[], test: (season: Season) => boolean) => seasons.filter(test).length;

const schoolTier = (schoolName: string) =>
  STARTER_SCHOOLS.find((school) => school.name === schoolName)?.conference.tier;

/** Changing schools means a firing, unless the AD left for a bigger job. */
const wasFiredAfter = (season: Season, nextSchoolName: string) =>
  season.schoolName !== nextSchoolName && !season.movedUp;

/** The seasons after the first firing. */
function secondAct(seasons: Season[]): Season[] {
  const firing = seasons.findIndex(
    (season, index) =>
      index < seasons.length - 1 && wasFiredAfter(season, seasons[index + 1].schoolName)
  );
  return firing === -1 ? [] : seasons.slice(firing + 1);
}

const honors = (season: Season, kind: Award['kind']) =>
  (season.awards ?? []).filter((award) => award.kind === kind).length;

/** How many of the latest seasons in a row pass the test. */
function currentRun(seasons: Season[], test: (season: Season) => boolean): number {
  let run = 0;
  while (run < seasons.length && test(seasons[seasons.length - 1 - run])) run += 1;
  return run;
}

const totalWins = (seasons: Season[]) => seasons.reduce((total, season) => total + season.wins, 0);

interface Milestone {
  id: string;
  label: string;
  description: string;
  points: number;
  target: number;
  progress: (seasons: Season[]) => number;
}

const MILESTONES: Milestone[] = [
  {
    id: 'first-bowl',
    label: 'Bowl Winners',
    description: 'Win a bowl game',
    points: 5,
    target: 1,
    progress: (s) => count(s, (season) => won(season, 'bowl')),
  },
  {
    id: 'ten-wins',
    label: 'Double Digits',
    description: 'Win 10 regular-season games',
    points: 10,
    target: 1,
    progress: (s) => count(s, (season) => season.wins >= 10),
  },
  {
    id: 'first-conference',
    label: 'Kings of the Conference',
    description: 'Win a conference title',
    points: 10,
    target: 1,
    progress: (s) => count(s, (season) => won(season, 'conference')),
  },
  {
    id: 'first-playoff',
    label: 'In the Bracket',
    description: 'Make the playoff',
    points: 10,
    target: 1,
    progress: (s) => count(s, madePlayoff),
  },
  {
    id: 'perfect',
    label: 'Perfect Season',
    description: 'Go 12-0 in the regular season',
    points: 30,
    target: 1,
    progress: (s) => count(s, (season) => season.losses === 0 && season.wins > 0),
  },
  {
    id: 'first-national',
    label: 'Top of the Mountain',
    description: 'Win a national title',
    points: 25,
    target: 1,
    progress: (s) => count(s, (season) => won(season, 'national')),
  },
  {
    id: 'repeat',
    label: 'Back to Back',
    description: 'Win two national titles in a row',
    points: 40,
    target: 2,
    progress: (s) => currentRun(s, (season) => won(season, 'national')),
  },
  {
    id: 'underdog',
    label: 'Nobody Saw It Coming',
    description: 'Win a national title at an underdog school',
    points: 50,
    target: 1,
    progress: (s) => count(s, (season) => won(season, 'national') && isUnderdog(season.schoolName)),
  },
  {
    id: 'rival-run',
    label: 'Bragging Rights',
    description: 'Beat your rival five years in a row',
    points: 25,
    target: 5,
    progress: (s) => currentRun(s, (season) => season.beatRival === true),
  },
  {
    id: 'target-run',
    label: 'Promises Kept',
    description: 'Meet the Board’s target five years in a row',
    points: 20,
    target: 5,
    progress: (s) => currentRun(s, metTarget),
  },
  {
    id: 'comeback',
    label: 'Second Act',
    description: 'Win a conference title after being fired',
    points: 30,
    target: 1,
    progress: (s) => count(secondAct(s), (season) => won(season, 'conference')),
  },
  {
    id: 'moving-up',
    label: 'Moving Up',
    description: 'Leave for a job at a bigger program',
    points: 10,
    target: 1,
    progress: (s) => count(s, (season) => season.movedUp === true),
  },
  {
    id: 'long-climb',
    label: 'The Long Climb',
    description: 'Start at an underdog and win a power-conference title',
    points: 40,
    target: 1,
    progress: (s) =>
      isUnderdog(s[0].schoolName)
        ? count(s, (season) => won(season, 'conference') && schoolTier(season.schoolName) === 'power')
        : 0,
  },
  {
    id: 'first-american',
    label: 'Name in Lights',
    description: 'Have a player named All-American',
    points: 10,
    target: 1,
    progress: (s) => count(s, (season) => honors(season, 'all-american') > 0),
  },
  {
    id: 'player-of-year',
    label: 'Best in the Country',
    description: 'Have the National Player of the Year',
    points: 25,
    target: 1,
    progress: (s) => count(s, (season) => honors(season, 'player-of-year') > 0),
  },
  {
    id: 'ten-seasons',
    label: 'Part of the Furniture',
    description: 'Finish 10 seasons as an athletic director',
    points: 15,
    target: 10,
    progress: (s) => s.length,
  },
  {
    id: 'hundred-wins',
    label: 'The Hundred Club',
    description: 'Reach 100 regular-season wins',
    points: 25,
    target: 100,
    progress: totalWins,
  },
];

export interface MilestoneStatus extends Omit<Milestone, 'progress'> {
  /** The season it was reached, if it has been. */
  year?: number;
  progress: number;
}

function reviewMilestones(seasons: Season[]): MilestoneStatus[] {
  return MILESTONES.map((milestone) => {
    // Runs can end, so look for the first season that got there
    const reached = seasons.find(
      (_, index) => milestone.progress(seasons.slice(0, index + 1)) >= milestone.target
    );
    return {
      ...milestone,
      year: reached?.year,
      progress: Math.min(milestone.target, seasons.length > 0 ? milestone.progress(seasons) : 0),
    };
  });
}

interface CareerGoal {
  id: string;
  label: string;
  description: string;
  points: number;
  target: number;
  progress: (seasons: Season[]) => number;
  availableAt?: (school: School) => boolean;
}

export const GOAL_REWARD = { boardConfidence: 8, boosterSupport: 8 };

const CAREER_GOALS: CareerGoal[] = [
  {
    id: 'dynasty',
    label: 'Build a dynasty',
    description: 'Win three national titles.',
    points: 120,
    target: 3,
    progress: (s) => count(s, (season) => won(season, 'national')),
  },
  {
    id: 'conference-rule',
    label: 'Rule the conference',
    description: 'Win three conference titles.',
    points: 70,
    target: 3,
    progress: (s) => count(s, (season) => won(season, 'conference')),
  },
  {
    id: 'underdog-story',
    label: 'Turn around an underdog',
    description: 'Make the playoff twice at a school nobody expects to be there.',
    points: 80,
    target: 2,
    progress: (s) => count(s, (season) => madePlayoff(season) && isUnderdog(season.schoolName)),
    availableAt: (school) => isUnderdog(school.name),
  },
  {
    id: 'own-the-rival',
    label: 'Own the rivalry',
    description: 'Beat your rival four years in a row.',
    points: 60,
    target: 4,
    progress: (s) => currentRun(s, (season) => season.beatRival === true),
  },
  {
    id: 'steady-hand',
    label: 'Be the steady hand',
    description: 'Meet the Board’s win target four years in a row.',
    points: 50,
    target: 4,
    progress: (s) => currentRun(s, metTarget),
  },
  {
    id: 'balance-books',
    label: 'Balance the books',
    description: 'Finish five years in a row without losing money.',
    points: 50,
    target: 5,
    progress: (s) => currentRun(s, (season) => season.netCashChange >= 0),
  },
];

const findGoal = (id: string) => CAREER_GOALS.find((goal) => goal.id === id);

/** Goals open to this career: not finished yet, and possible at this school. */
export function availableGoals({ legacy, school }: Career): CareerGoal[] {
  return CAREER_GOALS.filter(
    (goal) =>
      goal.id !== legacy.goal?.id &&
      !legacy.completed.some(({ id }) => id === goal.id) &&
      (goal.availableAt?.(school) ?? true)
  );
}

/** Sets the goal. Only seasons that finish from now on count toward it. */
export function chooseGoal(state: GameState, id: string): GameState {
  if (state.fired || !availableGoals(state).some((goal) => goal.id === id)) return state;
  return {
    ...state,
    legacy: { ...state.legacy, goal: { id, seasonsBefore: state.history.length } },
  };
}

export interface GoalStatus {
  goal: CareerGoal;
  progress: number;
}

export function goalStatus(career: Pick<Career, 'history' | 'school' | 'legacy'>): GoalStatus | undefined {
  const chosen = career.legacy.goal;
  const goal = chosen && findGoal(chosen.id);
  if (!goal) return undefined;
  const seasons = seasonsOf(career).slice(chosen.seasonsBefore);
  return { goal, progress: Math.min(goal.target, seasons.length > 0 ? goal.progress(seasons) : 0) };
}

const RANKS = [
  { score: 800, label: 'Legend' },
  { score: 450, label: 'Renowned' },
  { score: 220, label: 'Proven' },
  { score: 80, label: 'Respected' },
];

export interface Legacy {
  score: number;
  rank: string;
  nextRank?: { label: string; pointsAway: number };
  breakdown: Array<{ label: string; points: number }>;
  trophies: Trophy[];
  milestones: MilestoneStatus[];
  goalsDone: Array<{ label: string; year: number }>;
}

/** Everything a career has earned. Worked out from its history, so older careers count too. */
export function reviewLegacy(career: Career): Legacy {
  const seasons = seasonsOf(career);
  const trophies = seasons.flatMap(trophiesIn).reverse();
  const milestones = reviewMilestones(seasons);
  const goalsDone = career.legacy.completed.flatMap(({ id, year }) => {
    const goal = findGoal(id);
    return goal ? [{ label: goal.label, year, points: goal.points }] : [];
  });
  const firings =
    seasons.filter((season, index) =>
      wasFiredAfter(season, seasons[index + 1]?.schoolName ?? career.school.name)
    ).length + Number(Boolean(career.fired));
  const sum = (items: Array<{ points: number }>) =>
    items.reduce((total, { points }) => total + points, 0);

  const breakdown = [
    { label: 'Wins', points: totalWins(seasons) * WIN_POINTS },
    { label: 'Win targets met', points: count(seasons, metTarget) * TARGET_POINTS },
    { label: 'Playoff trips', points: count(seasons, madePlayoff) * PLAYOFF_POINTS },
    {
      label: 'Trophies',
      points: trophies.reduce((total, { kind }) => total + TROPHY_POINTS[kind], 0),
    },
    {
      label: 'Player awards',
      points: seasons
        .flatMap((season) => season.awards ?? [])
        .reduce((total, { kind }) => total + AWARD_POINTS[kind], 0),
    },
    { label: 'Milestones', points: sum(milestones.filter(({ year }) => year !== undefined)) },
    { label: 'Career goals', points: sum(goalsDone) },
    { label: 'Firings', points: firings * FIRING_POINTS },
  ].filter(({ points }) => points !== 0);

  const score = Math.max(0, sum(breakdown));
  const next = RANKS.filter((rank) => rank.score > score).pop();
  return {
    score,
    rank: RANKS.find((rank) => score >= rank.score)?.label ?? 'Newcomer',
    nextRank: next && { label: next.label, pointsAway: next.score - score },
    breakdown,
    trophies,
    milestones,
    goalsDone,
  };
}

/** What the season that just closed added: new milestones, and the goal if it was met. */
export function closeSeasonLegacy(career: Pick<Career, 'history' | 'school' | 'legacy'>): {
  legacy: GameState['legacy'];
  milestones: MilestoneStatus[];
  goal?: CareerGoal;
} {
  const { year } = career.history[0];
  const milestones = reviewMilestones(seasonsOf(career)).filter((item) => item.year === year);
  const status = goalStatus(career);
  if (!status || status.progress < status.goal.target) return { legacy: career.legacy, milestones };
  return {
    legacy: { completed: [...career.legacy.completed, { id: status.goal.id, year }] },
    milestones,
    goal: status.goal,
  };
}
