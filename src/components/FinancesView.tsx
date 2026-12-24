import { DollarSign, TrendingUp, Trophy, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_COMPLIANCE_STAFFING,
  auditRisk,
  canAdjustBudget,
  formatCurrency,
} from '../engine/state';
import type { GameState } from '../types/game';

interface FinancesViewProps {
  mode: 'finances' | 'nil';
  state: GameState;
  onAllocateNil: (amount: number) => void;
  onAdjustBudget: (deltaExpenses: number, target: 'nil' | 'compliance') => void;
}

export function FinancesView({
  mode,
  state,
  onAllocateNil,
  onAdjustBudget,
}: FinancesViewProps) {
  const { financials, conference, stakeholders } = state.school;
  const netProjection = financials.revenueProjected - financials.expensesProjected;

  const isNilFocus = mode === 'nil';
  const budgetLocked = state.clock.phase === 'regular-season';
  const risk = auditRisk(state.school);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">
          {isNilFocus ? 'NIL & Revenue Sharing' : 'Budget & Finance'}
        </h1>
        <p className="page-subtitle">
          {isNilFocus
            ? 'Deploy athletic reserves into your NIL collective and manage annual revenue sharing.'
            : 'Balance projected revenues, operating expenses, compliance staffing, and cash reserves.'}
        </p>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">
            <span>Cash on Hand</span>
            <DollarSign size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.cashOnHand)}</div>
          <div className="kpi-hint">Debt service: {formatCurrency(financials.debtService)}/yr</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Projected Net</span>
            <TrendingUp size={15} />
          </div>
          <div
            className="kpi-value"
            style={{ color: netProjection >= 0 ? 'var(--accent)' : 'var(--danger)' }}
          >
            {netProjection >= 0 ? '+' : ''}
            {formatCurrency(netProjection)}
          </div>
          <div className="kpi-hint">
            Rev {formatCurrency(financials.revenueProjected)} vs Exp{' '}
            {formatCurrency(financials.expensesProjected)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>NIL Collective Pool</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.nilCollectivePool)}</div>
          <div className="kpi-hint">Boosts team rating &amp; win probability</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Media Deal ({conference.shortName})</span>
            <ShieldCheck size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(conference.annualMediaPayout)}</div>
          <div className="kpi-hint">Annual conference distribution</div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-title">Direct Cash → NIL Collective</div>
          <p className="inbox-body" style={{ marginBottom: 14 }}>
            Moving reserve cash into your NIL pool immediately strengthens roster competitiveness,
            fan morale, and booster confidence — but reduces cash available for coach buyouts and
            facility upgrades.
          </p>
          <div className="action-btn-row">
            {[1_000_000, 2_500_000, 5_000_000].map((amt) => (
              <button
                key={amt}
                type="button"
                className="btn-primary"
                disabled={financials.cashOnHand < amt}
                onClick={() => onAllocateNil(amt)}
              >
                Transfer {formatCurrency(amt)}
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Annual Operating Allocations</div>
          <p className="inbox-body" style={{ marginBottom: 14 }}>
            {budgetLocked
              ? 'Locked until the regular season ends, when this year’s budget is billed.'
              : 'Billed when the regular season ends. Locks at kickoff.'}
          </p>

          <div className="budget-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Revenue Share Cap</div>
              <div className="kpi-hint">
                Current: <strong>{formatCurrency(financials.revenueShareCap)}/yr</strong> &middot; each $1.0M
                moves the NIL pool by $500K
              </div>
            </div>
            <div className="action-btn-row">
              <button
                type="button"
                className="btn-ghost"
                disabled={!canAdjustBudget(state, -1_000_000, 'nil')}
                onClick={() => onAdjustBudget(-1_000_000, 'nil')}
              >
                - $1.0M
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!canAdjustBudget(state, 1_000_000, 'nil')}
                onClick={() => onAdjustBudget(1_000_000, 'nil')}
              >
                + $1.0M
              </button>
            </div>
          </div>

          <div className="budget-row" style={{ marginTop: 14 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Compliance Staffing</div>
              <div className="kpi-hint">
                Current:{' '}
                <strong>
                  {formatCurrency(financials.complianceStaffing ?? DEFAULT_COMPLIANCE_STAFFING)}/yr
                </strong>{' '}
                &middot; Standing: <strong>{stakeholders.complianceStanding}%</strong>
                {risk > 0 && (
                  <span style={{ color: 'var(--danger)' }}>
                    {' '}
                    &middot; {risk}% chance of sanctions at season&rsquo;s end
                  </span>
                )}
              </div>
            </div>
            <div className="action-btn-row">
              <button
                type="button"
                className="btn-ghost"
                disabled={!canAdjustBudget(state, -500_000, 'compliance')}
                onClick={() => onAdjustBudget(-500_000, 'compliance')}
              >
                - $500K
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!canAdjustBudget(state, 500_000, 'compliance')}
                onClick={() => onAdjustBudget(500_000, 'compliance')}
              >
                + $500K
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
