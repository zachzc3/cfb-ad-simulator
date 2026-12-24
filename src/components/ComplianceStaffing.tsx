import {
  DEFAULT_COMPLIANCE_STAFFING,
  auditRisk,
  canAdjustBudget,
  formatCurrency,
} from '../engine/state';
import type { GameState } from '../types/game';

interface ComplianceStaffingProps {
  state: GameState;
  onAdjustBudget: (deltaExpenses: number, target: 'nil' | 'compliance') => void;
}

export function ComplianceStaffing({ state, onAdjustBudget }: ComplianceStaffingProps) {
  const { financials, stakeholders } = state.school;
  const risk = auditRisk(state.school);

  return (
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
              &middot; {risk}% chance of an investigation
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
  );
}
