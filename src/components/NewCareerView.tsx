import { Shuffle, X } from 'lucide-react';
import { useState } from 'react';
import { AllProjectsLink } from './AllProjectsLink';
import { STARTER_SCHOOLS } from '../data/schools';
import { DifficultyNote } from './DifficultyNote';
import { LoadBackup } from './LoadBackup';
import { computeTeamRating, formatCurrency } from '../engine/state';

const CONFERENCES = STARTER_SCHOOLS.map((school) => school.conference).filter(
  ({ id }, index, all) => all.findIndex((other) => other.id === id) === index,
);

type TierFilter = 'all' | 'power' | 'mid-major';

interface NewCareerViewProps {
  onSelectSchool: (schoolId: string) => void;
  onLoadBackup: (text: string) => string | undefined;
  onClose?: () => void;
}

export function NewCareerView({ onSelectSchool, onLoadBackup, onClose }: NewCareerViewProps) {
  const [tier, setTier] = useState<TierFilter>('all');

  const visibleConferences =
    tier === 'all' ? CONFERENCES : CONFERENCES.filter((c) => c.tier === tier);

  const visibleSchools =
    tier === 'all'
      ? STARTER_SCHOOLS
      : STARTER_SCHOOLS.filter((s) => s.conference.tier === tier);

  const handleRandom = () => {
    const picked = visibleSchools[Math.floor(Math.random() * visibleSchools.length)];
    if (picked) onSelectSchool(picked.id);
  };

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
          <div className="action-btn-row">
            <button type="button" className="btn-ghost" onClick={handleRandom}>
              <Shuffle size={14} />
              Random Program
            </button>
            <LoadBackup onLoad={onLoadBackup} />
            {onClose && (
              <button type="button" className="btn-ghost" onClick={onClose} aria-label="Cancel">
                <X size={16} />
                Cancel
              </button>
            )}
          </div>
        </div>

        <div className="career-filter-row">
          <div className="segmented" role="group" aria-label="Filter by conference tier">
            <button
              type="button"
              className={tier === 'all' ? 'active' : ''}
              onClick={() => setTier('all')}
            >
              All ({STARTER_SCHOOLS.length})
            </button>
            <button
              type="button"
              className={tier === 'power' ? 'active' : ''}
              onClick={() => setTier('power')}
            >
              Power Leagues ({STARTER_SCHOOLS.filter((s) => s.conference.tier === 'power').length})
            </button>
            <button
              type="button"
              className={tier === 'mid-major' ? 'active' : ''}
              onClick={() => setTier('mid-major')}
            >
              Mid-Majors ({STARTER_SCHOOLS.filter((s) => s.conference.tier === 'mid-major').length})
            </button>
          </div>
        </div>

        {visibleConferences.map((conference) => (
          <section key={conference.id}>
            <h2 className="conference-heading">
              {conference.name}
              <span>
                {conference.tier === 'power'
                  ? `Power League · ${formatCurrency(conference.annualMediaPayout)}/yr media · Tough schedule`
                  : `Mid-Major · ${formatCurrency(conference.annualMediaPayout)}/yr media · Room to climb`}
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
                      <div
                        className="school-crest lg"
                        style={{
                          background: school.primaryColor,
                          borderColor: school.secondaryColor,
                        }}
                      >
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
                    <DifficultyNote schoolId={school.id} />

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
