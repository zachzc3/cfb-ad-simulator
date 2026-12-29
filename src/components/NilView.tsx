import { ArrowRight, DollarSign, ShieldCheck, TrendingUp, Trophy } from 'lucide-react';
import { useState } from 'react';
import {
  NIL_SPEND_RATE,
  isBudgetLocked,
  projectNil,
} from '../engine/economy';
import { NIL_RATING_CAP_DOLLARS, describeRatingBreakdown } from '../engine/ratings';
import { canAdjustBudget, formatCurrency } from '../engine/state';
import type { GameState, OfficeTab } from '../types/game';

interface NilViewProps {
  state: GameState;
  onAllocateNil: (amount: number) => void;
  onAdjustBudget: (deltaExpenses: number, target: 'nil' | 'compliance') => void;
  onNavigate: (tab: OfficeTab) => void;
}

export function NilView({ state, onAllocateNil, onAdjustBudget, onNavigate }: NilViewProps) {
  const [confirmTransfer, setConfirmTransfer] = useState<number | null>(null);
  const { financials, roster } = state.school;
  const nil = projectNil(state.school);
  const breakdown = describeRatingBreakdown(state.school);
  const budgetLocked = isBudgetLocked(state);
  const nilHeadroom = Math.max(0, NIL_RATING_CAP_DOLLARS - financials.nilCollectivePool);
  const nilDonor = state.donors.find((d) => d.wish.kind === 'nil' && !d.wish.done);
  const portalOpen = Boolean(roster?.portal);
  const signed = (amount: number) => `${amount >= 0 ? '+' : ''}${formatCurrency(amount)}`;

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">NIL &amp; Revenue Sharing</h1>
          <p className="page-subtitle">
            Manage player compensation, track the {formatCurrency(NIL_RATING_CAP_DOLLARS)} Team
            Rating cap, and plan portal firepower.
          </p>
        </div>
        <div className="action-btn-row">
          <button type="button" className="btn-ghost" onClick={() => onNavigate('finances')}>
            Full Budget Ledger
            <ArrowRight size={14} />
          </button>
          {portalOpen && (
            <button type="button" className="btn-primary" onClick={() => onNavigate('recruiting')}>
              Open Transfer Portal
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">
            <span>NIL Collective Pool</span>
            <Trophy size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.nilCollectivePool)}</div>
          <div className="kpi-hint">
            {formatCurrency(nil.nextPool)} projected after season payout
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Rating Impact</span>
            <TrendingUp size={15} />
          </div>
          <div className="kpi-value">{breakdown.nil.toFixed(1)} / 16.2</div>
          <div className="kpi-hint">
            {breakdown.nilCapped
              ? 'At Team Rating cap ($21.6M)'
              : `${formatCurrency(nilHeadroom)} room before rating cap`}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Revenue Share Cap</span>
            <ShieldCheck size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.revenueShareCap)}</div>
          <div className="kpi-hint">Annual operating commitment</div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Available Cash</span>
            <DollarSign size={15} />
          </div>
          <div className="kpi-value">{formatCurrency(financials.cashOnHand)}</div>
          <div className="kpi-hint">Usable for direct NIL transfers</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">
          <span>NIL Rating Curve &amp; Cap</span>
          <span className={`status-chip ${breakdown.nilCapped ? 'chip-warn' : 'chip-ok'}`}>
            {breakdown.nilUtilization}% of {formatCurrency(NIL_RATING_CAP_DOLLARS)} cap
          </span>
        </div>
        <div className="meter-track" style={{ height: 10 }}>
          <div
            className="meter-fill"
            style={{
              width: `${breakdown.nilUtilization}%`,
              background: breakdown.nilCapped ? 'var(--warning)' : 'var(--accent)',
            }}
          />
        </div>
        <p className="kpi-hint" style={{ marginTop: 10 }}>
          Every <strong>$1.2M</strong> in your NIL pool adds <strong>0.9 points</strong> to core
          Team Rating, up to a ceiling of <strong>{formatCurrency(NIL_RATING_CAP_DOLLARS)}</strong>{' '}
          (+16.2 pts). Dollars above that cap won&rsquo;t lift base rating further, but they give
          you a cushion for transfer portal retention and signings—and half the pool pays out to
          players at season&rsquo;s end.
        </p>
        {nilDonor && (
          <div className="resolved-box" style={{ marginTop: 12 }}>
            <strong>Donor Wish ({nilDonor.name}):</strong> {nilDonor.wish.text} (
            {formatCurrency(nilDonor.wish.progress ?? 0)} of{' '}
            {formatCurrency(nilDonor.wish.amount ?? 0)} transferred)
          </div>
        )}
      </div>

      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-title">Direct Cash → NIL Collective</div>
          <p className="inbox-body" style={{ marginBottom: 14 }}>
            Moves reserve cash directly into NIL, lifting fan morale, booster support, and
            on-field strength immediately—while reducing cash available for coach buyouts and
            facilities.
          </p>
          <div className="action-btn-row">
            {[1_000_000, 2_500_000, 5_000_000].map((amt) => (
              <button
                key={amt}
                type="button"
                className={confirmTransfer === amt ? 'btn-ghost' : 'btn-primary'}
                disabled={financials.cashOnHand < amt}
                onClick={() => setConfirmTransfer(amt)}
              >
                Transfer {formatCurrency(amt)}
              </button>
            ))}
          </div>

          {confirmTransfer !== null && (
            <div className="confirm-box" role="alert">
              <p>
                Move <strong>{formatCurrency(confirmTransfer)}</strong> from cash reserves into the
                NIL pool? Cash will drop to{' '}
                <strong>{formatCurrency(financials.cashOnHand - confirmTransfer)}</strong> and NIL
                will rise to{' '}
                <strong>{formatCurrency(financials.nilCollectivePool + confirmTransfer)}</strong>.
                {financials.nilCollectivePool + confirmTransfer > NIL_RATING_CAP_DOLLARS && (
                  <>
                    {' '}
                    Note: funds above {formatCurrency(NIL_RATING_CAP_DOLLARS)} won&rsquo;t add extra
                    core Team Rating.
                  </>
                )}
              </p>
              <div className="action-btn-row">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    onAllocateNil(confirmTransfer);
                    setConfirmTransfer(null);
                  }}
                >
                  Confirm transfer
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmTransfer(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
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
              <dt>Booster NIL gifts</dt>
              <dd>{signed(nil.boosterGifts)}</dd>
            </div>
            {nil.revenueShare !== 0 && (
              <div>
                <dt>Revenue share changes</dt>
                <dd>{signed(nil.revenueShare)}</dd>
              </div>
            )}
            <div className="ledger-total">
              <dt>Projected next season&rsquo;s pool</dt>
              <dd>{formatCurrency(nil.nextPool)}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Annual Revenue Share Commitment</div>
        <p className="inbox-body" style={{ marginBottom: 14 }}>
          {budgetLocked
            ? 'Locked until the postseason ends, when this year’s budget is billed.'
            : 'Billed after the postseason. Locks at kickoff.'}
        </p>
        <div className="budget-row">
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>Revenue Share Cap</div>
            <div className="kpi-hint">
              Current: <strong>{formatCurrency(financials.revenueShareCap)}/yr</strong> &middot;
              each $1.0M moves the NIL pool by $500K now and every year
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
      </div>
    </div>
  );
}
