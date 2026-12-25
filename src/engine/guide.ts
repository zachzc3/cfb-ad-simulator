import type { GameState, OfficeTab, SeasonPhase } from '../types/game';
import { PHASES, isPendingDecision } from './state';

const reached = ({ clock }: GameState, phase: SeasonPhase) =>
  PHASES.indexOf(clock.phase) >= PHASES.indexOf(phase);

interface GuideStep {
  id: string;
  title: string;
  text: string;
  /** The page the step is about. Without one, the step is about moving the calendar. */
  page?: { tab: OfficeTab; label: string };
  /** The step ends once this is true. Steps without it end when the player has read them. */
  done?: (state: GameState) => boolean;
  /** The step no longer helps from this phase on. */
  endsAt?: SeasonPhase;
}

/** A first season, one thing at a time. */
export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'inbox',
    title: 'Answer your first decision',
    text: 'Decisions arrive in your inbox. Each choice shows what it will change. Most have a deadline, and ignoring one usually costs you.',
    page: { tab: 'inbox', label: 'Open inbox' },
    done: ({ inbox }) => inbox.some((msg) => msg.choices && !isPendingDecision(msg)),
    endsAt: 'regular-season',
  },
  {
    id: 'budget',
    title: 'Know what you can spend',
    text: 'Cash on hand pays for big projects. The yearly budget shows whether you will gain or lose money this season. The Board dislikes a losing year and hates debt.',
    page: { tab: 'finances', label: 'Open budget' },
    endsAt: 'regular-season',
  },
  {
    id: 'coach',
    title: 'Meet your coach',
    text: 'Your coach matters more to your team rating than anything else. Watch the years left on the contract, because a coach whose deal runs out will leave.',
    page: { tab: 'coaching', label: 'Open coaching staff' },
    endsAt: 'regular-season',
  },
  {
    id: 'goal',
    title: 'Pick a career goal',
    text: 'A goal gives you something to chase beyond keeping your job, and pays off when you reach it.',
    page: { tab: 'legacy', label: 'Open legacy' },
    done: ({ legacy }) => Boolean(legacy.goal) || legacy.completed.length > 0,
    endsAt: 'regular-season',
  },
  {
    id: 'advance',
    title: 'Move the calendar',
    text: 'Press the green Advance Week button. New decisions arrive as you go, and the button warns you when one is about to expire. Keep going until preseason camp.',
    done: (state) => reached(state, 'preseason'),
  },
  {
    id: 'nil',
    title: 'Set your NIL money before kickoff',
    text: 'The NIL pool pays players and raises your team rating. You can move cash into it at any time, but yearly budgets lock once the season starts.',
    page: { tab: 'nil', label: 'Open NIL' },
    endsAt: 'regular-season',
  },
  {
    id: 'games',
    title: 'Play your first games',
    text: 'Each press of the green button now plays one game. The Schedule page shows your chance to win each one. Play through Week 4.',
    done: (state) =>
      reached(state, 'postseason') ||
      (state.clock.phase === 'regular-season' && state.clock.week > 4),
  },
  {
    id: 'boosters',
    title: 'Raise money once a year',
    text: 'You can hold one fundraising drive a year, for cash or NIL. Your three major donors each want something too, and happy donors give more.',
    page: { tab: 'boosters', label: 'Open boosters' },
    endsAt: 'coaching-carousel',
  },
  {
    id: 'finish',
    title: 'Finish the season',
    text: 'Your win target is on the dashboard. When the games are over, the Board reviews your wins, money and confidence. Several bad reviews in a row get you fired.',
    done: ({ history }) => history.length > 0,
  },
  {
    id: 'review',
    title: 'That’s a full season',
    text: 'Your season review is in the inbox. This is also the time to hire or extend a coach, and to keep players from transferring on the Recruiting page. From here on, the program is yours.',
    page: { tab: 'inbox', label: 'Open inbox' },
  },
];

export function startGuide(state: GameState): GameState {
  return { ...state, guide: { read: [] } };
}

export function hideGuide(state: GameState): GameState {
  return { ...state, guide: undefined };
}

export interface GuideStatus {
  step: GuideStep;
  number: number;
  total: number;
}

/** The step to show now, or nothing when there is no guide or it is finished. */
export function currentStep(state: GameState): GuideStatus | undefined {
  if (!state.guide || state.fired) return undefined;
  const { read } = state.guide;
  const last = GUIDE_STEPS.length - 1;
  const index = GUIDE_STEPS.findIndex((step, i) => {
    if (read.includes(step.id) || step.done?.(state)) return false;
    // Once a season is over, only the wrap-up is left
    if (state.history.length > 0) return i === last;
    return !(step.endsAt && reached(state, step.endsAt));
  });
  if (index === -1) return undefined;
  return { step: GUIDE_STEPS[index], number: index + 1, total: GUIDE_STEPS.length };
}

/** Marks a step as read. Reading the last one ends the guide. */
export function readStep(state: GameState, stepId: string): GameState {
  if (!state.guide) return state;
  if (stepId === GUIDE_STEPS[GUIDE_STEPS.length - 1].id) return hideGuide(state);
  return { ...state, guide: { read: [...state.guide.read, stepId] } };
}
