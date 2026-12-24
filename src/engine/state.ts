import { EVENT_TEMPLATES } from '../data/events';
import type { CoachCandidate, FacilityProject } from '../data/operations';
import { STARTER_SCHOOLS } from '../data/schools';
import {
  growBudget,
  nilFromRevenueShare,
  projectBudget,
  projectNil,
  transferGoodwill,
} from './economy';
import type {
  BoardStatus,
  DecisionEffect,
  GameState,
  InboxMessage,
  ScheduledGame,
  School,
  SeasonPhase,
  SeasonSummary,
} from '../types/game';

export const SAVE_VERSION = 2;

export const DEFAULT_COMPLIANCE_STAFFING = 2_000_000;
export const MIN_COMPLIANCE_STAFFING = 500_000;
export const MAX_COMPLIANCE_STAFFING = 4_000_000;
export const MIN_REVENUE_SHARE = 5_000_000;
export const MAX_CONTRACT_YEARS = 6;

/** Below this standing, the program risks sanctions at each season review. */
const AUDIT_THRESHOLD = 60;
/** Below this confidence, the season review escalates the AD's board status. */
const BOARD_WARNING_LEVEL = 40;
const BOARD_ULTIMATUM_LEVEL = 15;
/** Board confidence lost for a losing year, and for ending a year in debt. */
const DEFICIT_PENALTY = 6;
const DEBT_PENALTY = 20;

/** What happens when a decision's deadline passes without an answer. */
export const IGNORED_EFFECTS: Record<InboxMessage['category'], DecisionEffect> = {
  nil: { fanMorale: -6, boosterSupport: -5, coachHotSeat: 4 },
  compliance: { complianceStanding: -12, boardConfidence: -4 },
  coach: { coachHotSeat: 6, mediaReputation: -3, boardConfidence: -2 },
  booster: { boosterSupport: -7, boardConfidence: -2 },
  media: { mediaReputation: -5, fanMorale: -3 },
  finance: { boardConfidence: -5 },
  conference: { mediaReputation: -3, boardConfidence: -2 },
};

export function isPendingDecision(msg: InboxMessage): boolean {
  return Boolean(msg.choices && !msg.resolvedChoiceId && !msg.expired);
}

const NON_CONF_OPPONENTS = [
  { name: 'Appalachian Valley', mascot: 'Mountaineers', ratingDelta: -16 },
  { name: 'Coastal Pines', mascot: 'Ospreys', ratingDelta: -10 },
  { name: 'Redwood State', mascot: 'Stags', ratingDelta: -4 },
  { name: 'Metro Polytechnic', mascot: 'Engineers', ratingDelta: 6 },
  { name: 'Heartland A&M', mascot: 'Wranglers', ratingDelta: 10 },
  { name: 'Ironworks U', mascot: 'Hammers', ratingDelta: -2 },
];

const CONF_OPPONENTS: Record<string, Array<{ name: string; mascot: string; baseRating: number; rivalry?: boolean }>> = {
  'pac-horizon': [
    { name: 'Willamette State', mascot: 'Loggers', baseRating: 70, rivalry: true },
    { name: 'Sierra Valley', mascot: 'Condors', baseRating: 66 },
    { name: 'Puget Sound Tech', mascot: 'Mariners', baseRating: 72 },
    { name: 'Desert Mesa', mascot: 'Scorpions', baseRating: 63 },
    { name: 'Columbia Basin', mascot: 'Rapids', baseRating: 68 },
    { name: 'Palouse State', mascot: 'Falcons', baseRating: 74 },
    { name: 'Red Rock U', mascot: 'Canyons', baseRating: 61 },
    { name: 'Bayshore State', mascot: 'Pelicans', baseRating: 65 },
  ],
  'great-lakes': [
    { name: 'Wolverine State', mascot: 'Badgers', baseRating: 89, rivalry: true },
    { name: 'Allegheny U', mascot: 'Ironmen', baseRating: 84 },
    { name: 'Prairie Tech', mascot: 'Cornhuskers', baseRating: 78 },
    { name: 'Northstar State', mascot: 'Lakers', baseRating: 81 },
    { name: 'Heartland State', mascot: 'Stallions', baseRating: 76 },
    { name: 'Erie Valley', mascot: 'Sentinels', baseRating: 74 },
    { name: 'Keystone A&M', mascot: 'Nittany', baseRating: 86 },
    { name: 'Lakefront U', mascot: 'Wildcats', baseRating: 79 },
  ],
  'southern-crown': [
    { name: 'Delta State', mascot: 'Gators', baseRating: 83, rivalry: true },
    { name: 'Peachtree U', mascot: 'Bulldogs', baseRating: 88 },
    { name: 'Cypress A&M', mascot: 'Tigers', baseRating: 85 },
    { name: 'Bluegrass State', mascot: 'Thoroughbreds', baseRating: 75 },
    { name: 'Riverbend U', mascot: 'Commodores', baseRating: 72 },
    { name: 'Piedmont Tech', mascot: 'Rebels', baseRating: 80 },
    { name: 'Lowcountry State', mascot: 'Gamecocks', baseRating: 77 },
    { name: 'Smoky Mountain', mascot: 'Vols', baseRating: 84 },
  ],
  'frontier-west': [
    { name: 'Bighorn State', mascot: 'Rams', baseRating: 58, rivalry: true },
    { name: 'Timberline U', mascot: 'Elk', baseRating: 53 },
    { name: 'Badlands Tech', mascot: 'Outlaws', baseRating: 49 },
    { name: 'Wasatch State', mascot: 'Pioneers', baseRating: 62 },
    { name: 'Cimarron A&M', mascot: 'Mustangs', baseRating: 56 },
    { name: 'Glacier Valley', mascot: 'Grizzlies', baseRating: 54 },
    { name: 'High Desert', mascot: 'Coyotes', baseRating: 50 },
    { name: 'Silver Spur', mascot: 'Broncos', baseRating: 60 },
  ],
};

function clamp(value: number, min: number, max: number): number {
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
  const teamRating = computeTeamRating(school);
  const homeBonus = isHome ? 4 : -2;
  const diff = teamRating + homeBonus - opponentRating;
  const prob = 50 + diff * 2.7;
  return clamp(prob, 5, 95);
}

export function generateSchedule(school: School): ScheduledGame[] {
  const teamBase = computeTeamRating(school);
  const nonConf = [...NON_CONF_OPPONENTS]
    .sort(() => Math.random() - 0.5)
    .slice(0, 4)
    .map((opp, idx) => {
      const oppRating = clamp(teamBase + opp.ratingDelta + (Math.random() * 6 - 3), 38, 95);
      const isHome = idx % 2 === 0;
      return {
        week: idx + 1,
        opponentName: opp.name,
        opponentMascot: opp.mascot,
        opponentRating: oppRating,
        isConference: false,
        isHome,
        isRivalry: false,
        played: false,
        winProbability: calculateWinProbability(school, oppRating, isHome),
      };
    });

  const confPool = CONF_OPPONENTS[school.conference.id] ?? CONF_OPPONENTS['pac-horizon'];
  const confGames = confPool.map((opp, idx) => {
    const oppRating = clamp(opp.baseRating + (Math.random() * 6 - 3), 42, 96);
    const isHome = idx % 2 === 1;
    return {
      week: idx + 5,
      opponentName: opp.name,
      opponentMascot: opp.mascot,
      opponentRating: oppRating,
      isConference: true,
      isHome,
      isRivalry: Boolean(opp.rivalry),
      played: false,
      winProbability: calculateWinProbability(school, oppRating, isHome),
    };
  });

  // Put rivalry game at Week 12
  const rivalryIdx = confGames.findIndex((g) => g.isRivalry);
  if (rivalryIdx !== -1 && rivalryIdx !== confGames.length - 1) {
    const last = confGames[confGames.length - 1];
    confGames[confGames.length - 1] = confGames[rivalryIdx];
    confGames[rivalryIdx] = last;
  }

  return [...nonConf, ...confGames].map((g, idx) => ({ ...g, week: idx + 1 }));
}

function createEventMessage(
  year: number,
  week: number,
  phase: SeasonPhase,
  seenEventIds: string[]
): InboxMessage | null {
  const eligible = EVENT_TEMPLATES.filter(
    (evt) => evt.phases.includes(phase) && !seenEventIds.includes(evt.id)
  );
  const pool =
    eligible.length > 0 ? eligible : EVENT_TEMPLATES.filter((evt) => evt.phases.includes(phase));
  if (pool.length === 0) return null;

  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    id: `${picked.id}-${year}-${phase}-${week}-${Math.floor(Math.random() * 1000)}`,
    eventTemplateId: picked.id,
    from: picked.from,
    role: picked.role,
    subject: picked.subject,
    body: picked.body,
    week,
    year,
    category: picked.category,
    urgent: picked.urgent,
    read: false,
    choices: picked.choices,
    weeksLeft: picked.urgent ? 2 : 3,
  };
}

function createInitialInbox(school: School, year: number): InboxMessage[] {
  const firstEvent = createEventMessage(year, 1, 'offseason', []);
  const welcome: InboxMessage = {
    id: `welcome-board-${year}`,
    from: 'Dr. Elena Morales',
    role: 'University President',
    subject: `Welcome to ${school.name}`,
    body: `The Board expects at least ${school.expectationWins} wins this season while keeping our budget healthy and compliance spotless. Check your Schedule tab to preview the slate and resolve Inbox decisions as the calendar moves forward.`,
    week: 1,
    year,
    category: 'finance',
    urgent: false,
    read: false,
  };

  return firstEvent ? [firstEvent, welcome] : [welcome];
}

interface PriorCareer {
  year: number;
  history: SeasonSummary[];
  log: string[];
}

export function createInitialGameState(schoolId?: string, prior?: PriorCareer): GameState {
  const template =
    STARTER_SCHOOLS.find((s) => s.id === schoolId) ?? STARTER_SCHOOLS[0];
  const school = structuredClone(template);
  const year = prior?.year ?? 2026;
  const inbox = createInitialInbox(school, year);
  const seenEventIds = inbox
    .map((m) => m.eventTemplateId)
    .filter((id): id is string => Boolean(id));

  return {
    version: SAVE_VERSION,
    adName: 'Director',
    clock: {
      year,
      week: 1,
      phase: 'offseason',
    },
    school,
    schedule: generateSchedule(school),
    history: prior?.history ?? [],
    inbox,
    seenEventIds,
    log: [
      `${year} Offseason, Wk 1: Named Athletic Director of ${school.name} (${school.archetype}).`,
      ...(prior?.log ?? []),
    ].slice(0, 60),
    activeTab: 'dashboard',
    showNewCareer: false,
    careerStarted: Boolean(schoolId),
    boardStatus: 'secure',
  };
}

const PHASE_LABELS: Record<SeasonPhase, string> = {
  offseason: 'Offseason',
  spring: 'Spring Ball',
  preseason: 'Preseason Camp',
  'regular-season': 'Regular Season',
  postseason: 'Postseason',
  'coaching-carousel': 'Coaching Carousel',
};

export function formatPhase(phase: SeasonPhase): string {
  return PHASE_LABELS[phase];
}

export function applyDecisionEffects(school: School, effects: DecisionEffect): School {
  const next = structuredClone(school);

  if (effects.cashOnHand) next.financials.cashOnHand += effects.cashOnHand;
  if (effects.nilCollectivePool) {
    next.financials.nilCollectivePool = Math.max(
      0,
      next.financials.nilCollectivePool + effects.nilCollectivePool
    );
  }
  if (effects.prestige) next.prestige = clamp(next.prestige + effects.prestige, 20, 99);
  if (effects.boardConfidence) {
    next.stakeholders.boardConfidence = clamp(
      next.stakeholders.boardConfidence + effects.boardConfidence,
      0,
      100
    );
  }
  if (effects.boosterSupport) {
    next.stakeholders.boosterSupport = clamp(
      next.stakeholders.boosterSupport + effects.boosterSupport,
      0,
      100
    );
  }
  if (effects.fanMorale) {
    next.stakeholders.fanMorale = clamp(next.stakeholders.fanMorale + effects.fanMorale, 0, 100);
  }
  if (effects.mediaReputation) {
    next.stakeholders.mediaReputation = clamp(
      next.stakeholders.mediaReputation + effects.mediaReputation,
      0,
      100
    );
  }
  if (effects.complianceStanding) {
    next.stakeholders.complianceStanding = clamp(
      next.stakeholders.complianceStanding + effects.complianceStanding,
      0,
      100
    );
  }
  if (effects.coachHotSeat) {
    next.headCoach.hotSeat = clamp(next.headCoach.hotSeat + effects.coachHotSeat, 0, 100);
  }
  if (effects.coachOverall) {
    next.headCoach.overall = clamp(next.headCoach.overall + effects.coachOverall, 45, 99);
  }
  if (effects.stadiumGrade) {
    next.facilities.stadiumGrade = clamp(
      next.facilities.stadiumGrade + effects.stadiumGrade,
      20,
      100
    );
  }
  if (effects.trainingFacilityGrade) {
    next.facilities.trainingFacilityGrade = clamp(
      next.facilities.trainingFacilityGrade + effects.trainingFacilityGrade,
      20,
      100
    );
  }
  if (effects.annualSalary) {
    const previousSalary = next.headCoach.annualSalary;
    next.headCoach.annualSalary = Math.max(500_000, previousSalary + effects.annualSalary);
    next.financials.expensesProjected += next.headCoach.annualSalary - previousSalary;
    next.headCoach.buyout = Math.round(next.headCoach.annualSalary * Math.max(1, next.headCoach.contractYearsRemaining) * 0.7);
  }

  return next;
}

export function resolveInboxChoice(
  state: GameState,
  messageId: string,
  choiceId: string
): GameState {
  const msg = state.inbox.find((m) => m.id === messageId);
  if (!msg || !isPendingDecision(msg)) return state;

  const choice = msg.choices?.find((c) => c.id === choiceId);
  if (!choice) return state;
  if (choice.minCash && state.school.financials.cashOnHand < choice.minCash) return state;

  const nextSchool = applyDecisionEffects(state.school, choice.effects);
  const nextInbox = state.inbox.map((m) =>
    m.id === messageId
      ? { ...m, read: true, urgent: false, resolvedChoiceId: choiceId, resolvedOutcome: choice.outcomeText }
      : m
  );

  // Refresh win probabilities for unplayed games after rating changes
  const nextSchedule = state.schedule.map((game) =>
    game.played
      ? game
      : {
          ...game,
          winProbability: calculateWinProbability(nextSchool, game.opponentRating, game.isHome),
        }
  );

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Decision — "${msg.subject}" → ${choice.label}.`;

  return {
    ...state,
    school: nextSchool,
    schedule: nextSchedule,
    inbox: nextInbox,
    log: [entry, ...state.log].slice(0, 60),
  };
}

export function markMessageRead(state: GameState, messageId: string): GameState {
  return {
    ...state,
    inbox: state.inbox.map((m) => (m.id === messageId ? { ...m, read: true } : m)),
  };
}

function getNextClock(state: GameState): GameState['clock'] {
  const { year, week, phase } = state.clock;
  const maxWeeks: Record<SeasonPhase, number> = {
    offseason: 2,
    spring: 2,
    preseason: 2,
    'regular-season': 12,
    postseason: 2,
    'coaching-carousel': 2,
  };
  const order: SeasonPhase[] = [
    'offseason',
    'spring',
    'preseason',
    'regular-season',
    'postseason',
    'coaching-carousel',
  ];

  if (week < maxWeeks[phase]) {
    return { year, week: week + 1, phase };
  }

  const nextIdx = (order.indexOf(phase) + 1) % order.length;
  const nextPhase = order[nextIdx];
  const nextYear = nextPhase === 'offseason' ? year + 1 : year;
  return { year: nextYear, week: 1, phase: nextPhase };
}

function simulateScore(won: boolean, teamRating: number, oppRating: number): [number, number] {
  const diff = teamRating - oppRating;
  const baseWinner = clamp(24 + Math.max(0, diff * 0.35) + Math.random() * 18, 17, 52);
  const margin = clamp(3 + Math.random() * (won ? 17 : 14), 1, 31);
  const loserScore = Math.max(3, baseWinner - margin);
  return won ? [baseWinner, loserScore] : [loserScore, baseWinner];
}

/** Counts down decision deadlines and applies the cost of any that lapse. */
function lapseDecisions(
  school: School,
  inbox: InboxMessage[]
): { school: School; inbox: InboxMessage[]; lapsed: InboxMessage[] } {
  let nextSchool = school;
  const lapsed: InboxMessage[] = [];
  const nextInbox = inbox.map((msg) => {
    if (!isPendingDecision(msg) || msg.weeksLeft === undefined) return msg;
    if (msg.weeksLeft > 1) return { ...msg, weeksLeft: msg.weeksLeft - 1 };
    nextSchool = applyDecisionEffects(nextSchool, IGNORED_EFFECTS[msg.category]);
    lapsed.push(msg);
    return {
      ...msg,
      weeksLeft: 0,
      expired: true,
      urgent: false,
      read: true,
      resolvedOutcome: 'You never answered, and people noticed.',
    };
  });
  return { school: nextSchool, inbox: nextInbox, lapsed };
}

/** Percent chance of sanctions at the season review. */
export function auditRisk(school: School): number {
  const gap = AUDIT_THRESHOLD - school.stakeholders.complianceStanding;
  return clamp((gap / AUDIT_THRESHOLD) * 100, 0, 100);
}

/**
 * Season-end job review. Low confidence escalates one step a year, from warning
 * to ultimatum to firing. Hitting the win target survives an ultimatum.
 */
function reviewBoardStatus(
  current: BoardStatus,
  confidence: number,
  metWinTarget: boolean
): BoardStatus | 'fired' {
  if (confidence >= BOARD_WARNING_LEVEL) return 'secure';
  if (current === 'ultimatum') return metWinTarget ? 'warning' : 'fired';
  if (current === 'warning' || confidence < BOARD_ULTIMATUM_LEVEL) return 'ultimatum';
  return 'warning';
}

/** Up to two smaller programs willing to hire an AD fired from this school. */
function findJobOffers(schoolId: string): string[] {
  const current = STARTER_SCHOOLS.find((s) => s.id === schoolId);
  if (!current) return [];
  return STARTER_SCHOOLS.filter((s) => s.prestige < current.prestige)
    .sort((a, b) => b.prestige - a.prestige)
    .slice(0, 2)
    .map((s) => s.id);
}

export function acceptJobOffer(state: GameState, schoolId: string): GameState {
  if (!state.fired?.offerSchoolIds.includes(schoolId)) return state;
  return createInitialGameState(schoolId, {
    year: state.fired.year + 1,
    history: state.history,
    log: state.log,
  });
}

export function advanceWeek(state: GameState): GameState {
  if (state.fired) return state;
  const nextClock = getNextClock(state);
  const lapse = lapseDecisions(structuredClone(state.school), state.inbox);
  const nextSchool = lapse.school;
  let nextBoardStatus = state.boardStatus;
  let fired: GameState['fired'];
  let nextSchedule = [...state.schedule];
  let nextHistory = [...state.history];
  const newLogs = lapse.lapsed.map(
    (msg) =>
      `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Missed the deadline on "${msg.subject}".`
  );
  let nextInbox = lapse.inbox;
  let nextSeen = [...state.seenEventIds];

  // If currently in regular season, simulate this week's game before moving clock
  if (state.clock.phase === 'regular-season') {
    const gameIdx = nextSchedule.findIndex((g) => g.week === state.clock.week && !g.played);
    if (gameIdx !== -1) {
      const game = nextSchedule[gameIdx];
      const winProb = calculateWinProbability(nextSchool, game.opponentRating, game.isHome);
      const won = Math.random() * 100 < winProb;
      const [teamScore, opponentScore] = simulateScore(
        won,
        computeTeamRating(nextSchool),
        game.opponentRating
      );

      nextSchedule[gameIdx] = {
        ...game,
        played: true,
        winProbability: winProb,
        teamScore,
        opponentScore,
        result: won ? 'W' : 'L',
      };

      if (won) {
        nextSchool.record.wins += 1;
        if (game.isConference) nextSchool.record.confWins += 1;
        nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale + (game.isRivalry ? 8 : 4), 0, 100);
        nextSchool.stakeholders.boosterSupport = clamp(nextSchool.stakeholders.boosterSupport + (game.isRivalry ? 5 : 2), 0, 100);
        nextSchool.stakeholders.mediaReputation = clamp(nextSchool.stakeholders.mediaReputation + 2, 0, 100);
        nextSchool.headCoach.hotSeat = clamp(nextSchool.headCoach.hotSeat - (game.isRivalry ? 10 : 4), 0, 100);
      } else {
        nextSchool.record.losses += 1;
        if (game.isConference) nextSchool.record.confLosses += 1;
        nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale - (game.isRivalry ? 9 : 4), 0, 100);
        nextSchool.stakeholders.boosterSupport = clamp(nextSchool.stakeholders.boosterSupport - (game.isRivalry ? 6 : 3), 0, 100);
        nextSchool.headCoach.hotSeat = clamp(nextSchool.headCoach.hotSeat + (game.isRivalry ? 11 : 5), 0, 100);
      }

      const venue = game.isHome ? 'vs' : '@';
      const rivalTag = game.isRivalry ? ' [RIVALRY]' : '';
      newLogs.push(
        `${state.clock.year} Wk ${game.week}${rivalTag}: ${won ? 'WIN' : 'LOSS'} ${teamScore}-${opponentScore} ${venue} ${game.opponentName}`
      );
    }
  }

  // Entering postseason: evaluate expectations & add season summary
  if (state.clock.phase === 'regular-season' && nextClock.phase === 'postseason') {
    const { wins, losses, confWins, confLosses } = nextSchool.record;
    const diff = wins - nextSchool.expectationWins;
    const budget = projectBudget({
      school: nextSchool,
      schedule: nextSchedule,
      clock: state.clock,
    });
    const netCash = budget.net;
    const nil = projectNil(nextSchool);

    nextSchool.financials.cashOnHand += netCash;
    nextSchool.financials.nilCollectivePool = nil.nextPool;
    nextSchool.stakeholders.boardConfidence = clamp(
      nextSchool.stakeholders.boardConfidence + diff * 5,
      0,
      100
    );
    nextSchool.prestige = clamp(nextSchool.prestige + Math.sign(diff) * Math.min(3, Math.abs(diff)), 20, 99);

    const summary: SeasonSummary = {
      year: state.clock.year,
      schoolName: nextSchool.name,
      wins,
      losses,
      confWins,
      confLosses,
      expectationWins: nextSchool.expectationWins,
      bowlEligible: wins >= 6,
      coachName: nextSchool.headCoach.name,
      netCashChange: netCash,
    };
    nextHistory = [summary, ...nextHistory];

    const moneyRecap = `The year ${netCash >= 0 ? `added ${formatCurrency(netCash)} to` : `took ${formatCurrency(-netCash)} from`} reserves. We paid players ${formatCurrency(nil.spent)} in NIL, leaving ${formatCurrency(nil.nextPool)} in the pool for next season.`;

    const recap: InboxMessage = {
      id: `season-recap-${state.clock.year}`,
      from: 'Dr. Elena Morales',
      role: 'University President',
      subject: `${state.clock.year} Season Review: ${wins}-${losses}`,
      body:
        diff >= 0
          ? `Strong finish! Going ${wins}-${losses} (${confWins}-${confLosses} ${nextSchool.conference.shortName}) met or beat the Board's ${nextSchool.expectationWins}-win target. ${moneyRecap}`
          : `We finished ${wins}-${losses} (${confWins}-${confLosses} ${nextSchool.conference.shortName}), short of our ${nextSchool.expectationWins}-win expectation. Donors and the Board will expect a response this offseason. ${moneyRecap}`,
      week: nextClock.week,
      year: nextClock.year,
      category: 'finance',
      urgent: diff <= -2,
      read: false,
    };
    nextInbox = [recap, ...nextInbox];
    newLogs.push(
      `${state.clock.year} Regular Season Complete: ${wins}-${losses} (Target: ${nextSchool.expectationWins} wins).`
    );

    const reviewMessage = (
      id: string,
      message: Pick<InboxMessage, 'from' | 'role' | 'subject' | 'body' | 'category'>
    ): InboxMessage => ({
      id: `${id}-${state.clock.year}`,
      ...message,
      week: nextClock.week,
      year: nextClock.year,
      urgent: true,
      read: false,
    });

    if (Math.random() * 100 < auditRisk(nextSchool)) {
      const fine = Math.round(budget.revenue * 0.04);
      nextSchool.financials.cashOnHand -= fine;
      nextSchool.prestige = clamp(nextSchool.prestige - 4, 20, 99);
      nextSchool.stakeholders.boardConfidence = clamp(
        nextSchool.stakeholders.boardConfidence - 12,
        0,
        100
      );
      nextSchool.stakeholders.complianceStanding = clamp(
        nextSchool.stakeholders.complianceStanding + 15,
        0,
        100
      );
      nextInbox = [
        reviewMessage('sanctions', {
          from: 'Naomi Patel',
          role: 'Director of Compliance',
          subject: 'Audit Findings: Program Sanctioned',
          body: `Investigators found systemic failures. We were fined ${formatCurrency(fine)}, our prestige took a hit, and the Board is furious. Raise compliance standing to ${AUDIT_THRESHOLD}% or higher to end the risk.`,
          category: 'compliance',
        }),
        ...nextInbox,
      ];
      newLogs.push(`${state.clock.year} Sanctions: fined ${formatCurrency(fine)} after a failed audit.`);
    }

    if (nextSchool.financials.cashOnHand < 0) {
      nextSchool.stakeholders.boardConfidence = clamp(
        nextSchool.stakeholders.boardConfidence - DEBT_PENALTY,
        0,
        100
      );
      newLogs.push(`${state.clock.year} Finances: closed the year in debt. Board confidence fell.`);
    } else if (netCash < 0) {
      nextSchool.stakeholders.boardConfidence = clamp(
        nextSchool.stakeholders.boardConfidence - DEFICIT_PENALTY,
        0,
        100
      );
      newLogs.push(
        `${state.clock.year} Finances: lost ${formatCurrency(-netCash)} on the year. Board confidence fell.`
      );
    }
    growBudget(nextSchool);

    const review = reviewBoardStatus(
      state.boardStatus,
      nextSchool.stakeholders.boardConfidence,
      diff >= 0
    );
    if (review === 'fired') {
      fired = {
        year: state.clock.year,
        schoolName: nextSchool.name,
        wins,
        losses,
        offerSchoolIds: findJobOffers(nextSchool.id),
      };
      newLogs.push(`${state.clock.year}: Fired as Athletic Director of ${nextSchool.name}.`);
    } else {
      nextBoardStatus = review;
      if (review !== 'secure') {
        const isUltimatum = review === 'ultimatum';
        nextInbox = [
          reviewMessage(`board-${review}`, {
            from: 'Arthur Pendelton',
            role: 'Board of Regents Chair',
            subject: isUltimatum ? 'Final Notice From the Board' : 'The Board Is Losing Patience',
            body: isUltimatum
              ? `This is your last chance. Win at least ${nextSchool.expectationWins} games next season or get Board confidence back to ${BOARD_WARNING_LEVEL}%, or we will replace you.`
              : `Board confidence is down to ${nextSchool.stakeholders.boardConfidence}%. If it is still under ${BOARD_WARNING_LEVEL}% after next season, you will be on a final notice.`,
            category: 'finance',
          }),
          ...nextInbox,
        ];
        newLogs.push(
          `${state.clock.year} Board Review: ${isUltimatum ? 'final notice issued' : 'formal warning issued'}.`
        );
      }
    }
  }

  // Rolling over to a brand new year in Offseason
  if (state.clock.phase === 'coaching-carousel' && nextClock.phase === 'offseason') {
    nextSchool.record = { wins: 0, losses: 0, confWins: 0, confLosses: 0 };
    nextSchool.headCoach.age += 1;
    nextSchool.headCoach.contractYearsRemaining = Math.max(
      0,
      nextSchool.headCoach.contractYearsRemaining - 1
    );
    nextSchool.headCoach.buyout = Math.round(
      nextSchool.headCoach.annualSalary * Math.max(0.5, nextSchool.headCoach.contractYearsRemaining) * 0.7
    );
    nextSchedule = generateSchedule(nextSchool);
    nextSeen = [];
    newLogs.push(`${nextClock.year} Season Open: New 12-game schedule released.`);
  }

  // Spawn an AD decision event on phase transitions or occasionally during regular season
  const phaseChanged = nextClock.phase !== state.clock.phase;
  const shouldSpawnEvent =
    phaseChanged ||
    (nextClock.phase === 'regular-season' && (nextClock.week === 4 || nextClock.week === 8));

  if (shouldSpawnEvent && !fired) {
    const evt = createEventMessage(nextClock.year, nextClock.week, nextClock.phase, nextSeen);
    if (evt) {
      nextInbox = [evt, ...nextInbox];
      if (evt.eventTemplateId) nextSeen.push(evt.eventTemplateId);
    }
  }

  if (newLogs.length === 0) {
    newLogs.push(`${nextClock.year} ${formatPhase(nextClock.phase)}, Wk ${nextClock.week}: Calendar advanced.`);
  }

  return {
    ...state,
    clock: nextClock,
    school: nextSchool,
    boardStatus: nextBoardStatus,
    fired,
    schedule: nextSchedule,
    history: nextHistory,
    inbox: nextInbox,
    seenEventIds: nextSeen,
    log: [...newLogs, ...state.log].slice(0, 60),
  };
}

export function formatCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  }
  return `${sign}$${abs.toLocaleString()}`;
}

function refreshScheduleProbabilities(
  school: School,
  schedule: ScheduledGame[]
): ScheduledGame[] {
  return schedule.map((game) =>
    game.played
      ? game
      : {
          ...game,
          winProbability: calculateWinProbability(school, game.opponentRating, game.isHome),
        }
  );
}

export function canExtendCoach(state: GameState, yearsAdded: number): boolean {
  const coach = state.school.headCoach;
  return (
    coach.lastExtensionYear !== state.clock.year &&
    coach.contractYearsRemaining + yearsAdded <= MAX_CONTRACT_YEARS
  );
}

export function extendHeadCoach(
  state: GameState,
  yearsAdded: number,
  raiseAmount: number
): GameState {
  if (!canExtendCoach(state, yearsAdded)) return state;
  const nextSchool = structuredClone(state.school);
  const coach = nextSchool.headCoach;
  coach.contractYearsRemaining += yearsAdded;
  coach.annualSalary += raiseAmount;
  coach.lastExtensionYear = state.clock.year;
  coach.buyout = Math.round(coach.annualSalary * Math.max(1, coach.contractYearsRemaining) * 0.7);
  coach.hotSeat = clamp(coach.hotSeat - 15, 0, 100);
  nextSchool.financials.expensesProjected += raiseAmount;
  nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale + 4, 0, 100);

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Extended ${coach.name} (+${yearsAdded} yrs, ${formatCurrency(coach.annualSalary)}/yr).`;
  return {
    ...state,
    school: nextSchool,
    log: [entry, ...state.log].slice(0, 60),
  };
}

export function hireHeadCoach(state: GameState, candidate: CoachCandidate): GameState {
  const buyoutCost = state.school.headCoach.buyout;
  if (state.school.financials.cashOnHand < buyoutCost) return state;

  const oldCoach = state.school.headCoach;
  const nextSchool = structuredClone(state.school);
  nextSchool.financials.cashOnHand -= buyoutCost;
  nextSchool.financials.expensesProjected += candidate.annualSalary - oldCoach.annualSalary;
  nextSchool.headCoach = {
    name: candidate.name,
    age: candidate.age,
    archetype: candidate.archetype,
    overall: candidate.overall,
    annualSalary: candidate.annualSalary,
    contractYearsRemaining: candidate.yearsRequested,
    buyout: Math.round(candidate.annualSalary * candidate.yearsRequested * 0.7),
    hotSeat: 10,
    lastExtensionYear: state.clock.year,
  };
  nextSchool.stakeholders.boosterSupport = clamp(
    nextSchool.stakeholders.boosterSupport + (candidate.overall >= oldCoach.overall ? 6 : -4),
    0,
    100
  );
  nextSchool.stakeholders.fanMorale = clamp(
    nextSchool.stakeholders.fanMorale + (candidate.overall >= oldCoach.overall ? 8 : -5),
    0,
    100
  );
  nextSchool.stakeholders.boardConfidence = clamp(
    nextSchool.stakeholders.boardConfidence + (buyoutCost > 12_000_000 ? -6 : 2),
    0,
    100
  );

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Bought out ${oldCoach.name} (${formatCurrency(buyoutCost)}) and hired ${candidate.name} (${candidate.archetype}, OVR ${candidate.overall}).`;
  return {
    ...state,
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}

export function allocateCashToNil(state: GameState, amount: number): GameState {
  if (amount <= 0 || state.school.financials.cashOnHand < amount) return state;
  const nextSchool = structuredClone(state.school);
  nextSchool.financials.cashOnHand -= amount;
  nextSchool.financials.nilCollectivePool += amount;
  const goodwill = transferGoodwill(state.school, amount);
  nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale + goodwill.fans, 0, 100);
  nextSchool.stakeholders.boosterSupport = clamp(
    nextSchool.stakeholders.boosterSupport + goodwill.boosters,
    0,
    100
  );

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Allocated ${formatCurrency(amount)} from cash reserves to NIL Collective.`;
  return {
    ...state,
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}

/**
 * Annual allocations are billed when the regular season ends, so they lock at
 * kickoff. Otherwise a mid-season cut would dodge the bill.
 */
export function canAdjustBudget(
  state: GameState,
  deltaExpenses: number,
  target: 'nil' | 'compliance'
): boolean {
  if (state.clock.phase === 'regular-season') return false;
  const { financials } = state.school;
  if (target === 'nil') {
    return (
      financials.revenueShareCap + deltaExpenses >= MIN_REVENUE_SHARE &&
      financials.nilCollectivePool + nilFromRevenueShare(deltaExpenses) >= 0
    );
  }
  const staffing =
    (financials.complianceStaffing ?? DEFAULT_COMPLIANCE_STAFFING) + deltaExpenses;
  return staffing >= MIN_COMPLIANCE_STAFFING && staffing <= MAX_COMPLIANCE_STAFFING;
}

export function adjustOperatingBudget(
  state: GameState,
  deltaExpenses: number,
  target: 'nil' | 'compliance'
): GameState {
  if (!canAdjustBudget(state, deltaExpenses, target)) return state;
  const nextSchool = structuredClone(state.school);
  if (target === 'nil') {
    nextSchool.financials.revenueShareCap += deltaExpenses;
    nextSchool.financials.expensesProjected += deltaExpenses;
    nextSchool.financials.nilCollectivePool += nilFromRevenueShare(deltaExpenses);
  } else {
    nextSchool.financials.complianceStaffing =
      (nextSchool.financials.complianceStaffing ?? DEFAULT_COMPLIANCE_STAFFING) + deltaExpenses;
    nextSchool.financials.expensesProjected += deltaExpenses;
    nextSchool.stakeholders.complianceStanding = clamp(
      nextSchool.stakeholders.complianceStanding + (deltaExpenses > 0 ? 5 : -5),
      0,
      100
    );
  }
  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Adjusted ${target === 'nil' ? 'Revenue Share Cap' : 'Compliance Staffing'} by ${deltaExpenses > 0 ? '+' : ''}${formatCurrency(deltaExpenses)}/yr.`;
  return {
    ...state,
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}

export function upgradeFacility(state: GameState, project: FacilityProject): GameState {
  if (state.school.financials.cashOnHand < project.cost) return state;
  if (state.school.facilities[project.key] >= 100) return state;

  const nextSchool = structuredClone(state.school);
  nextSchool.financials.cashOnHand -= project.cost;
  nextSchool.facilities[project.key] = clamp(
    nextSchool.facilities[project.key] + project.boost,
    20,
    100
  );
  if (project.capacityBoost) nextSchool.facilities.stadiumCapacity += project.capacityBoost;
  if (project.revenueBoost) nextSchool.financials.revenueProjected += project.revenueBoost;
  if (project.prestigeBoost) {
    nextSchool.prestige = clamp(nextSchool.prestige + project.prestigeBoost, 20, 99);
  }
  nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale + 5, 0, 100);
  if (project.key === 'academicCenterGrade') {
    nextSchool.stakeholders.boardConfidence = clamp(
      nextSchool.stakeholders.boardConfidence + 6,
      0,
      100
    );
    nextSchool.stakeholders.complianceStanding = clamp(
      nextSchool.stakeholders.complianceStanding + 4,
      0,
      100
    );
  }

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Completed ${project.label} (${formatCurrency(project.cost)}).`;
  return {
    ...state,
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}
