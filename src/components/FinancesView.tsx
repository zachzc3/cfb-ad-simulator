import { DollarSign, TrendingUp, Trophy, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_COMPLIANCE_STAFFING,
  auditRisk,
  canAdjustBudget,
  formatCurrency,
} from '../engine/state';
import {
  CAMPUS_SHARE,
  COST_GROWTH,
  NIL_SPEND_RATE,
  isBudgetLocked,
  projectBudget,
  projectNil,
} from '../engine/economy';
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
  const budget = projectBudget(state);
  const nil = projectNil(state.school);
  const netProjection = budget.net;
  const signed = (amount: number) => `${amount >= 0 ? '+' : ''}${formatCurrency(amount)}`;

  const isNilFocus = mode === 'nil';
  const budgetLocked = isBudgetLocked(state);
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
            Rev {formatCurrency(budget.revenue)} vs Exp{' '}
            {formatCurrency(budget.expenses)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>NIL Collective Pool</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.nilCollectivePool)}</div>
          <div className="kpi-hint">{formatCurrency(nil.nextPool)} after this season&rsquo;s payout</div>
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

      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">Projected Budget</div>
          <dl className="ledger">
            <div>
              <dt>Tickets ({budget.attendance}% attendance)</dt>
              <dd>{formatCurrency(budget.tickets)}</dd>
            </div>
            <div>
              <dt>Donations ({stakeholders.boosterSupport}% booster support)</dt>
              <dd>{formatCurrency(budget.donations)}</dd>
            </div>
            <div>
              <dt>Licensing ({budget.projectedWins.toFixed(1)} projected wins)</dt>
              <dd>{formatCurrency(budget.licensing)}</dd>
            </div>
            <div>
              <dt>Conference media deal</dt>
              <dd>{formatCurrency(budget.media)}</dd>
            </div>
            {budget.postseason > 0 && (
              <div>
                <dt>Postseason payouts</dt>
                <dd>{formatCurrency(budget.postseason)}</dd>
              </div>
            )}
            <div className="ledger-total">
              <dt>Revenue</dt>
              <dd>{formatCurrency(budget.revenue)}</dd>
            </div>
            <div>
              <dt>Expenses</dt>
              <dd>{formatCurrency(-budget.expenses)}</dd>
            </div>
            {budget.campusShare > 0 && (
              <div>
                <dt>University&rsquo;s share of surplus ({Math.round(CAMPUS_SHARE * 100)}%)</dt>
                <dd>{formatCurrency(-budget.campusShare)}</dd>
              </div>
            )}
            <div className="ledger-total">
              <dt>Added to cash</dt>
              <dd>{signed(budget.net)}</dd>
            </div>
          </dl>
          <p className="kpi-hint">
            Winning and fan morale fill seats. Costs rise {Math.round(COST_GROWTH * 100)}% a year,
            faster than revenue. Ending a year in the red hurts Board confidence.
          </p>
        </div>

        <div className="card">
          <div className="card-title">NIL Pool at Season&rsquo;s End</div>
          <dl className="ledger">
            <div>
              <dt>Pool today</dt>
              <dd>{formatCurrency(financials.nilCollectivePool)}</dd>
            </div>
            <div>
              <dt>Paid to players ({Math.round(NIL_SPEND_RATE * 100)}%)</dt>
              <dd>{formatCurrency(-nil.spent)}</dd>
            </div>
            <div>
              <dt>Booster gifts</dt>
              <dd>{signed(nil.boosterGifts)}</dd>
            </div>
            {nil.revenueShare !== 0 && (
              <div>
                <dt>Revenue share changes</dt>
                <dd>{signed(nil.revenueShare)}</dd>
              </div>
            )}
            <div className="ledger-total">
              <dt>Next season&rsquo;s pool</dt>
              <dd>{formatCurrency(nil.nextPool)}</dd>
            </div>
          </dl>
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
              ? 'Locked until the postseason ends, when this year’s budget is billed.'
              : 'Billed after the postseason. Locks at kickoff.'}
          </p>

          <div className="budget-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Revenue Share Cap</div>
              <div className="kpi-hint">
                Current: <strong>{formatCurrency(financials.revenueShareCap)}/yr</strong> &middot; each $1.0M
                moves the NIL pool by $500K now and every year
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
