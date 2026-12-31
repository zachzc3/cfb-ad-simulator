import { Award, Medal, Trophy as TrophyIcon } from 'lucide-react';
import { useState } from 'react';
import {
  GOAL_REWARD,
  availableGoals,
  goalStatus,
  reviewLegacy,
  type TrophyKind,
} from '../engine/legacy';
import { AWARD_LABELS } from '../engine/stats';
import { NetCashChart, SeasonWinsChart } from './TrendChart';
import type { GameState } from '../types/game';

const TROPHY_ICONS = { national: TrophyIcon, conference: Award, bowl: Medal };
const TROPHY_NAMES: Record<TrophyKind, [one: string, many: string]> = {
  national: ['national title', 'national titles'],
  conference: ['conference title', 'conference titles'],
  bowl: ['bowl win', 'bowl wins'],
};

interface LegacyViewProps {
  state: GameState;
  onChooseGoal: (goalId: string) => void;
}

export function LegacyView({ state, onChooseGoal }: LegacyViewProps) {
  const [changingGoal, setChangingGoal] = useState(false);
  const { score, rank, nextRank, breakdown, trophies, milestones, goalsDone } = reviewLegacy(state);
  const current = goalStatus(state);
  const goals = availableGoals(state);
  const reached = milestones.filter(({ year }) => year !== undefined).length;
  const awardYears = state.history.filter(({ awards }) => awards && awards.length > 0);
  const choosing = !current || changingGoal;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Your Legacy</h1>
        <p className="page-subtitle">Everything you have won, at every school you have run.</p>
      </div>

      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">
            <span>Career Goal</span>
            {current && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setChangingGoal(!changingGoal)}
              >
                {changingGoal ? 'Keep this goal' : 'Change goal'}
              </button>
            )}
          </div>

          {current && (
            <>
              <div className="goal-name">{current.goal.label}</div>
              <p className="inbox-body">{current.goal.description}</p>
              <div className="meter-row-head" style={{ marginTop: 12 }}>
                <span>Progress</span>
                <strong>
                  {current.progress} of {current.goal.target}
                </strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${(current.progress / current.goal.target) * 100}%`,
                    background: 'var(--accent)',
                  }}
                />
              </div>
            </>
          )}

          {choosing && goals.length > 0 && (
            <>
              <p className="inbox-body" style={{ marginTop: current ? 16 : 0 }}>
                {current
                  ? 'Switching starts the new goal from zero.'
                  : `Pick one to chase. Only seasons that finish from now on count. Reaching it earns legacy points, +${GOAL_REWARD.boardConfidence} Board and +${GOAL_REWARD.boosterSupport} Boosters.`}
              </p>
              <div className="choice-grid">
                {goals.map((goal) => (
                  <button
                    key={goal.id}
                    type="button"
                    className="choice-btn"
                    onClick={() => {
                      setChangingGoal(false);
                      onChooseGoal(goal.id);
                    }}
                  >
                    <div className="choice-label">{goal.label}</div>
                    <div className="choice-desc">{goal.description}</div>
                    <div className="choice-odds">Worth {goal.points} points</div>
                  </button>
                ))}
              </div>
            </>
          )}
          {!current && goals.length === 0 && (
            <p className="inbox-body">You have reached every goal there is.</p>
          )}
          {goalsDone.length > 0 && (
            <p className="kpi-hint" style={{ marginTop: 12 }}>
              Reached: {goalsDone.map(({ label, year }) => `${label} (${year})`).join(', ')}
            </p>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Legacy Score</span>
            <span className="status-chip chip-info">{rank}</span>
          </div>
          <div className="kpi-value">{score}</div>
          <div className="kpi-hint">
            {nextRank
              ? `${nextRank.pointsAway} points from ${nextRank.label}`
              : 'The highest rank there is'}
          </div>
          {breakdown.length > 0 ? (
            <dl className="ledger" style={{ marginTop: 12 }}>
              {breakdown.map(({ label, points }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {points > 0 ? '+' : ''}
                    {points}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="inbox-body" style={{ marginTop: 12 }}>
              Points are added when each season ends.
            </p>
          )}
        </div>
      </div>

      {state.history.length > 0 && (
        <div className="two-col even" style={{ marginBottom: 16 }}>
          <div className="card">
            <div className="card-title">
              <span>Wins vs. Board Target</span>
              <span className="kpi-hint">Last {Math.min(10, state.history.length)} seasons</span>
            </div>
            <SeasonWinsChart history={state.history} />
          </div>
          <div className="card">
            <div className="card-title">
              <span>Annual Net Cash</span>
              <span className="kpi-hint">Surplus / deficit by year</span>
            </div>
            <NetCashChart history={state.history} />
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">
          <span>Trophy Case</span>
          {trophies.length > 0 && (
            <span className="kpi-hint">
              {(Object.keys(TROPHY_NAMES) as TrophyKind[])
                .map((kind) => ({ kind, total: trophies.filter((t) => t.kind === kind).length }))
                .filter(({ total }) => total > 0)
                .map(({ kind, total }) => `${total} ${TROPHY_NAMES[kind][total === 1 ? 0 : 1]}`)
                .join(', ')}
            </span>
          )}
        </div>
        {trophies.length === 0 ? (
          <p className="inbox-body">
            Empty for now. Win a bowl, a conference title or the playoff to fill it.
          </p>
        ) : (
          <ul className="trophy-grid">
            {trophies.map((trophy) => {
              const Icon = TROPHY_ICONS[trophy.kind];
              return (
                <li key={`${trophy.year}-${trophy.label}`} className={`trophy ${trophy.kind}`}>
                  <Icon size={22} />
                  <div>
                    <div className="trophy-name">
                      {trophy.year} {trophy.label}
                    </div>
                    <div className="kpi-hint">
                      {trophy.schoolName} &middot; Coach {trophy.coachName}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {awardYears.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-title">
            <span>Award Winners</span>
          </div>
          <ul className="player-list">
            {awardYears.map(({ year, schoolName, awards = [], playerOfYear }) => (
              <li key={year} className="award-year">
                <div className="trophy-name">
                  {year} {schoolName}
                </div>
                <ul className="recap-players">
                  {awards.map(({ kind, name, position, line }) => (
                    <li key={`${kind}-${name}`}>
                      <strong>{AWARD_LABELS[kind]}:</strong> {name}, {position.toLowerCase()}{' '}
                      <span className="kpi-hint">({line})</span>
                    </li>
                  ))}
                  {playerOfYear && playerOfYear.school !== schoolName && (
                    <li>
                      <strong>{AWARD_LABELS['player-of-year']}:</strong> {playerOfYear.name},{' '}
                      {playerOfYear.position.toLowerCase()}, {playerOfYear.school}{' '}
                      <span className="kpi-hint">({playerOfYear.line})</span>
                    </li>
                  )}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="card-title">
          <span>Milestones</span>
          <span className="kpi-hint">
            {reached} of {milestones.length}
          </span>
        </div>
        <ul className="trophy-grid">
          {milestones.map((item) => (
            <li key={item.id} className={`milestone${item.year === undefined ? '' : ' reached'}`}>
              <div className="trophy-name">{item.label}</div>
              <div className="kpi-hint">{item.description}</div>
              <div className="milestone-status">
                {item.year !== undefined
                  ? `Reached in ${item.year}`
                  : item.target > 1
                    ? `${item.progress} of ${item.target}`
                    : 'Not yet'}{' '}
                &middot; {item.points} points
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
