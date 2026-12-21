import { DollarSign, Shield, Trophy, Users } from 'lucide-react';
import { formatCurrency } from '../engine/state';
import type { GameState } from '../types/game';

interface DashboardViewProps {
  state: GameState;
}

export function DashboardView({ state }: DashboardViewProps) {
  const { school, inbox, log } = state;
  const netProjection = school.financials.revenueProjected - school.financials.expensesProjected;

  const meters = [
    { label: 'Board Confidence', value: school.stakeholders.boardConfidence },
    { label: 'Booster Support', value: school.stakeholders.boosterSupport },
    { label: 'Fan Morale', value: school.stakeholders.fanMorale },
    { label: 'Compliance Standing', value: school.stakeholders.complianceStanding },
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Executive Dashboard</h1>
        <p className="page-subtitle">
          Snapshot of {school.name} athletics, finances, and stakeholder pressure.
        </p>
      </div>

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
            {school.headCoach.archetype} &middot; {school.headCoach.contractYearsRemaining} yrs left
            &middot; Buyout {formatCurrency(school.headCoach.buyout)}
          </div>
        </div>

        <div className="card">
          <div className="kpi-label">
            <span>Record</span>
            <Shield size={15} />
          </div>
          <div className="kpi-value">
            {school.record.wins}-{school.record.losses}
          </div>
          <div className="kpi-hint">
            Conference: {school.record.confWins}-{school.record.confLosses} (
            {school.conference.shortName})
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-title">
            <span>Priority Inbox</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {inbox.filter((m) => !m.read).length} unread
            </span>
          </div>
          <div className="inbox-list">
            {inbox.map((msg) => (
              <div key={msg.id} className={`inbox-item${msg.urgent ? ' urgent' : ''}`}>
                <div className="inbox-meta">
                  <span>
                    {msg.from} &middot; {msg.role}
                  </span>
                  <span>
                    {msg.year} Wk {msg.week}
                  </span>
                </div>
                <div className="inbox-subject">{msg.subject}</div>
                <div className="inbox-body">{msg.body}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Stakeholder Pulse</div>
          <div className="meter-list">
            {meters.map((m) => (
              <div key={m.label}>
                <div className="meter-row-head">
                  <span>{m.label}</span>
                  <strong>{m.value}%</strong>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{
                      width: `${m.value}%`,
                      background:
                        m.value >= 75
                          ? 'var(--accent)'
                          : m.value >= 50
                            ? 'var(--warning)'
                            : 'var(--danger)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="card-title" style={{ marginTop: 22, marginBottom: 4 }}>
            Activity Log
          </div>
          <ul className="log-list">
            {log.slice(0, 6).map((entry, idx) => (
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
