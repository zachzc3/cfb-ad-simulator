import type { EventContext, EventTemplate } from '../data/eventTypes';
import { EVENT_TEMPLATES, findFollowUp } from '../data/events';
import type { CoachCandidate, FacilityProject } from '../data/operations';
import { RIVALS } from '../data/conferences';
import { STARTER_SCHOOLS } from '../data/schools';
import { createDonors, creditNilWish, grantWish, reviewDonors } from './boosters';
import {
  appointInterim,
  contractBuyout,
  developCoach,
  drawsOffer,
  extensionTerms,
  generateCandidates,
  installCoach,
  matchOfferEffects,
  retires,
} from './coaches';
import {
  growBudget,
  isBudgetLocked,
  isSeasonClosed,
  nilFromRevenueShare,
  projectBudget,
  projectNil,
  transferGoodwill,
} from './economy';
import { createJobOffer, findSmallerPrograms } from './jobs';
import { GOAL_REWARD, closeSeasonLegacy } from './legacy';
import { conferenceTeams, createLeague, playLeagueWeek } from './league';
import {
  createNationalStars,
  pickPlayerOfYear,
  playStarPostseason,
  playStarWeek,
  playerOfYearRace,
  turnOverNationalStars,
} from './nationalStars';
import { playPostseasonWeek, startPostseason } from './postseason';
import { recapSeasonGame } from './recap';
import { AWARD_LABELS, awardEffects, describeAwards, pickAwards, playStats, recordStats } from './stats';
import { calculateWinProbability, clamp, computeTeamRating, gameWinChance, simulateScore } from './ratings';
import { rivalryEffects, rivalrySeries, rivalryWeekMessage } from './rivalry';
import { PROGRAM_COUNT, createRoster, openPortal, turnOverRoster } from './recruiting';
import type {
  BoardStatus,
  DecisionEffect,
  GameState,
  InboxMessage,
  NationalStar,
  ScheduledGame,
  School,
  SeasonPhase,
  SeasonSummary,
} from '../types/game';

export { calculateWinProbability, computeTeamRating } from './ratings';

export const SAVE_VERSION = 2;

export const DEFAULT_COMPLIANCE_STAFFING = 2_000_000;
export const MIN_COMPLIANCE_STAFFING = 500_000;
export const MAX_COMPLIANCE_STAFFING = 4_000_000;
export const MIN_REVENUE_SHARE = 5_000_000;
export const MAX_CONTRACT_YEARS = 6;

/** Below this standing, the program risks sanctions at each season review. */
export const AUDIT_THRESHOLD = 60;
/** Below this confidence, the season review escalates the AD's board status. */
const BOARD_WARNING_LEVEL = 40;
const BOARD_ULTIMATUM_LEVEL = 15;
/** How much of the player's rise or fall in rating the conference rivals match. */
const RIVAL_RESPONSE = 0.4;
const MIN_WIN_TARGET = 4;
const MAX_WIN_TARGET = 11;
/** The Board remembers only part of past goodwill above this level each year. */
const BOARD_NEUTRAL_LEVEL = 50;
const GOODWILL_KEPT = 0.5;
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

/** Brings a decision, halfway between the ones at kickoff and in rivalry week. */
const MIDSEASON_WEEK = 6;
/** Season-end messages that ask for a move, so no random event comes with them. */
const BUSY_MESSAGES = ['portal-open', 'contract-ending', 'coach-retired', 'coach-offer', 'job-offer', 'investigation'];

const COMPLIANCE_HISTORY = 12;

/** Notes any change in compliance standing, newest first, for the Compliance page. */
function recordCompliance(
  state: GameState,
  nextSchool: School,
  label: string
): GameState['complianceEvents'] {
  const change =
    nextSchool.stakeholders.complianceStanding - state.school.stakeholders.complianceStanding;
  if (change === 0) return state.complianceEvents;
  return [{ year: state.clock.year, label, change }, ...state.complianceEvents].slice(
    0,
    COMPLIANCE_HISTORY
  );
}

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

/** A year's schedule. Conference opponents host every other year. */
export function generateSchedule(school: School, year: number): ScheduledGame[] {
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

  const confPool = conferenceTeams(school.conference.id).filter(({ name }) => name !== school.name);
  const original = STARTER_SCHOOLS.find((s) => s.id === school.id) ?? school;
  const rivalShift = (teamBase - computeTeamRating(original)) * RIVAL_RESPONSE;
  const confGames = confPool.map((opp, idx) => {
    const oppRating = clamp(opp.baseRating + rivalShift + (Math.random() * 6 - 3), 42, 96);
    const isHome = (idx + year) % 2 === 1;
    return {
      week: idx + 5,
      opponentName: opp.name,
      opponentMascot: opp.mascot,
      opponentRating: oppRating,
      isConference: true,
      isHome,
      isRivalry: opp.name === RIVALS[school.id],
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

/** Moves an event to the end of the list, which runs from oldest to newest. */
function markSeen(seenEventIds: string[], { eventTemplateId }: InboxMessage): string[] {
  if (!eventTemplateId) return seenEventIds;
  return [...seenEventIds.filter((id) => id !== eventTemplateId), eventTemplateId];
}

function buildEventMessage(
  template: EventTemplate,
  context: EventContext,
  followsUp?: string
): InboxMessage {
  const { year, week, phase } = context.clock;
  const { body, choices } = template;
  return {
    id: `${template.id}-${year}-${phase}-${week}-${Math.floor(Math.random() * 1000)}`,
    eventTemplateId: template.id,
    from: template.from,
    role: template.role,
    subject: template.subject,
    body: typeof body === 'function' ? body(context) : body,
    week,
    year,
    category: template.category,
    urgent: template.urgent,
    read: false,
    choices: typeof choices === 'function' ? choices(context) : choices,
    weeksLeft: template.urgent ? 2 : 3,
    followsUp,
  };
}

/** Picks a fitting event the player hasn't seen, or else one they saw longest ago. */
function createEventMessage(context: EventContext, seenEventIds: string[]): InboxMessage | null {
  const fitting = EVENT_TEMPLATES.filter(
    (evt) => evt.phases.includes(context.clock.phase) && (evt.when?.(context) ?? true)
  );
  if (fitting.length === 0) return null;
  const unseen = fitting.filter((evt) => !seenEventIds.includes(evt.id));
  const picked =
    unseen.length > 0
      ? unseen[Math.floor(Math.random() * unseen.length)]
      : fitting.reduce((oldest, evt) =>
          seenEventIds.indexOf(evt.id) < seenEventIds.indexOf(oldest.id) ? evt : oldest
        );
  return buildEventMessage(picked, context);
}

function createInitialInbox(context: EventContext, seenEventIds: string[]): InboxMessage[] {
  const { school } = context;
  const { year } = context.clock;
  const firstEvent = createEventMessage(context, seenEventIds);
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
  seenEventIds: string[];
  legacy: GameState['legacy'];
  nationalStars: NationalStar[];
}

export function createInitialGameState(schoolId?: string, prior?: PriorCareer): GameState {
  const template =
    STARTER_SCHOOLS.find((s) => s.id === schoolId) ?? STARTER_SCHOOLS[0];
  const school = structuredClone(template);
  const year = prior?.year ?? 2026;
  school.roster = createRoster(school, year);
  const clock: GameState['clock'] = { year, week: 1, phase: 'offseason' };
  const schedule = generateSchedule(school, year);
  const seenBefore = prior?.seenEventIds ?? [];
  // A new school starts fresh, so the first event doesn't react to the old one's results
  const inbox = createInitialInbox({ school, schedule, history: [], clock }, seenBefore);
  const seenEventIds = markSeen(seenBefore, inbox[0]);

  return {
    version: SAVE_VERSION,
    adName: 'Director',
    clock,
    school,
    candidates: generateCandidates(school),
    schedule,
    league: createLeague(schedule),
    nationalStars: prior
      ? turnOverNationalStars(prior.nationalStars, school)
      : createNationalStars(school),
    history: prior?.history ?? [],
    inbox,
    seenEventIds,
    followUps: [],
    log: [
      `${year} Offseason, Wk 1: Named Athletic Director of ${school.name} (${school.archetype}).`,
      ...(prior?.log ?? []),
    ].slice(0, 60),
    activeTab: 'dashboard',
    careerStarted: Boolean(schoolId),
    donors: createDonors(school),
    outreach: {},
    complianceEvents: [],
    legacy: prior?.legacy ?? { completed: [] },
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

/** The phases of a year, in order. */
export const PHASES = Object.keys(PHASE_LABELS) as SeasonPhase[];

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
    next.headCoach.buyout = contractBuyout(next.headCoach);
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
  if (choice.takeJob) return takeBiggerJob(state, choice.takeJob);

  const lost = choice.gamble !== undefined && Math.random() * 100 >= choice.gamble.winChance;
  const nextSchool = applyDecisionEffects(
    state.school,
    lost ? choice.gamble!.loseEffects : choice.effects
  );
  const outcome = lost ? choice.gamble!.loseText : choice.outcomeText;
  if (choice.coachLeaves) appointInterim(nextSchool);
  const nextInbox = state.inbox.map((m) =>
    m.id === messageId
      ? { ...m, read: true, urgent: false, resolvedChoiceId: choiceId, resolvedOutcome: outcome }
      : m
  );

  const { followUp } = choice;
  const followUps =
    followUp && Math.random() * 100 < followUp.chance
      ? [...state.followUps, { eventId: followUp.eventId, followsUp: msg.subject }]
      : state.followUps;

  // Refresh win probabilities for unplayed games after rating changes
  const plan = choice.rivalryPlan?.kind;
  const nextSchedule = refreshScheduleProbabilities(
    nextSchool,
    plan
      ? state.schedule.map((game) => (game.isRivalry ? { ...game, rivalryPlan: plan } : game))
      : state.schedule
  );

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Decision — "${msg.subject}" → ${choice.label}.`;

  return {
    ...state,
    school: nextSchool,
    schedule: nextSchedule,
    inbox: nextInbox,
    followUps,
    complianceEvents: recordCompliance(state, nextSchool, `${msg.subject}: ${choice.label}`),
    log: [entry, ...state.log].slice(0, 60),
  };
}

/** Marks everything as read except decisions still waiting for an answer. */
export function markNewsRead(state: GameState): GameState {
  if (state.inbox.every((msg) => msg.read || isPendingDecision(msg))) return state;
  return {
    ...state,
    inbox: state.inbox.map((msg) => (isPendingDecision(msg) ? msg : { ...msg, read: true })),
  };
}

function getNextClock(state: GameState, postseasonDone?: boolean): GameState['clock'] {
  const { year, week, phase } = state.clock;
  // The postseason lasts as long as the player's team is still in it.
  if (postseasonDone === true) return { year, week: 1, phase: 'coaching-carousel' };
  if (postseasonDone === false) return { year, week: week + 1, phase };

  const maxWeeks: Record<SeasonPhase, number> = {
    offseason: 2,
    spring: 2,
    preseason: 2,
    'regular-season': 12,
    postseason: 2,
    'coaching-carousel': 2,
  };

  if (week < maxWeeks[phase]) {
    return { year, week: week + 1, phase };
  }

  const nextIdx = (PHASES.indexOf(phase) + 1) % PHASES.length;
  const nextPhase = PHASES[nextIdx];
  const nextYear = nextPhase === 'offseason' ? year + 1 : year;
  return { year: nextYear, week: 1, phase: nextPhase };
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
    nextSchool = applyDecisionEffects(nextSchool, msg.ifIgnored?.effects ?? IGNORED_EFFECTS[msg.category]);
    if (msg.ifIgnored?.coachLeaves) appointInterim(nextSchool);
    lapsed.push(msg);
    return {
      ...msg,
      weeksLeft: 0,
      expired: true,
      urgent: false,
      read: true,
      resolvedOutcome: msg.ifIgnored?.outcomeText ?? 'You never answered, and people noticed.',
    };
  });
  return { school: nextSchool, inbox: nextInbox, lapsed };
}

function coachMessage(
  id: string,
  clock: GameState['clock'],
  message: Pick<InboxMessage, 'from' | 'role' | 'subject' | 'body'> & Partial<InboxMessage>
): InboxMessage {
  return {
    id: `${id}-${clock.year}`,
    week: clock.week,
    year: clock.year,
    category: 'coach',
    urgent: true,
    read: false,
    ...message,
  };
}

/** Lets a bigger school come calling. Unanswered, the coach takes the job. */
function createOfferMessage(school: School, clock: GameState['clock']): InboxMessage {
  const coach = school.headCoach;
  const match = matchOfferEffects(coach);
  const leaving = { cashOnHand: coach.buyout, fanMorale: -5, boosterSupport: -3 };
  return coachMessage('coach-offer', clock, {
    from: 'Rick Mercer',
    role: 'Head Coach Agent',
    subject: `A Bigger School Wants ${coach.name}`,
    body: `${coach.name} (OVR ${coach.overall}) has an offer on the table. You can match it, or let the other school pay the ${formatCurrency(coach.buyout)} buyout and promote an interim.`,
    coachName: coach.name,
    weeksLeft: 2,
    choices: [
      {
        id: 'match',
        label: `Match with a ${formatCurrency(match.annualSalary ?? 0)} raise`,
        description: 'Keep your coach, at a higher salary every year.',
        outcomeText: `${coach.name} turned the offer down and is staying.`,
        effects: match,
      },
      {
        id: 'let-go',
        label: 'Take the buyout',
        description: 'An assistant takes over until you hire someone.',
        outcomeText: `${coach.name} left. An interim is in charge.`,
        effects: leaving,
        coachLeaves: true,
      },
    ],
    ifIgnored: {
      effects: { ...leaving, fanMorale: -8, boosterSupport: -6 },
      coachLeaves: true,
      outcomeText: `${coach.name} took the job without hearing from you. An interim is in charge.`,
    },
  });
}

/** A failed audit opens a case. The AD picks how to respond. */
function createInvestigationMessage(
  school: School,
  revenue: number,
  clock: GameState['clock']
): InboxMessage {
  const share = (rate: number) => Math.round((revenue * rate) / 100_000) * 100_000;
  const fullPenalty: DecisionEffect = {
    cashOnHand: -share(0.05),
    prestige: -5,
    boardConfidence: -12,
    fanMorale: -5,
    complianceStanding: 10,
  };
  const winChance = clamp(25 + school.stakeholders.complianceStanding * 0.6, 25, 60);
  return {
    id: `investigation-${clock.year}`,
    from: 'Naomi Patel',
    role: 'Director of Compliance',
    subject: 'Investigators Have Opened a Case',
    body: `Our audit turned up violations and the case is now formal. Decide how we respond. After this, raise compliance standing to ${AUDIT_THRESHOLD}% or higher to avoid another one.`,
    week: clock.week,
    year: clock.year,
    category: 'compliance',
    urgent: true,
    read: false,
    weeksLeft: 2,
    choices: [
      {
        id: 'cooperate',
        label: 'Cooperate fully',
        description: 'Open the books and accept a reduced fine.',
        outcomeText: 'Investigators credited our cooperation and closed the case with a reduced fine.',
        effects: {
          cashOnHand: -share(0.025),
          prestige: -2,
          boardConfidence: -5,
          complianceStanding: 20,
        },
      },
      {
        id: 'self-punish',
        label: 'Punish ourselves first',
        description: 'Give up NIL money and take the public hit, but keep our cash.',
        outcomeText: 'The self-imposed penalties were accepted. The roster will feel it.',
        effects: {
          nilCollectivePool: -Math.round(school.financials.nilCollectivePool * 0.4),
          prestige: -1,
          fanMorale: -7,
          boosterSupport: -5,
          complianceStanding: 18,
        },
      },
      {
        id: 'fight',
        label: 'Fight the charges',
        description: 'Win and walk away nearly clean. Lose and take the full penalty.',
        outcomeText: 'We won. The case was dismissed and the Board is impressed.',
        effects: { boardConfidence: 4, complianceStanding: 5 },
        gamble: {
          winChance,
          loseEffects: fullPenalty,
          loseText: 'We lost, and investigators imposed the full penalty.',
        },
      },
    ],
    ifIgnored: {
      effects: { ...fullPenalty, boardConfidence: -15 },
      outcomeText: 'We never responded, so investigators imposed the full penalty.',
    },
  };
}

/** Closes open decisions about a coach who is no longer here. */
function closeMootDecisions(inbox: InboxMessage[], coachName: string): InboxMessage[] {
  return inbox.map((msg) =>
    isPendingDecision(msg) && msg.coachName !== undefined && msg.coachName !== coachName
      ? {
          ...msg,
          expired: true,
          urgent: false,
          read: true,
          resolvedOutcome: `${msg.coachName} is no longer your coach.`,
        }
      : msg
  );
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

/** Beating the target raises it by a win. Missing it by two or more lowers it by one. */
function nextWinTarget(target: number, wins: number): number {
  if (wins > target) return Math.max(target, Math.min(MAX_WIN_TARGET, target + 1));
  if (wins <= target - 2) return Math.min(target, Math.max(MIN_WIN_TARGET, target - 1));
  return target;
}

function fadeGoodwill(confidence: number): number {
  if (confidence <= BOARD_NEUTRAL_LEVEL) return confidence;
  return Math.round(BOARD_NEUTRAL_LEVEL + (confidence - BOARD_NEUTRAL_LEVEL) * GOODWILL_KEPT);
}

/** Starts at another school the year after the latest season, with the career so far. */
function startAt(schoolId: string, state: GameState, history: SeasonSummary[]): GameState {
  // The best player at the old school becomes one more star to face
  const { name, conference, roster } = state.school;
  const best = [...(roster?.stars ?? [])].sort((a, b) => b.impact - a.impact)[0];
  const old = best ? [{ ...best, school: name, conference: conference.shortName }] : [];
  return createInitialGameState(schoolId, {
    year: history[0].year + 1,
    history,
    log: state.log,
    seenEventIds: state.seenEventIds,
    legacy: state.legacy,
    nationalStars: [...state.nationalStars, ...old],
  });
}

export function acceptJobOffer(state: GameState, schoolId: string): GameState {
  if (!state.fired?.offerSchoolIds.includes(schoolId)) return state;
  return startAt(schoolId, state, state.history);
}

function takeBiggerJob(state: GameState, schoolId: string): GameState {
  const [lastSeason, ...earlier] = state.history;
  return startAt(schoolId, state, [{ ...lastSeason, movedUp: true }, ...earlier]);
}

export function advanceWeek(state: GameState): GameState {
  if (state.fired) return state;
  const postseasonStep =
    state.clock.phase === 'postseason' && state.postseason && !state.postseason.champion
      ? playPostseasonWeek(state.postseason, state.school, state.clock.week)
      : undefined;
  const nextClock = getNextClock(state, postseasonStep?.done);
  const lapse = lapseDecisions(structuredClone(state.school), state.inbox);
  const nextSchool = postseasonStep
    ? applyDecisionEffects(lapse.school, postseasonStep.effects)
    : lapse.school;
  let nextLeague = state.league;
  let nextCandidates = state.candidates;
  let nextDonors = state.donors;
  let nextPostseason = postseasonStep?.postseason ?? state.postseason;
  let nextStars = state.nationalStars;
  let nextBoardStatus = state.boardStatus;
  let fired: GameState['fired'];
  let nextSchedule = [...state.schedule];
  let nextHistory = [...state.history];
  const newLogs = lapse.lapsed.map(
    (msg) =>
      `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: Missed the deadline on "${msg.subject}".`
  );
  if (postseasonStep?.stats) recordStats(nextSchool, postseasonStep.stats);
  if (postseasonStep && state.postseason) {
    const played = playStarPostseason(nextStars, state.postseason, postseasonStep.postseason);
    nextStars = played.stars;
    nextPostseason = played.postseason;
  }
  if (postseasonStep) {
    newLogs.push(...postseasonStep.logs.map((entry) => `${state.clock.year} Postseason: ${entry}`));
  }
  let nextInbox = lapse.inbox;

  const postseasonMessage = (id: string, subject: string, body: string): InboxMessage => ({
    id: `${id}-${state.clock.year}`,
    from: 'Conference Office',
    role: 'Director of Championships',
    subject,
    body,
    week: nextClock.week,
    year: nextClock.year,
    category: 'conference',
    urgent: false,
    read: false,
  });
  if (postseasonStep?.announcement) {
    const { subject, body } = postseasonStep.announcement;
    nextInbox = [postseasonMessage('selection-day', subject, body), ...nextInbox];
  }
  let nextSeen = state.seenEventIds;
  let nextFollowUps = state.followUps;
  let nextLegacy = state.legacy;

  // If currently in regular season, simulate this week's game before moving clock
  if (state.clock.phase === 'regular-season') {
    const gameIdx = nextSchedule.findIndex((g) => g.week === state.clock.week && !g.played);
    if (gameIdx !== -1) {
      const game = nextSchedule[gameIdx];
      const winProb = gameWinChance(nextSchool, game);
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
      const stats = playStats(nextSchool.roster?.stars ?? [], teamScore);
      const heldTrophy = game.isRivalry && rivalrySeries(state).holdsTrophy;
      const rivalry = game.isRivalry
        ? { ...rivalrySeries({ ...state, schedule: nextSchedule }), heldTrophy }
        : undefined;
      nextSchedule[gameIdx].recap = recapSeasonGame(nextSchool, nextSchedule, stats, rivalry);
      recordStats(nextSchool, stats);

      const isMotivator = nextSchool.headCoach.archetype === 'Motivator';
      if (won) {
        nextSchool.record.wins += 1;
        if (game.isConference) nextSchool.record.confWins += 1;
        nextSchool.stakeholders.fanMorale = clamp(
          nextSchool.stakeholders.fanMorale + (game.isRivalry ? 8 : 4) + (isMotivator ? 1 : 0),
          0,
          100
        );
        nextSchool.stakeholders.boosterSupport = clamp(nextSchool.stakeholders.boosterSupport + (game.isRivalry ? 5 : 2), 0, 100);
        nextSchool.stakeholders.mediaReputation = clamp(nextSchool.stakeholders.mediaReputation + 2, 0, 100);
        nextSchool.headCoach.hotSeat = clamp(nextSchool.headCoach.hotSeat - (game.isRivalry ? 10 : 4), 0, 100);
      } else {
        nextSchool.record.losses += 1;
        if (game.isConference) nextSchool.record.confLosses += 1;
        nextSchool.stakeholders.fanMorale = clamp(nextSchool.stakeholders.fanMorale - (game.isRivalry ? 9 : 4), 0, 100);
        nextSchool.stakeholders.boosterSupport = clamp(nextSchool.stakeholders.boosterSupport - (game.isRivalry ? 6 : 3), 0, 100);
        const seatGain = Math.round((game.isRivalry ? 11 : 5) * (isMotivator ? 0.8 : 1));
        nextSchool.headCoach.hotSeat = clamp(nextSchool.headCoach.hotSeat + seatGain, 0, 100);
      }

      if (rivalry) {
        const effects = rivalryEffects(nextSchedule[gameIdx], heldTrophy);
        Object.assign(nextSchool, applyDecisionEffects(nextSchool, effects));
        if (won !== heldTrophy) {
          newLogs.push(
            `${state.clock.year} Rivalry: ${won ? 'we won back' : `${rivalry.opponent} took`} the ${rivalry.trophy}.`
          );
        }
      }

      const venue = game.isHome ? 'vs' : '@';
      const rivalTag = game.isRivalry ? ' [RIVALRY]' : '';
      newLogs.push(
        `${state.clock.year} Wk ${game.week}${rivalTag}: ${won ? 'WIN' : 'LOSS'} ${teamScore}-${opponentScore} ${venue} ${game.opponentName}`
      );
    }
  }

  if (state.clock.phase === 'regular-season') {
    nextLeague = playLeagueWeek(state.league, nextSchedule, state.clock.week);
    const played = playStarWeek(nextStars, nextSchedule, state.clock.week);
    nextStars = played.stars;
    nextSchedule = played.schedule;
  }

  if (state.clock.phase === 'regular-season' && nextClock.phase === 'postseason') {
    nextPostseason = startPostseason(nextSchool, nextLeague, nextSchedule);
    const { wins, losses, confWins, confLosses } = nextSchool.record;
    const [first, second] = nextPostseason.titleGame.teams;
    newLogs.push(
      `${state.clock.year} Regular Season Complete: ${wins}-${losses} (Target: ${nextSchool.expectationWins} wins).`
    );
    if (first.isPlayer || second.isPlayer) {
      nextInbox = [
        postseasonMessage(
          'title-game',
          `You're in the ${nextSchool.conference.shortName} Championship`,
          `A ${confWins}-${confLosses} conference record puts you in the title game against ${first.isPlayer ? second.name : first.name}. A win can also send you to the playoff.`
        ),
        ...nextInbox,
      ];
    }
  }

  // The year closes after the postseason: bill it, then review the season
  const closesSeason =
    state.clock.phase === 'postseason' &&
    nextClock.phase === 'coaching-carousel' &&
    !isSeasonClosed(state);
  if (closesSeason) {
    const { wins, losses, confWins, confLosses } = nextSchool.record;
    const diff = wins - nextSchool.expectationWins;
    const budget = projectBudget({
      school: nextSchool,
      schedule: nextSchedule,
      clock: state.clock,
      history: state.history,
      postseason: nextPostseason,
      donors: state.donors,
    });
    const netCash = budget.net;
    const nil = projectNil(nextSchool);

    nextSchool.financials.cashOnHand += netCash;
    nextSchool.financials.nilCollectivePool = nil.nextPool;
    nextSchool.stakeholders.boardConfidence = clamp(
      fadeGoodwill(nextSchool.stakeholders.boardConfidence) + diff * 5,
      0,
      100
    );
    nextSchool.prestige = clamp(nextSchool.prestige + Math.sign(diff) * Math.min(3, Math.abs(diff)), 20, 99);

    const rivalryGame = nextSchedule.find((game) => game.isRivalry && game.played);
    const race = playerOfYearRace({
      school: nextSchool,
      league: nextLeague,
      schedule: nextSchedule,
      postseason: nextPostseason,
      nationalStars: nextStars,
    });
    const playerOfYear = pickPlayerOfYear(race);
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
      postseasonResult: nextPostseason?.result,
      awards: pickAwards(nextSchool, playerOfYear),
      playerOfYear,
      beatRival: rivalryGame?.result === 'W',
      rivalScore: rivalryGame && [rivalryGame.teamScore!, rivalryGame.opponentScore!],
    };
    nextHistory = [summary, ...nextHistory];
    const earned = closeSeasonLegacy({
      history: nextHistory,
      school: nextSchool,
      legacy: state.legacy,
    });
    nextLegacy = earned.legacy;
    if (earned.goal) Object.assign(nextSchool, applyDecisionEffects(nextSchool, GOAL_REWARD));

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

    /** Shown under the review, one to a line. */
    const highlights = summary.postseasonResult ? [`Postseason: ${summary.postseasonResult}.`] : [];
    const awards = summary.awards ?? [];
    if (awards.length > 0) {
      Object.assign(nextSchool, applyDecisionEffects(nextSchool, awardEffects(awards)));
      highlights.push(`Awards: ${describeAwards(awards)}.`);
      const honors = awards.filter(({ kind }) => kind !== 'mvp' && kind !== 'all-conference');
      for (const { kind, name } of honors) {
        newLogs.push(`${state.clock.year} Awards: ${name} named ${AWARD_LABELS[kind]}.`);
      }
    }

    if (playerOfYear && playerOfYear.school !== nextSchool.name) {
      const { name, position, school, line } = playerOfYear;
      highlights.push(
        `National Player of the Year: ${name}, ${position.toLowerCase()}, ${school} (${line}).`
      );
    }

    if (earned.milestones.length > 0) {
      const lines = earned.milestones.map(({ label, description }) => `${label} (${description.toLowerCase()})`);
      highlights.push(`New milestone${lines.length === 1 ? '' : 's'}: ${lines.join('; ')}.`);
    }
    if (earned.goal) {
      nextInbox = [
        {
          ...recap,
          id: `legacy-${state.clock.year}`,
          subject: 'Career Goal Reached',
          body: `You reached your career goal: ${earned.goal.label.toLowerCase()}. Pick your next one on the Legacy page.`,
          urgent: false,
        },
        ...nextInbox,
      ];
      newLogs.push(`${state.clock.year} Legacy: reached the goal “${earned.goal.label}”.`);
    }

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
      nextInbox = [createInvestigationMessage(nextSchool, budget.revenue, nextClock), ...nextInbox];
      newLogs.push(`${state.clock.year} Compliance: investigators opened a case.`);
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

    const oldTarget = nextSchool.expectationWins;
    nextSchool.expectationWins = nextWinTarget(oldTarget, wins);
    if (nextSchool.expectationWins !== oldTarget) {
      const direction = nextSchool.expectationWins > oldTarget ? 'raised' : 'lowered';
      recap.body += ` The Board ${direction} next season's target from ${oldTarget} to ${nextSchool.expectationWins} wins.`;
      newLogs.push(
        `${state.clock.year} Board ${direction} the win target to ${nextSchool.expectationWins}.`
      );
    }

    const donorReview = reviewDonors(
      state.donors,
      nextSchool,
      nextSchedule,
      nextPostseason,
      diff >= 0
    );
    nextDonors = donorReview.donors;
    if (donorReview.happy.length > 0) {
      newLogs.push(`${state.clock.year} Donors: pleased ${donorReview.happy.join(', ')}.`);
    }
    if (donorReview.unhappy.length > 0) {
      newLogs.push(`${state.clock.year} Donors: let down ${donorReview.unhappy.join(', ')}.`);
    }

    openPortal(nextSchool);
    const leaving = nextSchool.roster?.portal?.leaving ?? [];
    if (leaving.length > 0) {
      nextInbox = [
        reviewMessage('portal-open', {
          from: 'Jordan Ellis',
          role: 'Director of Player Personnel',
          subject: `${leaving.length === 1 ? 'A Key Player Is' : `${leaving.length} Key Players Are`} in the Transfer Portal`,
          body: `${leaving.map(({ name, position }) => `${name} (${position.toLowerCase()})`).join(', ')} will leave unless we pay to keep ${leaving.length === 1 ? 'this player' : 'them'}. You have two weeks. Go to the Recruiting page to make offers or sign transfers from other schools.`,
          category: 'nil',
        }),
        ...nextInbox,
      ];
    }

    // The hiring market opens, and this year's coach grows, ages, retires or gets courted
    nextCandidates = generateCandidates(nextSchool);
    const coach = nextSchool.headCoach;
    const oldOverall = coach.overall;
    developCoach(coach, wins, oldTarget);
    if (coach.overall !== oldOverall) {
      recap.body += ` ${coach.name} went from OVR ${oldOverall} to ${coach.overall}.`;
    }
    if (retires(coach)) {
      appointInterim(nextSchool);
      nextInbox = [
        coachMessage('coach-retired', nextClock, {
          from: coach.name,
          role: 'Former Head Coach',
          subject: `${coach.name} Is Retiring`,
          body: `At ${coach.age}, ${coach.name} is stepping away. ${nextSchool.headCoach.name} is the interim until you hire a new head coach.`,
        }),
        ...nextInbox,
      ];
      newLogs.push(`${state.clock.year}: ${coach.name} retired.`);
    } else if (coach.contractYearsRemaining <= 1 && !coach.isInterim) {
      nextInbox = [
        coachMessage('contract-ending', nextClock, {
          from: 'Rick Mercer',
          role: 'Head Coach Agent',
          subject: `${coach.name}'s Contract Is Up`,
          body: `Extend ${coach.name} on the Coaching Staff page before the new season opens in 2 weeks, or your coach walks and an interim takes over. Letting the deal end costs no buyout.`,
        }),
        ...nextInbox,
      ];
    } else if (drawsOffer(nextSchool, wins, oldTarget)) {
      nextInbox = [createOfferMessage(nextSchool, nextClock), ...nextInbox];
    }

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
        offerSchoolIds: findSmallerPrograms(nextSchool.id),
      };
      newLogs.push(`${state.clock.year}: Fired as Athletic Director of ${nextSchool.name}.`);
    } else {
      nextBoardStatus = review;
      const offer = review === 'secure' && createJobOffer(nextSchool, nextHistory, nextClock);
      if (offer) nextInbox = [offer, ...nextInbox];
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
    recap.body = [recap.body, ...highlights].join('\n');
  }

  // Rolling over to a brand new year in Offseason
  if (state.clock.phase === 'coaching-carousel' && nextClock.phase === 'offseason') {
    nextSchool.record = { wins: 0, losses: 0, confWins: 0, confLosses: 0 };
    nextSchool.headCoach.age += 1;
    const coach = nextSchool.headCoach;
    if (!coach.isInterim) {
      if (coach.contractYearsRemaining <= 1) {
        appointInterim(nextSchool);
        newLogs.push(`${nextClock.year}: ${coach.name} left when the contract ended.`);
        nextInbox = [
          coachMessage('coach-left', nextClock, {
            from: nextSchool.headCoach.name,
            role: 'Interim Head Coach',
            subject: `${coach.name} Is Gone`,
            body: `${coach.name}'s contract ended and nobody signed a new one. ${nextSchool.headCoach.name} is the interim (OVR ${nextSchool.headCoach.overall}). Hire a replacement with no buyout, or make the interim permanent.`,
          }),
          ...nextInbox,
        ];
      } else {
        coach.contractYearsRemaining -= 1;
        coach.buyout = contractBuyout(coach);
      }
    }
    const roster = nextHistory[0] && turnOverRoster(nextSchool, nextHistory[0]);
    nextStars = turnOverNationalStars(nextStars, nextSchool, roster?.left);
    if (roster) {
      const { signing, graduated, left, joined, emerged } = roster;
      const names = (players: Array<{ name: string }>) => players.map(({ name }) => name).join(', ');
      const withNewSchool = ({ id, name }: { id: string; name: string }) => {
        const home = nextStars.find((star) => star.id === id && star.name === name);
        return home ? `${name} (to ${home.school})` : name;
      };
      const news = [
        `We signed the No. ${signing.rank} class out of ${PROGRAM_COUNT}. It will matter most in two to three years.`,
        graduated.length > 0 && `Graduated: ${names(graduated)}.`,
        left.length > 0 && `Transferred out: ${left.map(withNewSchool).join(', ')}.`,
        joined.length > 0 && `Transferred in: ${names(joined)}.`,
        emerged.length > 0 && `New key players: ${names(emerged)}.`,
      ];
      nextInbox = [
        {
          id: `signing-day-${signing.year}`,
          from: 'Jordan Ellis',
          role: 'Director of Player Personnel',
          subject: `Signing Day: No. ${signing.rank} Class`,
          body: news.filter(Boolean).join(' '),
          week: nextClock.week,
          year: nextClock.year,
          category: 'nil',
          urgent: false,
          read: false,
        },
        ...nextInbox,
      ];
      newLogs.push(`${signing.year} Signing Day: No. ${signing.rank} class of ${PROGRAM_COUNT}.`);
    }
    nextSchedule = generateSchedule(nextSchool, nextClock.year);
    nextLeague = createLeague(nextSchedule);
    nextPostseason = undefined;
    newLogs.push(`${nextClock.year} Season Open: New 12-game schedule released.`);
  }

  // Spawn an AD decision event on phase transitions or occasionally during regular season
  const phaseChanged = nextClock.phase !== state.clock.phase;
  // The end of the season can already be busy with players or the coach leaving
  const hasOtherBusiness = nextInbox.some(
    (msg) =>
      BUSY_MESSAGES.some((id) => msg.id === `${id}-${nextClock.year}`) &&
      nextClock.phase === 'coaching-carousel'
  );
  const shouldSpawnEvent =
    (phaseChanged && !hasOtherBusiness) ||
    (nextClock.phase === 'regular-season' && nextClock.week === MIDSEASON_WEEK);

  if (shouldSpawnEvent && !fired) {
    const context: EventContext = {
      school: nextSchool,
      schedule: nextSchedule,
      history: nextHistory,
      clock: nextClock,
    };
    // A waiting consequence takes the place of a new event
    const [due, ...waiting] = nextFollowUps;
    const template = due && findFollowUp(due.eventId);
    nextFollowUps = waiting;
    const evt = template
      ? buildEventMessage(template, context, due.followsUp)
      : createEventMessage(context, nextSeen);
    if (evt) {
      nextInbox = [evt, ...nextInbox];
      if (!template) nextSeen = markSeen(nextSeen, evt);
    }
  }

  const facesRival = nextSchedule.some(
    (game) => game.isRivalry && !game.played && game.week === nextClock.week
  );
  if (nextClock.phase === 'regular-season' && facesRival) {
    const message = rivalryWeekMessage({
      school: nextSchool,
      schedule: refreshScheduleProbabilities(nextSchool, nextSchedule),
      history: nextHistory,
      clock: nextClock,
    });
    if (message) nextInbox = [message, ...nextInbox];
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
    candidates: nextCandidates,
    donors: nextDonors,
    complianceEvents: recordCompliance(
      state,
      nextSchool,
      `Missed deadline: ${lapse.lapsed.find((msg) => msg.category === 'compliance')?.subject ?? 'compliance matter'}`
    ),
    schedule: nextSchedule,
    league: nextLeague,
    nationalStars: nextStars,
    postseason: nextPostseason,
    history: nextHistory,
    inbox: closeMootDecisions(nextInbox, nextSchool.headCoach.name),
    seenEventIds: nextSeen,
    followUps: nextFollowUps,
    legacy: nextLegacy,
    log: [...newLogs, ...state.log].slice(0, 60),
  };
}

/**
 * Fast-forwards the calendar cleanly:
 * - Outside regular season / postseason: advances to the next phase, stopping early
 *   for any newly arrived or expiring decision, or firing.
 * - During regular season: simulates until the next new or expiring decision, rivalry
 *   week, or the transition to postseason.
 */
export function advanceToNextEvent(state: GameState): { state: GameState; steps: number } {
  if (state.fired) return { state, steps: 0 };
  const startPhase = state.clock.phase;
  const maxSteps = startPhase === 'regular-season' ? 12 : startPhase === 'postseason' ? 1 : 4;
  let current = state;
  let steps = 0;

  for (let i = 0; i < maxSteps; i++) {
    const prevIds = new Set(current.inbox.map((m) => m.id));
    const next = advanceWeek(current);
    steps += 1;
    current = next;

    if (next.fired) break;
    if (next.clock.phase !== startPhase) break;
    const hasNewDecision = next.inbox.some((m) => !prevIds.has(m.id) && isPendingDecision(m));
    const hasExpiring = next.inbox.some((m) => isPendingDecision(m) && m.weeksLeft === 1);
    if (hasNewDecision || hasExpiring) break;
    if (
      next.clock.phase === 'regular-season' &&
      next.schedule.some((g) => g.isRivalry && !g.played && g.week === next.clock.week)
    ) {
      break;
    }
  }

  return { state: current, steps };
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
          winProbability: gameWinChance(school, game),
        }
  );
}

export function canExtendCoach(state: GameState): boolean {
  const coach = state.school.headCoach;
  const yearsAdded = extensionTerms(coach).years;
  return (
    coach.lastExtensionYear !== state.clock.year &&
    coach.contractYearsRemaining + yearsAdded <= MAX_CONTRACT_YEARS
  );
}

export function extendHeadCoach(state: GameState): GameState {
  if (!canExtendCoach(state)) return state;
  const { years: yearsAdded, raise: raiseAmount } = extensionTerms(state.school.headCoach);
  const nextSchool = structuredClone(state.school);
  const coach = nextSchool.headCoach;
  coach.contractYearsRemaining += yearsAdded;
  coach.annualSalary += raiseAmount;
  coach.lastExtensionYear = state.clock.year;
  coach.isInterim = false;
  coach.buyout = contractBuyout(coach);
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

/** Replacing an interim is free, even for a school in debt. */
export function canAffordBuyout(school: School): boolean {
  const { buyout } = school.headCoach;
  return buyout === 0 || school.financials.cashOnHand >= buyout;
}

export function hireHeadCoach(state: GameState, candidate: CoachCandidate): GameState {
  const buyoutCost = state.school.headCoach.buyout;
  if (!canAffordBuyout(state.school)) return state;

  const oldCoach = state.school.headCoach;
  const nextSchool = structuredClone(state.school);
  nextSchool.financials.cashOnHand -= buyoutCost;
  installCoach(nextSchool, {
    name: candidate.name,
    age: candidate.age,
    archetype: candidate.archetype,
    overall: candidate.overall,
    annualSalary: candidate.annualSalary,
    contractYearsRemaining: candidate.yearsRequested,
    hotSeat: 10,
    lastExtensionYear: state.clock.year,
  });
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

  const entry = `${state.clock.year} ${formatPhase(state.clock.phase)}, Wk ${state.clock.week}: ${buyoutCost > 0 ? `Bought out ${oldCoach.name} (${formatCurrency(buyoutCost)})` : `Replaced ${oldCoach.name}`} and hired ${candidate.name} (${candidate.archetype}, OVR ${candidate.overall}).`;
  const donors = grantWish(state.donors, nextSchool, (wish) => wish.kind === 'coach');
  return {
    ...state,
    donors,
    school: nextSchool,
    inbox: closeMootDecisions(state.inbox, candidate.name),
    candidates: state.candidates.filter((c) => c.id !== candidate.id),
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
  const donors = creditNilWish(state.donors, nextSchool, amount);
  return {
    ...state,
    donors,
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}

/**
 * Annual allocations are billed after the postseason, so they lock from kickoff
 * until then. Otherwise a mid-season cut would dodge the bill.
 */
export function canAdjustBudget(
  state: GameState,
  deltaExpenses: number,
  target: 'nil' | 'compliance'
): boolean {
  if (isBudgetLocked(state)) return false;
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
    complianceEvents: recordCompliance(
      state,
      nextSchool,
      `${deltaExpenses > 0 ? 'Added' : 'Cut'} compliance staff`
    ),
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
  const donors = grantWish(
    state.donors,
    nextSchool,
    (wish) => wish.kind === 'facility' && wish.facilityKey === project.key
  );
  return {
    ...state,
    donors,
    complianceEvents: recordCompliance(state, nextSchool, `Built ${project.label}`),
    school: nextSchool,
    schedule: refreshScheduleProbabilities(nextSchool, state.schedule),
    log: [entry, ...state.log].slice(0, 60),
  };
}
