import { isBudgetLocked } from '../engine/economy';
import { AUDIT_THRESHOLD, auditRisk, isPendingDecision } from '../engine/state';
import type { GameState } from '../types/game';
import { ComplianceStaffing } from './ComplianceStaffing';
import { DecisionChoices } from './DecisionChoices';

interface ComplianceViewProps {
  state: GameState;
  onAdjustBudget: (deltaExpenses: number, target: 'nil' | 'compliance') => void;
  onResolveChoice: (messageId: string, choiceId: string) => void;
}

export function ComplianceView({ state, onAdjustBudget, onResolveChoice }: ComplianceViewProps) {
  const { school, complianceEvents, inbox } = state;
  const standing = school.stakeholders.complianceStanding;
  const risk = auditRisk(school);
  const openMatters = inbox.filter((m) => m.category === 'compliance' && isPendingDecision(m));
  const riskColor = risk === 0 ? 'var(--accent)' : risk < 30 ? 'var(--warning)' : 'var(--danger)';

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Compliance &amp; Risk</h1>
        <p className="page-subtitle">
          Every season ends with an audit. At {AUDIT_THRESHOLD}% standing or higher, you always pass.
        </p>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="kpi-label">Compliance Standing</div>
          <div className="kpi-value">{standing}%</div>
          <div className="kpi-hint">
            {standing >= AUDIT_THRESHOLD
              ? `${standing - AUDIT_THRESHOLD} points above the safe line`
              : `${AUDIT_THRESHOLD - standing} points below the safe line`}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Investigation Risk</div>
          <div className="kpi-value" style={{ color: riskColor }}>
            {risk}%
          </div>
          <div className="kpi-hint">Chance of a case after this season</div>
        </div>
      </div>

      {openMatters.map((msg) => (
        <div key={msg.id} className="card inbox-card needs-action" style={{ marginBottom: 16 }}>
          <h2 className="inbox-card-title">{msg.subject}</h2>
          <p className="inbox-card-body">{msg.body}</p>
          <DecisionChoices
            msg={msg}
            cashOnHand={school.financials.cashOnHand}
            onResolveChoice={onResolveChoice}
          />
        </div>
      ))}

      <div className="two-col">
        <div className="card">
          <div className="card-title">What Moved Your Standing</div>
          {complianceEvents.length === 0 ? (
            <p className="inbox-body">Nothing yet. Decisions and staffing changes will show up here.</p>
          ) : (
            <dl className="ledger">
              {complianceEvents.map((event, index) => (
                <div key={`${event.year}-${event.label}-${index}`}>
                  <dt>
                    {event.year}: {event.label}
                  </dt>
                  <dd style={{ color: event.change > 0 ? '#56d364' : '#ff7b72' }}>
                    {event.change > 0 ? '+' : ''}
                    {event.change}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="card">
          <div className="card-title">Staffing</div>
          <p className="inbox-body">
            Each $500K a year moves standing by 5 points.{' '}
            {isBudgetLocked(state)
              ? 'Locked until the postseason ends.'
              : 'Billed after the postseason. Locks at kickoff.'}
          </p>
          <ComplianceStaffing state={state} onAdjustBudget={onAdjustBudget} />
        </div>
      </div>
    </div>
  );
}
