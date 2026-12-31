import { STARTER_SCHOOLS } from '../data/schools';
import { computeTeamRating, formatCurrency } from '../engine/state';
import { DifficultyNote } from './DifficultyNote';
import type { Legacy } from '../engine/legacy';
import type { Firing } from '../types/game';

interface FiredViewProps {
  firing: Firing;
  legacy: Legacy;
  onAcceptOffer: (schoolId: string) => void;
  onNewCareer: () => void;
  onOpenCareers: () => void;
}

export function FiredView({
  firing,
  legacy,
  onAcceptOffer,
  onNewCareer,
  onOpenCareers,
}: FiredViewProps) {
  const offers = STARTER_SCHOOLS.filter((s) => firing.offerSchoolIds.includes(s.id));

  return (
    <div className="career-overlay">
      <div className="career-modal" role="dialog" aria-modal="true" aria-labelledby="fired-title">
        <div className="career-head">
          <div>
            <h1 id="fired-title" className="page-title">
              {firing.schoolName} Fired You
            </h1>
            <p className="page-subtitle">
              The Board gave you a final notice, and a {firing.wins}-{firing.losses} season in{' '}
              {firing.year} wasn&rsquo;t enough.{' '}
              {offers.length > 0
                ? 'Smaller programs still want you. Your career record comes with you.'
                : 'No other program is calling. This career is over.'}
            </p>
            <p className="page-subtitle">
              Legacy score: <strong>{legacy.score}</strong> ({legacy.rank})
            </p>
          </div>
        </div>

        {offers.length > 0 && (
          <div className="school-grid">
            {offers.map((school) => (
              <div key={school.id} className="school-card">
                <div className="school-archetype">{school.archetype}</div>
                <div className="school-card-name">
                  {school.name} {school.mascot}
                </div>
                <p className="school-tagline" style={{ marginTop: 8 }}>
                  {school.tagline}
                </p>
                <DifficultyNote schoolId={school.id} />
                <div className="school-stats">
                  <div>
                    <span>Team OVR</span>
                    <strong>{computeTeamRating(school)}</strong>
                  </div>
                  <div>
                    <span>Cash</span>
                    <strong>{formatCurrency(school.financials.cashOnHand)}</strong>
                  </div>
                  <div>
                    <span>Win Target</span>
                    <strong>{school.expectationWins} W</strong>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center', marginTop: 14 }}
                  onClick={() => onAcceptOffer(school.id)}
                >
                  Accept Offer
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="action-btn-row" style={{ marginTop: 18 }}>
          <button
            type="button"
            className={offers.length > 0 ? 'btn-ghost' : 'btn-primary'}
            onClick={onNewCareer}
          >
            Start a New Career
          </button>
          <button type="button" className="btn-ghost" onClick={onOpenCareers}>
            Your Careers
          </button>
        </div>
      </div>
    </div>
  );
}
