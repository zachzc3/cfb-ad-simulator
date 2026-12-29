import { CheckCircle2 } from 'lucide-react';
import {
  PRESS_OPTIONS,
  canHoldDrive,
  canHoldPress,
  fundraisingEstimate,
  pressRisk,
  type PressLine,
} from '../engine/boosters';
import { WITHHOLD_MOOD, donorGift } from '../engine/economy';
import { formatCurrency } from '../engine/state';
import type { GameState } from '../types/game';

interface BoostersViewProps {
  state: GameState;
  onHoldDrive: (target: 'cash' | 'nil') => void;
  onHoldPress: (line: PressLine) => void;
}

export function BoostersView({ state, onHoldDrive, onHoldPress }: BoostersViewProps) {
  const { school, donors, outreach } = state;
  const { boosterSupport, mediaReputation } = school.stakeholders;
  const drive = fundraisingEstimate(state);
  const driveReady = canHoldDrive(state);
  const pressReady = canHoldPress(state);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Boosters &amp; Media</h1>
        <p className="page-subtitle">
          Give your biggest donors what they ask for and they give more every year.
        </p>
      </div>

      <div className="school-grid" style={{ marginBottom: 16 }}>
        {donors.map((donor) => (
          <div key={donor.name} className="school-card">
            <div className="school-card-name">{donor.name}</div>
            <div className="school-meta">{donor.title}</div>

            <div className="meter-row-head" style={{ marginTop: 12 }}>
              <span>Mood</span>
              <strong>{donor.mood}%</strong>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{
                  width: `${donor.mood}%`,
                  background:
                    donor.mood >= 60
                      ? 'var(--accent)'
                      : donor.mood >= WITHHOLD_MOOD
                        ? 'var(--warning)'
                        : 'var(--danger)',
                }}
              />
            </div>

            <p className="donor-wish">
              <strong>Wants:</strong> {donor.wish.text}
              {donor.wish.done && (
                <span className="status-chip chip-ok">
                  <CheckCircle2 size={12} /> Done
                </span>
              )}
            </p>
            <div className="kpi-hint">
              {donor.mood < WITHHOLD_MOOD
                ? 'Too unhappy to give this year'
                : `Giving ${formatCurrency(donorGift(school, donor, donors.length))} this year`}
            </div>
          </div>
        ))}
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-title">
            <span>Press Conference</span>
            <span className="status-chip chip-info">Media reputation {mediaReputation}%</span>
          </div>
          <p className="inbox-body">
            {pressReady
              ? `One per phase of the season. Right now there is a ${pressRisk(school)}% chance it backfires. A better media reputation${school.headCoach.archetype === 'CEO' ? ' and your CEO head coach (-8%)' : ''} lower that.`
              : 'You have already met the press this phase.'}
          </p>
          {outreach.pressResult && (
            <div className={`resolved-box${outreach.pressResult.backfired ? ' expired' : ''}`} role="status">
              <strong>{outreach.pressResult.line}:</strong>{' '}
              {outreach.pressResult.backfired ? 'It backfired.' : 'It went over well.'}
            </div>
          )}
          <div className="choice-grid">
            {PRESS_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className="choice-btn"
                disabled={!pressReady}
                onClick={() => onHoldPress(option.id)}
              >
                <div className="choice-label">{option.label}</div>
                <div className="choice-desc">{option.description}</div>
                <div className="choice-odds">If it works: {describePress(option.good)}</div>
                <div className="choice-odds">If it backfires: {describePress(option.bad)}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Fundraising Drive</span>
            <span className="status-chip chip-info">Booster support {boosterSupport}%</span>
          </div>
          <p className="inbox-body" style={{ marginBottom: 14 }}>
            {driveReady ? (
              <>
                One a year. A drive today raises <strong>{formatCurrency(drive.amount)}</strong> and
                costs 4 booster support. Winning streaks raise more
                {drive.streak > 0 ? `; yours adds ${drive.streak * 15}%` : ''}
                {drive.ceoBonus ? '; your CEO coach adds +15%' : ''}.
              </>
            ) : (
              'You already held this year’s drive.'
            )}
          </p>
          <div className="action-btn-row">
            <button
              type="button"
              className="btn-primary"
              disabled={!driveReady}
              onClick={() => onHoldDrive('cash')}
            >
              Raise for cash
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!driveReady}
              onClick={() => onHoldDrive('nil')}
            >
              Raise for NIL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PRESS_LABELS = {
  fanMorale: 'Fans',
  boosterSupport: 'Boosters',
  boardConfidence: 'Board',
  mediaReputation: 'Media',
  hotSeat: 'Hot Seat',
};

function describePress(changes: (typeof PRESS_OPTIONS)[number]['good']): string {
  return (Object.entries(changes) as Array<[keyof typeof PRESS_LABELS, number]>)
    .map(([key, amount]) => `${amount > 0 ? '+' : ''}${amount} ${PRESS_LABELS[key]}`)
    .join(', ');
}
