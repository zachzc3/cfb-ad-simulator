import { X } from 'lucide-react';
import { AllProjectsLink } from './AllProjectsLink';
import { STARTER_SCHOOLS } from '../data/schools';
import { LoadBackup } from './LoadBackup';
import { computeTeamRating, formatCurrency } from '../engine/state';

const CONFERENCES = STARTER_SCHOOLS.map((school) => school.conference).filter(
  ({ id }, index, all) => all.findIndex((other) => other.id === id) === index,
);

interface NewCareerViewProps {
  onSelectSchool: (schoolId: string) => void;
  onLoadBackup: (text: string) => string | undefined;
  onClose?: () => void;
}

export function NewCareerView({ onSelectSchool, onLoadBackup, onClose }: NewCareerViewProps) {
  return (
    <div className="career-overlay">
      <div className="career-modal">
        <div className="career-head">
          <div>
            <AllProjectsLink />
            <h1 className="page-title">Choose Your Program</h1>
            <p className="page-subtitle">
              Every school comes with its own budget, rival and expectations. Win at a small one and
              bigger programs may call.
            </p>
          </div>
          <LoadBackup onLoad={onLoadBackup} />
          {onClose && (
            <button type="button" className="btn-ghost" onClick={onClose} aria-label="Cancel">
              <X size={16} />
              Cancel
            </button>
          )}
        </div>

        {CONFERENCES.map((conference) => (
          <section key={conference.id}>
            <h2 className="conference-heading">
              {conference.name}
              <span>
                {conference.tier === 'power'
                  ? 'Big budgets, tough schedule'
                  : 'Smaller budgets, room to climb'}
              </span>
            </h2>
            <div className="school-grid">
              {STARTER_SCHOOLS.filter((s) => s.conference.id === conference.id).map((school) => {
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

                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                      onClick={() => onSelectSchool(school.id)}
                    >
                      Take the Job
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
