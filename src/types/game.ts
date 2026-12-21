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
  | 'compliance';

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
}

export interface Financials {
  cashOnHand: number;
  annualBudget: number;
  revenueProjected: number;
  expensesProjected: number;
  nilCollectivePool: number;
  revenueShareCap: number;
  debtService: number;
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

export interface School {
  id: string;
  name: string;
  mascot: string;
  location: string;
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
}

export interface InboxMessage {
  id: string;
  from: string;
  role: string;
  subject: string;
  body: string;
  week: number;
  year: number;
  category: 'booster' | 'coach' | 'nil' | 'compliance' | 'media' | 'conference' | 'finance';
  urgent: boolean;
  read: boolean;
}

export interface GameClock {
  year: number;
  week: number;
  phase: SeasonPhase;
}

export interface GameState {
  version: number;
  adName: string;
  clock: GameClock;
  school: School;
  inbox: InboxMessage[];
  log: string[];
  activeTab: OfficeTab;
}
