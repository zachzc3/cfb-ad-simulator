import type { HeadCoach } from '../types/game';

export interface CoachCandidate extends Omit<HeadCoach, 'contractYearsRemaining' | 'buyout' | 'hotSeat'> {
  id: string;
  bio: string;
  yearsRequested: number;
}

export const COACH_CANDIDATE_POOL: CoachCandidate[] = [
  {
    id: 'caleb-mercer',
    name: 'Caleb Mercer',
    age: 36,
    archetype: 'Rising Star',
    overall: 73,
    annualSalary: 2_600_000,
    yearsRequested: 4,
    bio: 'Young offensive mind from a top-10 program. High upside, affordable deal.',
  },
  {
    id: 'derek-vance',
    name: 'Derek Vance',
    age: 48,
    archetype: 'Recruiter',
    overall: 80,
    annualSalary: 5_200_000,
    yearsRequested: 4,
    bio: 'Relentless closer with deep regional ties and a proven portal pitch.',
  },
  {
    id: 'andre-cole',
    name: 'Andre Cole',
    age: 53,
    archetype: 'Tactician',
    overall: 84,
    annualSalary: 7_100_000,
    yearsRequested: 5,
    bio: 'Veteran game-planner known for squeezing extra wins out of tight rosters.',
  },
  {
    id: 'wyatt-brooks',
    name: 'Wyatt Brooks',
    age: 45,
    archetype: 'Motivator',
    overall: 77,
    annualSalary: 3_900_000,
    yearsRequested: 4,
    bio: 'Players-first leader who thrives turning around bruised locker rooms.',
  },
  {
    id: 'nolan-pierce',
    name: 'Nolan Pierce',
    age: 56,
    archetype: 'CEO',
    overall: 89,
    annualSalary: 10_200_000,
    yearsRequested: 5,
    bio: 'Big-name program builder who commands national media and major donors.',
  },
  {
    id: 'tyler-soto',
    name: 'Tyler Soto',
    age: 41,
    archetype: 'Tactician',
    overall: 75,
    annualSalary: 3_100_000,
    yearsRequested: 3,
    bio: 'Analytical defensive coordinator ready for his first head-coaching chair.',
  },
];

export type FacilityKey =
  | 'stadiumGrade'
  | 'trainingFacilityGrade'
  | 'academicCenterGrade'
  | 'lockerRoomGrade';

export interface FacilityProject {
  id: string;
  key: FacilityKey;
  label: string;
  description: string;
  cost: number;
  boost: number;
  prestigeBoost?: number;
  capacityBoost?: number;
  revenueBoost?: number;
}

export const FACILITY_PROJECTS: FacilityProject[] = [
  {
    id: 'stadium-suites',
    key: 'stadiumGrade',
    label: 'Premium Club Suites & Renovations',
    description: 'Adds luxury boxes and modern concourses to boost revenue and game-day buzz.',
    cost: 6_500_000,
    boost: 8,
    prestigeBoost: 2,
    capacityBoost: 2_500,
    revenueBoost: 1_800_000,
  },
  {
    id: 'training-complex',
    key: 'trainingFacilityGrade',
    label: 'Sports Science & Indoor Complex',
    description: 'Improves player development, recovery, and recruiting visits.',
    cost: 5_000_000,
    boost: 9,
    prestigeBoost: 1,
  },
  {
    id: 'locker-refresh',
    key: 'lockerRoomGrade',
    label: 'Players Lounge & Locker Rooms',
    description: 'High-visibility upgrade recruits and portal players notice immediately.',
    cost: 3_200_000,
    boost: 10,
  },
  {
    id: 'academic-wing',
    key: 'academicCenterGrade',
    label: 'Student-Athlete Academic Wing',
    description: 'Strengthens Board confidence, retention, and compliance stability.',
    cost: 2_800_000,
    boost: 9,
  },
];
