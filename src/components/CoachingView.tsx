import { UserCheck, Flame, DollarSign } from 'lucide-react';
import { COACH_CANDIDATE_POOL, type CoachCandidate } from '../data/operations';
import { canExtendCoach, formatCurrency } from '../engine/state';
import type { GameState } from '../types/game';

interface CoachingViewProps {
  state: GameState;
  onExtendCoach: (yearsAdded: number, raiseAmount: number) => void;
  onHireCoach: (candidate: CoachCandidate) => void;
}

export function CoachingView({ state, onExtendCoach, onHireCoach }: CoachingViewProps) {
  const { school } = state;
  const coach = school.headCoach;
  const canAffordBuyout = school.financials.cashOnHand >= coach.buyout;
  const raiseAmount = Math.max(250_000, Math.round(coach.annualSalary * 0.12));

  const canExtend = canExtendCoach(state, 2);

  const candidates = COACH_CANDIDATE_POOL.filter((c) => c.name !== coach.name);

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
            <div style={{ fontSize: 22, fontWeight: 700 }}>{coach.name}</div>
            <div className="school-meta" style={{ marginTop: 4 }}>
              Age {coach.age} &middot; {coach.archetype} &middot; OVR{' '}
              <strong style={{ color: 'var(--text)' }}>{coach.overall}</strong>
            </div>
          </div>

          <div className="school-stats" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div>
              <span>Salary</span>
              <strong>{formatCurrency(coach.annualSalary)}/yr</strong>
            </div>
            <div>
              <span>Years Left</span>
              <strong>{coach.contractYearsRemaining} yrs</strong>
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
              onClick={() => onExtendCoach(2, raiseAmount)}
            >
              <UserCheck size={15} />
              Extend +2 yrs (+{formatCurrency(raiseAmount)}/yr)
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
          Hiring fires {coach.name} &amp; pays {formatCurrency(coach.buyout)} buyout
        </span>
      </div>

      <div className="school-grid">
        {candidates.map((cand) => (
          <div key={cand.id} className="school-card">
            <div className="school-archetype">{cand.archetype}</div>
            <div className="school-card-name" style={{ marginTop: 2 }}>
              {cand.name}
            </div>
            <div className="school-meta" style={{ marginBottom: 10 }}>
              Age {cand.age} &middot; {cand.yearsRequested}-yr deal requested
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

            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
              disabled={!canAffordBuyout}
              onClick={() => onHireCoach(cand)}
            >
              {canAffordBuyout
                ? `Hire (${formatCurrency(coach.buyout)} buyout)`
                : `Need ${formatCurrency(coach.buyout)} cash`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
