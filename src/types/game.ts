import type { CoachCandidate, FacilityKey } from '../data/operations';

export type OfficeTab =
  | 'dashboard'
  | 'inbox'
  | 'coaching'
  | 'finances'
  | 'nil'
  | 'schedule'
  | 'facilities'
  | 'conference'
  | 'boosters'
  | 'compliance'
  | 'legacy'
  | 'recruiting';

export type SeasonPhase =
  | 'offseason'
  | 'spring'
  | 'preseason'
  | 'regular-season'
  | 'postseason'
  | 'coaching-carousel';

export interface ConferenceInfo {
  id: string;
  name: string;
  shortName: string;
  tier: 'power' | 'mid-major' | 'independent';
  annualMediaPayout: number; // in USD
}

export interface HeadCoach {
  name: string;
  age: number;
  archetype: 'CEO' | 'Tactician' | 'Recruiter' | 'Motivator' | 'Rising Star';
  overall: number; // 1-100
  annualSalary: number;
  contractYearsRemaining: number;
  buyout: number;
  hotSeat: number; // 0-100 (100 = about to be fired)
  isInterim?: boolean; // filling in until a permanent hire; no buyout
  lastExtensionYear?: number; // season of the latest deal; one new deal per year
}

export interface Financials {
  cashOnHand: number;
  annualBudget: number;
  revenueProjected: number;
  expensesProjected: number;
  nilCollectivePool: number;
  revenueShareCap: number;
  debtService: number;
  complianceStaffing?: number; // annual spend; see DEFAULT_COMPLIANCE_STAFFING
}

export interface Facilities {
  stadiumName: string;
  stadiumCapacity: number;
  stadiumGrade: number; // 1-100
  trainingFacilityGrade: number; // 1-100
  academicCenterGrade: number; // 1-100
  lockerRoomGrade: number; // 1-100
}

export interface Stakeholders {
  boardConfidence: number; // 0-100
  boosterSupport: number; // 0-100
  fanMorale: number; // 0-100
  mediaReputation: number; // 0-100
  complianceStanding: number; // 0-100
}

export type SchoolArchetypeTag =
  | 'Blueblood'
  | 'Fallen Giant'
  | 'Rising Mid-Major'
  | 'Scrappy Underdog'
  | 'Conference Favorite'
  | 'Sleeping Giant'
  | 'Power-League Outsider'
  | 'Reigning Power'
  | 'Academic Holdout'
  | 'Small-Pond Power'
  | 'Ground Zero';

export interface School {
  id: string;
  name: string;
  mascot: string;
  location: string;
  archetype: SchoolArchetypeTag;
  tagline: string;
  expectationWins: number;
  primaryColor: string;
  secondaryColor: string;
  prestige: number; // 1-100
  conference: ConferenceInfo;
  headCoach: HeadCoach;
  financials: Financials;
  facilities: Facilities;
  stakeholders: Stakeholders;
  record: {
    wins: number;
    losses: number;
    confWins: number;
    confLosses: number;
  };
  /** Added when an AD takes the job. The school lists don't have one. */
  roster?: Roster;
}

export interface SigningClass {
  year: number;
  quality: number; // team-rating points above or below the school's usual class
  rank: number;
}

export interface StarPlayer {
  id: string;
  name: string;
  position: string;
  year: number; // 1 freshman to 4 senior
  impact: number; // 1-4
  /** This season so far. Missing before the first game. */
  stats?: PlayerStats;
}

export type PlayerStats = Partial<
  Record<
    | 'games'
    | 'passYards'
    | 'passTouchdowns'
    | 'rushYards'
    | 'rushTouchdowns'
    | 'catches'
    | 'receivingYards'
    | 'receivingTouchdowns'
    | 'sacksAllowed'
    | 'sacks'
    | 'tacklesForLoss'
    | 'tackles'
    | 'passesBroken'
    | 'interceptions',
    number
  >
>;

export interface Award {
  kind: 'player-of-year' | 'all-american' | 'all-conference' | 'mvp';
  name: string;
  position: string;
  line: string; // season stats in words
}

/** The best player at another school. */
export interface NationalStar extends StarPlayer {
  school: string;
  conference: string;
}

/** The National Player of the Year, from any school. */
export interface PlayerOfYear {
  name: string;
  position: string;
  school: string;
  line: string; // season stats in words
}

export interface PortalPlayer extends StarPlayer {
  price: number;
}

export interface Roster {
  classes: SigningClass[]; // newest first, one for each year on campus
  stars: StarPlayer[];
  /** This year's paid recruiting push. */
  plan?: 'extra' | 'all-in';
  /** Open from the end of the season until the new year. */
  portal?: {
    leaving: PortalPlayer[];
    available: PortalPlayer[];
    signed: StarPlayer[];
  };
}

export interface DecisionEffect {
  cashOnHand?: number;
  nilCollectivePool?: number;
  prestige?: number;
  boardConfidence?: number;
  boosterSupport?: number;
  fanMorale?: number;
  mediaReputation?: number;
  complianceStanding?: number;
  coachHotSeat?: number;
  coachOverall?: number;
  stadiumGrade?: number;
  trainingFacilityGrade?: number;
  annualSalary?: number;
}

export interface DecisionChoice {
  id: string;
  label: string;
  description: string;
  outcomeText: string;
  effects: DecisionEffect;
  coachLeaves?: boolean;
  /** Makes the choice a gamble: `effects` apply on a win, these on a loss. */
  gamble?: { winChance: number; loseEffects: DecisionEffect; loseText: string };
  minCash?: number;
  /** An event this choice may lead to later, and the percent chance that it does. */
  followUp?: { eventId: string; chance: number };
  takeJob?: string; // id of the school this choice moves the AD to
  /** Sets the plan for the rivalry game. A bet pays off or costs once it's played. */
  rivalryPlan?:
    | { kind: 'push' }
    | { kind: 'bet'; ifWon: DecisionEffect; ifLost: DecisionEffect };
}

export interface InboxMessage {
  id: string;
  eventTemplateId?: string;
  from: string;
  role: string;
  subject: string;
  body: string;
  week: number;
  year: number;
  category: 'booster' | 'coach' | 'nil' | 'compliance' | 'media' | 'conference' | 'finance';
  urgent: boolean;
  read: boolean;
  choices?: DecisionChoice[];
  resolvedChoiceId?: string;
  resolvedOutcome?: string;
  weeksLeft?: number; // calendar advances left before the decision lapses
  expired?: boolean;
  followsUp?: string; // subject of the earlier decision that led here
  coachName?: string; // the decision is moot once this coach is gone
  ifIgnored?: { effects: DecisionEffect; coachLeaves?: boolean; outcomeText: string };
}

export interface GameRecap {
  headline: string;
  story: string;
  players: Array<{ name: string; position: string; line: string }>;
  /** The other team's best player. Missing when we don't follow that team. */
  opponentStar?: { name: string; position: string; school: string; line: string };
}

export interface ScheduledGame {
  week: number; // 1-12 during regular season
  opponentName: string;
  opponentMascot: string;
  opponentRating: number; // 1-100
  isConference: boolean;
  isHome: boolean;
  isRivalry: boolean;
  played: boolean;
  teamScore?: number;
  opponentScore?: number;
  result?: 'W' | 'L';
  winProbability?: number; // 0-100 snapshot
  recap?: GameRecap;
  /** How the AD chose to handle rivalry week. */
  rivalryPlan?: 'push' | 'bet';
}

export interface SeasonSummary {
  year: number;
  schoolName?: string;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  expectationWins: number;
  bowlEligible: boolean;
  coachName: string;
  netCashChange: number;
  postseasonResult?: string;
  /** The AD took a bigger job after this season. */
  movedUp?: boolean;
  awards?: Award[]; // missing in seasons from before awards
  playerOfYear?: PlayerOfYear; // missing in seasons from before the national race
  beatRival?: boolean; // missing in seasons from before it was recorded
  rivalScore?: [us: number, them: number];
}

export interface GameClock {
  year: number;
  week: number;
  phase: SeasonPhase;
}

/** A conference rival's season. The player's own row comes from the schedule. */
export interface LeagueTeam {
  name: string;
  mascot: string;
  rating: number;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  beat: string[]; // conference teams beaten, for tiebreakers
}

export interface PostseasonTeam {
  name: string;
  conference: string;
  rating: number;
  wins: number;
  losses: number;
  isPlayer: boolean;
  seed?: number;
}

export interface PostseasonGame {
  label: string;
  teams: [PostseasonTeam, PostseasonTeam];
  scores?: [number, number];
  winner?: string;
  recap?: GameRecap; // only for the player's games
}

export interface Postseason {
  titleGame: PostseasonGame;
  contenders: PostseasonTeam[]; // every team in the country, for the rankings
  otherChampions: string[];
  bowl?: PostseasonGame;
  bracket: PostseasonGame[][]; // one list of games per playoff round
  champion?: string;
  payout: number; // counts as revenue in the year-end bill
  result: string;
}

export interface DonorWish {
  kind: 'rival' | 'wins' | 'bowl' | 'nil' | 'facility' | 'coach';
  text: string;
  facilityKey?: FacilityKey;
  amount?: number;
  progress?: number;
  done?: boolean;
}

export interface Donor {
  name: string;
  title: string;
  mood: number; // 0-100
  wish: DonorWish;
}

/** Limits on fundraising (yearly) and press conferences (once per phase). */
export interface Outreach {
  driveYear?: number;
  pressKey?: string;
  pressResult?: { line: string; backfired: boolean };
}

export interface ComplianceEvent {
  year: number;
  label: string;
  change: number;
}

/** The chosen career goal and the ones already reached. The rest comes from the history. */
export interface LegacyRecord {
  goal?: { id: string; seasonsBefore: number };
  completed: Array<{ id: string; year: number }>;
}

export type BoardStatus = 'secure' | 'warning' | 'ultimatum';

export interface Firing {
  year: number;
  schoolName: string;
  wins: number;
  losses: number;
  offerSchoolIds: string[];
}

export interface GameState {
  version: number;
  adName: string;
  clock: GameClock;
  school: School;
  candidates: CoachCandidate[];
  schedule: ScheduledGame[];
  league: LeagueTeam[];
  nationalStars: NationalStar[];
  postseason?: Postseason;
  history: SeasonSummary[];
  inbox: InboxMessage[];
  seenEventIds: string[]; // oldest first
  /** Consequences waiting for the next chance to arrive. */
  followUps: Array<{ eventId: string; followsUp: string }>;
  log: string[];
  activeTab: OfficeTab;
  /** Only in saves from before save slots. */
  showNewCareer?: boolean;
  careerStarted: boolean;
  donors: Donor[];
  outreach: Outreach;
  complianceEvents: ComplianceEvent[];
  legacy: LegacyRecord;
  /** Steps of the first-season guide already read. Missing when the guide is off. */
  guide?: { read: string[] };
  boardStatus: BoardStatus;
  fired?: Firing;
}
