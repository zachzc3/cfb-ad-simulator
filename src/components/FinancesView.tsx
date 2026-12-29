import { ArrowRight, DollarSign, ShieldCheck, TrendingUp, Trophy } from 'lucide-react';
import {
  CAMPUS_SHARE,
  COST_GROWTH,
  isBudgetLocked,
  projectBudget,
  projectNil,
} from '../engine/economy';
import { formatCurrency } from '../engine/state';
import { ComplianceStaffing } from './ComplianceStaffing';
import { NetCashChart } from './TrendChart';
import type { GameState, OfficeTab } from '../types/game';

interface FinancesViewProps {
  state: GameState;
  onAdjustBudget: (deltaExpenses: number, target: 'nil' | 'compliance') => void;
  onNavigate: (tab: OfficeTab) => void;
}

export function FinancesView({ state, onAdjustBudget, onNavigate }: FinancesViewProps) {
  const { financials, conference, stakeholders } = state.school;
  const budget = projectBudget(state);
  const nil = projectNil(state.school);
  const netProjection = budget.net;
  const signed = (amount: number) => `${amount >= 0 ? '+' : ''}${formatCurrency(amount)}`;
  const budgetLocked = isBudgetLocked(state);

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Budget &amp; Finance</h1>
          <p className="page-subtitle">
            Balance projected revenues, operating expenses, compliance staffing, and cash reserves.
          </p>
        </div>
        <button type="button" className="btn-ghost" onClick={() => onNavigate('nil')}>
          Manage NIL &amp; Rev Share
          <ArrowRight size={14} />
        </button>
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
            Rev {formatCurrency(budget.revenue)} vs Exp {formatCurrency(budget.expenses)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Media Deal ({conference.shortName})</span>
            <ShieldCheck size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(conference.annualMediaPayout)}</div>
          <div className="kpi-hint">Annual conference distribution</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>NIL Collective Pool</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.nilCollectivePool)}</div>
          <div className="kpi-hint">{formatCurrency(nil.nextPool)} projected next season</div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">Projected Annual P&amp;L</div>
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
              <dt>Major donors</dt>
              <dd>{formatCurrency(budget.majorGifts)}</dd>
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
          <div className="card-title">Operating Controls &amp; Financial Trend</div>
          <p className="inbox-body" style={{ marginBottom: 12 }}>
            {budgetLocked
              ? 'Annual allocations are locked until the postseason ends.'
              : 'Annual allocations are billed after the postseason and lock at kickoff.'}
          </p>

          <ComplianceStaffing state={state} onAdjustBudget={onAdjustBudget} />

          <div className="budget-row" style={{ marginTop: 12 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>NIL &amp; Revenue Share</div>
              <div className="kpi-hint">
                Cap: <strong>{formatCurrency(financials.revenueShareCap)}/yr</strong> &middot; Pool:{' '}
                <strong>{formatCurrency(financials.nilCollectivePool)}</strong>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={() => onNavigate('nil')}>
              Open NIL <ArrowRight size={14} />
            </button>
          </div>

          <div className="card-title" style={{ marginTop: 20, marginBottom: 8 }}>
            Annual Net Cash History
          </div>
          {state.history.length > 0 ? (
            <NetCashChart history={state.history} />
          ) : (
            <p className="kpi-hint">
              Season-by-season surplus and deficit bars appear here once Year 1 closes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
