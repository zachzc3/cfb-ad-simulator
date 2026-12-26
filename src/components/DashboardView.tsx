import { ArrowRight, DollarSign, Shield, Trophy, Users } from 'lucide-react';
import { computeTeamRating, formatCurrency, isPendingDecision } from '../engine/state';
import { projectBudget } from '../engine/economy';
import { goalStatus } from '../engine/legacy';
import { nextPostseasonGame } from '../engine/postseason';
import { latestGame } from '../engine/recap';
import { postseasonWinChance } from '../engine/ratings';
import { rivalrySeries } from '../engine/rivalry';
import { GameRecapText } from './GameRecapText';
import type { GameState, OfficeTab } from '../types/game';

interface DashboardViewProps {
  state: GameState;
  onNavigate: (tab: OfficeTab) => void;
}

export function DashboardView({ state, onNavigate }: DashboardViewProps) {
  const { school, inbox, log, schedule, clock } = state;
  const netProjection = projectBudget(state).net;
  const pendingDecisions = inbox.filter(isPendingDecision).length;
  const priorityInbox = [...inbox]
    .sort((a, b) => Number(isPendingDecision(b)) - Number(isPendingDecision(a)))
    .slice(0, 3);
  const nextGame = schedule.find((g) => !g.played);
  const lastGame = latestGame(state);
  const teamRating = computeTeamRating(school);
  const postseasonGame = nextPostseasonGame(state);
  const postseasonOpponent = postseasonGame?.teams.find((team) => !team.isPlayer);

  const leaving = school.roster?.portal?.leaving.length ?? 0;
  const goal = goalStatus(state);
  const isRivalryWeek = clock.phase === 'regular-season' && nextGame?.isRivalry;
  const rivalry = isRivalryWeek ? rivalrySeries(state) : undefined;

  const meters = [
    { label: 'Board Confidence', value: school.stakeholders.boardConfidence },
    { label: 'Booster Support', value: school.stakeholders.boosterSupport },
    { label: 'Fan Morale', value: school.stakeholders.fanMorale },
    { label: 'Compliance Standing', value: school.stakeholders.complianceStanding },
    { label: 'Coach Hot Seat', value: school.headCoach.hotSeat, invert: true },
  ];

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Executive Dashboard</h1>
          <p className="page-subtitle">
            {school.archetype} &middot; Team Rating <strong>{teamRating}</strong> &middot; Board Target:{' '}
            <strong>{school.expectationWins} wins</strong>
          </p>
        </div>

        {pendingDecisions > 0 && (
          <button type="button" className="btn-primary" onClick={() => onNavigate('inbox')}>
            {pendingDecisions} Decision{pendingDecisions === 1 ? '' : 's'} Pending
            <ArrowRight size={14} />
          </button>
        )}
      </div>

      {state.boardStatus !== 'secure' && (
        <div className={`board-banner ${state.boardStatus}`} role="status">
          <strong>
            {state.boardStatus === 'ultimatum' ? 'Final notice from the Board.' : 'Board warning.'}
          </strong>{' '}
          {state.boardStatus === 'ultimatum'
            ? `Win ${school.expectationWins} games or get Board confidence to 40% by season’s end, or you’re fired.`
            : 'Get Board confidence to 40% by season’s end, or you’ll be on a final notice.'}
        </div>
      )}

      {leaving > 0 && (
        <button type="button" className="goal-strip" onClick={() => onNavigate('recruiting')}>
          <span>
            <strong>Transfer portal:</strong> {leaving} key player{leaving === 1 ? '' : 's'} about to
            leave
          </span>
          <span className="goal-link">
            Make offers <ArrowRight size={14} />
          </span>
        </button>
      )}

      {rivalry && (
        <button type="button" className="goal-strip" onClick={() => onNavigate('schedule')}>
          <span>
            <strong>Rivalry week:</strong> {rivalry.holdsTrophy ? 'defend' : 'win back'} the{' '}
            {rivalry.trophy} against {rivalry.opponent}
          </span>
          <span className="goal-link">
            See the rivalry <ArrowRight size={14} />
          </span>
        </button>
      )}

      <button type="button" className="goal-strip" onClick={() => onNavigate('legacy')}>
        <span>
          <strong>Career goal:</strong>{' '}
          {goal ? `${goal.goal.label} (${goal.progress} of ${goal.goal.target})` : 'none chosen yet'}
        </span>
        <span className="goal-link">
          {goal ? 'See your legacy' : 'Pick one'} <ArrowRight size={14} />
        </span>
      </button>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">
            <span>Cash on Hand</span>
            <DollarSign size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(school.financials.cashOnHand)}</div>
          <div className="kpi-hint">
            Projected net: {netProjection >= 0 ? '+' : ''}
            {formatCurrency(netProjection)} / yr
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>NIL Collective Pool</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(school.financials.nilCollectivePool)}</div>
          <div className="kpi-hint">
            Rev-share cap: {formatCurrency(school.financials.revenueShareCap)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Head Coach</span>
            <Users size={15} />
          </div>
          <div className="kpi-value" style={{ fontSize: 20 }}>
            {school.headCoach.name}
          </div>
          <div className="kpi-hint">
            OVR {school.headCoach.overall} &middot;{' '}
            {school.headCoach.isInterim
              ? 'Interim'
              : school.headCoach.contractYearsRemaining <= 1
                ? 'Final year'
                : `${school.headCoach.contractYearsRemaining} yrs left`}{' '}
            &middot; Buyout {formatCurrency(school.headCoach.buyout)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>{clock.year} Record</span>
            <Shield size={15} />
          </div>
          <div className="kpi-value">
            {school.record.wins}-{school.record.losses}
          </div>
          <div className="kpi-hint">
            Conf: {school.record.confWins}-{school.record.confLosses} ({school.conference.shortName})
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-title">
            <span>Season Matchups</span>
            <button type="button" className="link-btn" onClick={() => onNavigate('schedule')}>
              Full Schedule
            </button>
          </div>
          <div className="matchup-strip">
            <div className="matchup-box">
              <div className="matchup-label">Last Game</div>
              {lastGame ? (
                <>
                  <div className="matchup-main">
                    <span className={`result-pill ${lastGame.won ? 'win' : 'loss'}`}>
                      {lastGame.won ? 'W' : 'L'} {lastGame.score}
                    </span>
                    <span>{lastGame.opponent}</span>
                  </div>
                  <div className="kpi-hint">{lastGame.label}</div>
                </>
              ) : (
                <div className="kpi-hint">No games played yet this season.</div>
              )}
            </div>

            <div className="matchup-box">
              <div className="matchup-label">Next Up</div>
              {postseasonGame && postseasonOpponent ? (
                <>
                  <div className="matchup-main">
                    <strong>vs {postseasonOpponent.name}</strong>
                  </div>
                  <div className="kpi-hint">
                    {postseasonGame.label} &middot; OVR {postseasonOpponent.rating} &middot;{' '}
                    {postseasonWinChance(teamRating, postseasonOpponent.rating)}% win chance
                  </div>
                </>
              ) : nextGame ? (
                <>
                  <div className="matchup-main">
                    <strong>
                      {nextGame.isHome ? 'vs' : '@'} {nextGame.opponentName}
                    </strong>
                  </div>
                  <div className="kpi-hint">
                    Week {nextGame.week} &middot; OVR {nextGame.opponentRating} &middot;{' '}
                    {nextGame.winProbability ?? 50}% win chance
                  </div>
                </>
              ) : (
                <div className="kpi-hint">{state.postseason?.result || 'Regular season complete.'}</div>
              )}
            </div>
          </div>

          {lastGame?.recap && (
            <section className="recap-box" aria-label="Game recap">
              <div className="recap-headline">{lastGame.recap.headline}</div>
              <GameRecapText recap={lastGame.recap} />
            </section>
          )}

          <div className="card-title" style={{ marginTop: 20 }}>
            <span>Priority Inbox</span>
            <button type="button" className="link-btn" onClick={() => onNavigate('inbox')}>
              Open Inbox
            </button>
          </div>
          <div className="inbox-list">
            {priorityInbox.map((msg) => (
              <div
                key={msg.id}
                className={`inbox-item${msg.urgent && !msg.resolvedChoiceId ? ' urgent' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => onNavigate('inbox')}
              >
                <div className="inbox-meta">
                  <span>
                    {msg.from} &middot; {msg.role}
                  </span>
                  <span>
                    {msg.year} Wk {msg.week}
                  </span>
                </div>
                <div className="inbox-subject">{msg.subject}</div>
                <div className="inbox-body">
                  {msg.resolvedOutcome ?? msg.body}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Stakeholder Pulse</div>
          <div className="meter-list">
            {meters.map((m) => {
              const color = m.invert
                ? m.value >= 70
                  ? 'var(--danger)'
                  : m.value >= 45
                    ? 'var(--warning)'
                    : 'var(--accent)'
                : m.value >= 75
                  ? 'var(--accent)'
                  : m.value >= 50
                    ? 'var(--warning)'
                    : 'var(--danger)';
              return (
                <div key={m.label}>
                  <div className="meter-row-head">
                    <span>{m.label}</span>
                    <strong>{m.value}%</strong>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{ width: `${m.value}%`, background: color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card-title" style={{ marginTop: 22, marginBottom: 4 }}>
            Activity Log
          </div>
          <ul className="log-list">
            {log.slice(0, 7).map((entry, idx) => (
              <li key={`${entry}-${idx}`} className="log-item">
                {entry}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
