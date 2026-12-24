import { X } from 'lucide-react';
import { useState } from 'react';
import { STARTER_SCHOOLS } from '../data/schools';
import { computeTeamRating, formatCurrency } from '../engine/state';

interface NewCareerViewProps {
  onSelectSchool: (schoolId: string) => void;
  onClose?: () => void;
  /** Describes the career in progress that a new one would erase. */
  replacing?: string;
}

export function NewCareerView({ onSelectSchool, onClose, replacing }: NewCareerViewProps) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  return (
    <div className="career-overlay">
      <div className="career-modal">
        <div className="career-head">
          <div>
            <h1 className="page-title">Choose Your Program</h1>
            <p className="page-subtitle">
              Every school comes with a different budget, roster ceiling, and level of booster patience.
            </p>
          </div>
          {onClose && (
            <button type="button" className="btn-ghost" onClick={onClose} aria-label="Cancel">
              <X size={16} />
              Cancel
            </button>
          )}
        </div>

        <div className="school-grid">
          {STARTER_SCHOOLS.map((school) => {
            const initials = school.name
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <div key={school.id} className="school-card">
                <div className="school-card-top">
                  <div className="school-crest lg" style={{ background: school.primaryColor }}>
                    {initials}
                  </div>
                  <div>
                    <div className="school-archetype">{school.archetype}</div>
                    <div className="school-card-name">
                      {school.name} {school.mascot}
                    </div>
                    <div className="school-meta">
                      {school.location} &middot; {school.conference.shortName}
                    </div>
                  </div>
                </div>

                <p className="school-tagline">{school.tagline}</p>

                <div className="school-stats">
                  <div>
                    <span>Team OVR</span>
                    <strong>{computeTeamRating(school)}</strong>
                  </div>
                  <div>
                    <span>Prestige</span>
                    <strong>{school.prestige}</strong>
                  </div>
                  <div>
                    <span>Cash</span>
                    <strong>{formatCurrency(school.financials.cashOnHand)}</strong>
                  </div>
                  <div>
                    <span>NIL Pool</span>
                    <strong>{formatCurrency(school.financials.nilCollectivePool)}</strong>
                  </div>
                  <div>
                    <span>Win Target</span>
                    <strong>{school.expectationWins} W</strong>
                  </div>
                  <div>
                    <span>Coach Seat</span>
                    <strong>{school.headCoach.hotSeat}%</strong>
                  </div>
                </div>

                {confirmingId === school.id ? (
                  <div className="confirm-box" role="alert">
                    <p>This permanently erases your current career ({replacing}).</p>
                    <div className="action-btn-row">
                      <button
                        type="button"
                        className="btn-danger"
                        onClick={() => onSelectSchool(school.id)}
                      >
                        Erase and start
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        autoFocus
                        onClick={onClose}
                      >
                        Keep playing
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                    onClick={() =>
                      replacing ? setConfirmingId(school.id) : onSelectSchool(school.id)
                    }
                  >
                    Take the Job
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
