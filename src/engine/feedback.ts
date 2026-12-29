import type { GameState, OfficeTab } from '../types/game';
import { computeTeamRating, formatCurrency, formatPhase, isPendingDecision } from './state';

export interface FeedbackDelta {
  label: string;
  value: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface FeedbackNotice {
  id: number;
  title: string;
  detail?: string;
  deltas: FeedbackDelta[];
  actionTab?: OfficeTab;
  actionLabel?: string;
  tone: 'default' | 'win' | 'loss' | 'alert';
}

let nextNoticeId = 1;

function signedInt(value: number, suffix = ''): string {
  return `${value > 0 ? '+' : ''}${value}${suffix}`;
}

export function computeStateDeltas(prev: GameState, next: GameState): FeedbackDelta[] {
  const deltas: FeedbackDelta[] = [];
  const prevOvr = computeTeamRating(prev.school);
  const nextOvr = computeTeamRating(next.school);
  if (nextOvr !== prevOvr) {
    deltas.push({
      label: 'Team OVR',
      value: `${prevOvr}→${nextOvr}`,
      tone: nextOvr > prevOvr ? 'positive' : 'negative',
    });
  }

  const cashDiff = next.school.financials.cashOnHand - prev.school.financials.cashOnHand;
  if (Math.abs(cashDiff) >= 50_000) {
    deltas.push({
      label: 'Cash',
      value: `${cashDiff > 0 ? '+' : ''}${formatCurrency(cashDiff)}`,
      tone: cashDiff > 0 ? 'positive' : 'negative',
    });
  }

  const nilDiff = next.school.financials.nilCollectivePool - prev.school.financials.nilCollectivePool;
  if (Math.abs(nilDiff) >= 50_000) {
    deltas.push({
      label: 'NIL',
      value: `${nilDiff > 0 ? '+' : ''}${formatCurrency(nilDiff)}`,
      tone: nilDiff > 0 ? 'positive' : 'negative',
    });
  }

  const metricDiffs: Array<{ label: string; diff: number; invert?: boolean }> = [
    {
      label: 'Board',
      diff: next.school.stakeholders.boardConfidence - prev.school.stakeholders.boardConfidence,
    },
    {
      label: 'Boosters',
      diff: next.school.stakeholders.boosterSupport - prev.school.stakeholders.boosterSupport,
    },
    {
      label: 'Fans',
      diff: next.school.stakeholders.fanMorale - prev.school.stakeholders.fanMorale,
    },
    {
      label: 'Compliance',
      diff:
        next.school.stakeholders.complianceStanding - prev.school.stakeholders.complianceStanding,
    },
    {
      label: 'Hot Seat',
      diff: next.school.headCoach.hotSeat - prev.school.headCoach.hotSeat,
      invert: true,
    },
  ];

  for (const { label, diff, invert } of metricDiffs) {
    if (diff === 0) continue;
    const isGood = invert ? diff < 0 : diff > 0;
    deltas.push({
      label,
      value: signedInt(diff, '%'),
      tone: isGood ? 'positive' : 'negative',
    });
  }

  return deltas.slice(0, 6);
}

/** Builds a concise feedback notice after advancing 1 or more weeks. */
export function summarizeAdvance(
  prev: GameState,
  next: GameState,
  steps = 1
): FeedbackNotice {
  const prevPlayed = new Set(prev.schedule.filter((g) => g.played).map((g) => g.week));
  const newGames =
    next.clock.year === prev.clock.year
      ? next.schedule.filter((g) => g.played && !prevPlayed.has(g.week))
      : [];

  const prevIds = new Set(prev.inbox.map((m) => m.id));
  const newDecisions = next.inbox.filter((m) => !prevIds.has(m.id) && isPendingDecision(m));
  const expiring = next.inbox.filter((m) => isPendingDecision(m) && m.weeksLeft === 1);

  let title = `${next.clock.year} ${formatPhase(next.clock.phase)}, Week ${next.clock.week}`;
  let detail: string | undefined;
  let tone: FeedbackNotice['tone'] = 'default';

  if (newGames.length === 1) {
    const g = newGames[0];
    const venue = g.isHome ? 'vs' : '@';
    title = `${g.result === 'W' ? 'Win' : 'Loss'} ${g.teamScore}-${g.opponentScore} ${venue} ${g.opponentName}`;
    detail = g.recap?.headline;
    tone = g.result === 'W' ? 'win' : 'loss';
  } else if (newGames.length > 1) {
    const wins = newGames.filter((g) => g.result === 'W').length;
    const losses = newGames.length - wins;
    title = `Simulated ${newGames.length} weeks (${wins}-${losses})`;
    const last = newGames[newGames.length - 1];
    detail = `Latest: ${last.result} ${last.teamScore}-${last.opponentScore} ${last.isHome ? 'vs' : '@'} ${last.opponentName}.`;
    tone = wins >= losses ? 'win' : 'loss';
  } else if (prev.clock.phase === 'postseason' && next.postseason?.result && next.postseason.result !== prev.postseason?.result) {
    title = next.postseason.result;
    detail = next.log[0];
    tone = next.postseason.result.toLowerCase().includes('lost') ? 'loss' : 'win';
  } else if (steps > 1) {
    title = `Advanced ${steps} weeks to ${formatPhase(next.clock.phase)}, Wk ${next.clock.week}`;
  }

  let actionTab: OfficeTab | undefined;
  let actionLabel: string | undefined;

  if (newDecisions.length > 0) {
    const first = newDecisions[0];
    const msgNote =
      newDecisions.length === 1
        ? `New decision: "${first.subject}"`
        : `${newDecisions.length} new decisions waiting in your inbox.`;
    detail = detail ? `${detail} · ${msgNote}` : msgNote;
    if (tone === 'default') tone = 'alert';
    actionTab = 'inbox';
    actionLabel = 'Open Inbox';
  } else if (expiring.length > 0) {
    const dueNote = `${expiring.length} decision${expiring.length === 1 ? '' : 's'} due this week.`;
    detail = detail ? `${detail} · ${dueNote}` : dueNote;
    if (tone === 'default') tone = 'alert';
    actionTab = 'inbox';
    actionLabel = 'Answer Now';
  } else if (newGames.length > 0 && next.activeTab !== 'schedule' && next.activeTab !== 'dashboard') {
    actionTab = 'schedule';
    actionLabel = 'View Schedule';
  }

  return {
    id: nextNoticeId++,
    title,
    detail,
    deltas: computeStateDeltas(prev, next),
    actionTab,
    actionLabel,
    tone,
  };
}

/** Builds a concise feedback notice after a direct AD action (hire, upgrade, transfer, etc.). */
export function summarizeAction(
  prev: GameState,
  next: GameState,
  title: string,
  detail?: string
): FeedbackNotice {
  return {
    id: nextNoticeId++,
    title,
    detail,
    deltas: computeStateDeltas(prev, next),
    tone: 'default',
  };
}
