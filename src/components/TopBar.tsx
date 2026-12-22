import { ChevronRight, RefreshCw } from 'lucide-react';
import { formatPhase } from '../engine/state';
import type { GameClock, School } from '../types/game';

interface TopBarProps {
  school: School;
  clock: GameClock;
  onAdvanceWeek: () => void;
  onNewCareer: () => void;
}

export function TopBar({ school, clock, onAdvanceWeek, onNewCareer }: TopBarProps) {
  const initials = school.name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const advanceLabel =
    clock.phase === 'regular-season' ? `Sim Week ${clock.week}` : 'Advance Week';

  return (
    <header className="topbar">
      <div className="school-pill">
        <div className="school-crest" style={{ background: school.primaryColor }}>
          {initials}
        </div>
        <div>
          <div className="school-name">
            {school.name} {school.mascot}
          </div>
          <div className="school-meta">
            {school.conference.shortName} &middot; {school.location} &middot; Prestige{' '}
            {school.prestige}
          </div>
        </div>
      </div>

      <div className="topbar-controls">
        <div className="clock-pill">
          <strong>{clock.year}</strong>
          <span>{formatPhase(clock.phase)}</span>
          <span>&middot;</span>
          <span>Week {clock.week}</span>
        </div>

        <button type="button" className="btn-ghost" onClick={onNewCareer} title="Start a new career">
          <RefreshCw size={14} />
          New Career
        </button>

        <button type="button" className="btn-primary" onClick={onAdvanceWeek}>
          {advanceLabel}
          <ChevronRight size={15} />
        </button>
      </div>
    </header>
  );
}
