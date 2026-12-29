import { Building2, DollarSign } from 'lucide-react';
import { useState } from 'react';
import { FACILITY_PROJECTS, type FacilityProject } from '../data/operations';
import { formatCurrency } from '../engine/state';
import type { GameState } from '../types/game';

interface FacilitiesViewProps {
  state: GameState;
  onUpgradeFacility: (project: FacilityProject) => void;
}

export function FacilitiesView({ state, onUpgradeFacility }: FacilitiesViewProps) {
  const [confirmProjectId, setConfirmProjectId] = useState<string | null>(null);
  const { facilities, financials } = state.school;

  const grades = [
    {
      label: `${facilities.stadiumName} (Cap: ${facilities.stadiumCapacity.toLocaleString()})`,
      note: 'Counts toward Team Rating',
      value: facilities.stadiumGrade,
    },
    {
      label: 'Training Facility',
      note: 'Counts toward Team Rating',
      value: facilities.trainingFacilityGrade,
    },
    {
      label: 'Locker Rooms',
      note: 'Counts toward Team Rating',
      value: facilities.lockerRoomGrade,
    },
    {
      label: 'Academic Center',
      note: 'Boosts Board & Compliance',
      value: facilities.academicCenterGrade,
    },
  ];

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Facilities &amp; Stadium</h1>
          <p className="page-subtitle">
            Invest cash reserves into capital projects. Stadium, Training, and Locker Rooms lift
            Team Rating; the Academic Center boosts Board confidence and Compliance.
          </p>
        </div>
        <div className="status-chip chip-info">
          <DollarSign size={12} /> Cash: {formatCurrency(financials.cashOnHand)}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-title">
          <span>Current Facility Grades</span>
          <Building2 size={15} />
        </div>
        <div className="meter-list">
          {grades.map((g) => (
            <div key={g.label}>
              <div className="meter-row-head">
                <span>
                  {g.label} <span className="text-muted">&middot; {g.note}</span>
                </span>
                <strong>{g.value} / 100</strong>
              </div>
              <div className="meter-track">
                <div
                  className="meter-fill"
                  style={{
                    width: `${g.value}%`,
                    background:
                      g.value >= 80
                        ? 'var(--accent)'
                        : g.value >= 60
                          ? 'var(--warning)'
                          : 'var(--danger)',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="school-grid">
        {FACILITY_PROJECTS.map((project) => {
          const current = facilities[project.key];
          const maxed = current >= 100;
          const canAfford = financials.cashOnHand >= project.cost;
          const isAcademic = project.key === 'academicCenterGrade';
          const isConfirming = confirmProjectId === project.id;

          return (
            <div key={project.id} className="school-card">
              <div className="school-archetype">Capital Project</div>
              <div className="school-card-name" style={{ marginTop: 2, marginBottom: 6 }}>
                {project.label}
              </div>
              <p className="school-tagline">{project.description}</p>

              <div className="choice-tags" style={{ marginBottom: 12 }}>
                <span className="effect-tag">+{project.boost} Grade</span>
                <span className="effect-tag">+5 Fans</span>
                {project.capacityBoost && (
                  <span className="effect-tag">+{project.capacityBoost.toLocaleString()} Seats</span>
                )}
                {project.revenueBoost && (
                  <span className="effect-tag">+{formatCurrency(project.revenueBoost)}/yr Rev</span>
                )}
                {project.prestigeBoost && (
                  <span className="effect-tag">+{project.prestigeBoost} Prestige</span>
                )}
                {isAcademic && (
                  <>
                    <span className="effect-tag">+6 Board</span>
                    <span className="effect-tag">+4 Compliance</span>
                  </>
                )}
              </div>

              {isConfirming ? (
                <div className="confirm-box" role="alert">
                  <p>
                    Spend <strong>{formatCurrency(project.cost)}</strong> on {project.label}? Cash
                    after build:{' '}
                    <strong>{formatCurrency(financials.cashOnHand - project.cost)}</strong>.
                  </p>
                  <div className="action-btn-row">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setConfirmProjectId(null);
                        onUpgradeFacility(project);
                      }}
                    >
                      Confirm build
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setConfirmProjectId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled={maxed || !canAfford}
                  onClick={() => setConfirmProjectId(project.id)}
                >
                  {maxed
                    ? 'Maxed Out'
                    : canAfford
                      ? `Build (${formatCurrency(project.cost)})`
                      : `Need ${formatCurrency(project.cost)}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
