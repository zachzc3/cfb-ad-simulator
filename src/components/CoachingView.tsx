import { DollarSign, Flame, Sparkles, UserCheck } from 'lucide-react';
import { useState } from 'react';
import type { CoachCandidate } from '../data/operations';
import { COACH_PERKS, coachOutlook, extensionTerms } from '../engine/coaches';
import { canAffordBuyout, canExtendCoach, formatCurrency } from '../engine/state';
import type { GameState } from '../types/game';

interface CoachingViewProps {
  state: GameState;
  onExtendCoach: () => void;
  onHireCoach: (candidate: CoachCandidate) => void;
}

export function CoachingView({ state, onExtendCoach, onHireCoach }: CoachingViewProps) {
  const [confirmHireId, setConfirmHireId] = useState<string | null>(null);
  const { school } = state;
  const coach = school.headCoach;
  const buyoutCovered = canAffordBuyout(school);
  const terms = extensionTerms(coach);
  const finalYear = !coach.isInterim && coach.contractYearsRemaining <= 1;
  const canExtend = canExtendCoach(state);
  const candidates = state.candidates;
  const currentPerk = COACH_PERKS[coach.archetype];

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Coaching Staff &amp; Carousel</h1>
          <p className="page-subtitle">
            Manage contracts, track hot seat pressure, or pay the buyout to make a change.
          </p>
        </div>
        <div className="status-chip chip-info">
          <DollarSign size={12} /> Cash: {formatCurrency(school.financials.cashOnHand)}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-title">
          <span>Current Head Coach</span>
          <span
            className={`status-chip ${coach.hotSeat >= 65 ? 'chip-danger' : coach.hotSeat >= 40 ? 'chip-warn' : 'chip-ok'}`}
          >
            <Flame size={12} /> Hot Seat {coach.hotSeat}%
          </span>
        </div>

        <div className="coach-current-grid">
          <div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>
              {coach.name}
              {coach.isInterim && <span className="rivalry-tag">Interim</span>}
            </div>
            <div className="school-meta" style={{ marginTop: 4 }}>
              Age {coach.age} &middot; {coach.archetype} &middot; OVR{' '}
              <strong style={{ color: 'var(--text)' }}>{coach.overall}</strong> &middot;{' '}
              {coachOutlook(coach.age)}
            </div>
            <div className="coach-perk">
              <Sparkles size={13} />
              <span>
                <strong>{currentPerk.badge}:</strong> {currentPerk.detail}
              </span>
            </div>
          </div>

          <div className="school-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div>
              <span>Salary</span>
              <strong>{formatCurrency(coach.annualSalary)}/yr</strong>
            </div>
            <div>
              <span>Years Left</span>
              <strong style={finalYear ? { color: 'var(--warning)' } : undefined}>
                {coach.isInterim
                  ? 'Interim'
                  : finalYear
                    ? 'Final year'
                    : `${coach.contractYearsRemaining} yrs`}
              </strong>
            </div>
            <div>
              <span>Buyout</span>
              <strong style={{ color: 'var(--danger)' }}>{formatCurrency(coach.buyout)}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, justifyContent: 'center' }}>
            <button
              type="button"
              className="btn-primary"
              disabled={!canExtend}
              onClick={() => onExtendCoach()}
            >
              <UserCheck size={15} />
              {coach.isInterim ? 'Make permanent' : `Extend +${terms.years} yrs`} (+
              {formatCurrency(terms.raise)}/yr)
            </button>
            {!canExtend && (
              <div className="kpi-hint">
                {coach.lastExtensionYear === state.clock.year
                  ? 'Already signed a deal this year.'
                  : 'Contract is already near the 6-year limit.'}
              </div>
            )}
          </div>
        </div>

        <div className="meter-track" style={{ marginTop: 14 }}>
          <div
            className="meter-fill"
            style={{
              width: `${coach.hotSeat}%`,
              background:
                coach.hotSeat >= 65
                  ? 'var(--danger)'
                  : coach.hotSeat >= 40
                    ? 'var(--warning)'
                    : 'var(--accent)',
            }}
          />
        </div>
      </div>

      <div className="card-title" style={{ marginBottom: 10 }}>
        <span>Available Candidates</span>
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {coach.isInterim
            ? 'No buyout to replace an interim'
            : `Hiring fires ${coach.name} and pays a ${formatCurrency(coach.buyout)} buyout`}
        </span>
      </div>

      <p className="page-subtitle" style={{ marginBottom: 12 }}>
        New candidates arrive after each season. Better programs draw better coaches, and every
        archetype brings a distinct perk.
      </p>
      <div className="school-grid">
        {candidates.map((cand) => {
          const perk = COACH_PERKS[cand.archetype];
          const isConfirming = confirmHireId === cand.id;
          const salaryDelta = cand.annualSalary - coach.annualSalary;
          return (
            <div key={cand.id} className="school-card">
              <div className="school-archetype">{cand.archetype}</div>
              <div className="school-card-name" style={{ marginTop: 2 }}>
                {cand.name}
              </div>
              <div className="school-meta" style={{ marginBottom: 8 }}>
                Age {cand.age} &middot; {coachOutlook(cand.age)} &middot; {cand.yearsRequested}-yr deal
              </div>
              <div className="coach-perk compact">
                <Sparkles size={12} />
                <span>
                  <strong>{perk.badge}</strong> &mdash; {perk.detail}
                </span>
              </div>
              <p className="school-tagline">{cand.bio}</p>

              <div className="school-stats" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <div>
                  <span>Overall</span>
                  <strong>{cand.overall}</strong>
                </div>
                <div>
                  <span>Salary Ask</span>
                  <strong>{formatCurrency(cand.annualSalary)}/yr</strong>
                </div>
              </div>

              {isConfirming ? (
                <div className="confirm-box" role="alert">
                  <p>
                    {coach.buyout > 0
                      ? `Fire ${coach.name}, pay ${formatCurrency(coach.buyout)} buyout, and hire ${cand.name}?`
                      : `Replace interim ${coach.name} with ${cand.name}?`}{' '}
                    Budget impact: {salaryDelta >= 0 ? '+' : ''}
                    {formatCurrency(salaryDelta)}/yr.
                  </p>
                  <div className="action-btn-row">
                    <button
                      type="button"
                      className={coach.buyout > 0 ? 'btn-danger' : 'btn-primary'}
                      onClick={() => {
                        setConfirmHireId(null);
                        onHireCoach(cand);
                      }}
                    >
                      Confirm hire
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setConfirmHireId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
                  disabled={!buyoutCovered}
                  onClick={() => setConfirmHireId(cand.id)}
                >
                  {buyoutCovered
                    ? coach.buyout > 0
                      ? `Hire (${formatCurrency(coach.buyout)} buyout)`
                      : 'Hire'
                    : `Need ${formatCurrency(coach.buyout)} cash`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
