import type { HeadCoach } from '../types/game';

export interface CoachCandidate
  extends Pick<HeadCoach, 'name' | 'age' | 'archetype' | 'overall' | 'annualSalary'> {
  id: string;
  bio: string;
  yearsRequested: number;
}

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
