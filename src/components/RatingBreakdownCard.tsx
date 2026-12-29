import { NIL_RATING_CAP_DOLLARS, describeRatingBreakdown } from '../engine/ratings';
import { formatCurrency } from '../engine/state';
import type { School } from '../types/game';

interface RatingBreakdownCardProps {
  school: School;
  compact?: boolean;
}

export function RatingBreakdownCard({ school, compact }: RatingBreakdownCardProps) {
  const b = describeRatingBreakdown(school);
  const rows = [
    {
      label: `Head Coach (OVR ${school.headCoach.overall} × 42%)`,
      value: b.coach,
      max: 42,
      color: 'var(--info)',
    },
    {
      label: `Program Prestige (${school.prestige} × 25%)`,
      value: b.prestige,
      max: 25,
      color: 'var(--gold)',
    },
    {
      label: 'Facilities Avg (Stadium/Train/Locker × 18%)',
      value: b.facilities,
      max: 18,
      color: 'var(--accent)',
    },
    {
      label: `NIL Collective (${b.nilCapped ? 'At $21.6M cap' : `${b.nilUtilization}% of cap`})`,
      value: b.nil,
      max: 16.2,
      color: b.nilCapped ? 'var(--warning)' : 'var(--accent)',
    },
  ];

  return (
    <div className={compact ? 'rating-breakdown compact' : 'card rating-breakdown'}>
      <div className="card-title">
        <span>Team Rating Breakdown</span>
        <span className="status-chip chip-info">OVR {b.total}</span>
      </div>
      <div className="meter-list">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="meter-row-head">
              <span>{row.label}</span>
              <strong className="mono">{row.value.toFixed(1)}</strong>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, (row.value / row.max) * 100))}%`,
                  background: row.color,
                }}
              />
            </div>
          </div>
        ))}
        <div className="rating-roster-row">
          <span>Roster &amp; Stars Modifier</span>
          <strong
            className="mono"
            style={{
              color: b.roster > 0 ? '#56d364' : b.roster < 0 ? '#ff7b72' : 'var(--text-muted)',
            }}
          >
            {b.roster > 0 ? '+' : ''}
            {b.roster.toFixed(1)}
          </strong>
        </div>
      </div>
      <p className="kpi-hint" style={{ marginTop: 10 }}>
        {b.nilCapped
          ? `Your NIL pool is at or above the ${formatCurrency(NIL_RATING_CAP_DOLLARS)} rating cap. Extra NIL still funds transfer portal deals.`
          : `NIL raises Team Rating up to ${formatCurrency(NIL_RATING_CAP_DOLLARS)}. Academic Center boosts Board & Compliance instead of Team Rating.`}
      </p>
    </div>
  );
}
