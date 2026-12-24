import { ChevronRight, Menu, RefreshCw } from 'lucide-react';
import { formatPhase } from '../engine/state';
import type { GameClock, School } from '../types/game';

interface TopBarProps {
  school: School;
  clock: GameClock;
  /** Name of the postseason game that advancing will play. */
  postseasonGame?: string;
  onAdvanceWeek: () => void;
  onNewCareer: () => void;
  expiringCount: number;
  unreadCount: number;
  menuOpen: boolean;
  onToggleMenu: () => void;
}

export function TopBar({
  school,
  clock,
  postseasonGame,
  onAdvanceWeek,
  onNewCareer,
  expiringCount,
  unreadCount,
  menuOpen,
  onToggleMenu,
}: TopBarProps) {
  const initials = school.name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const advanceLabel =
    clock.phase === 'regular-season'
      ? `Sim Week ${clock.week}`
      : postseasonGame
        ? 'Play Game'
        : 'Advance Week';

  return (
    <header className="topbar">
      <button
        type="button"
        className="btn-ghost menu-toggle"
        aria-label={unreadCount > 0 ? `Menu, ${unreadCount} inbox items` : 'Menu'}
        aria-expanded={menuOpen}
        aria-controls="office-menu"
        onClick={onToggleMenu}
      >
        <Menu size={18} />
        {unreadCount > 0 && <span className="menu-dot" />}
      </button>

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

        <button type="button" className="btn-ghost" onClick={onNewCareer} title="Start a new career" aria-label="New Career">
          <RefreshCw size={14} />
          <span className="btn-text">New Career</span>
        </button>

        <button type="button" className="btn-primary" onClick={onAdvanceWeek} title={postseasonGame}>
          {advanceLabel}
          {expiringCount > 0 && (
            <span className="expiring-tag" title="Unanswered decisions that lapse if you advance">
              {expiringCount} due
            </span>
          )}
          <ChevronRight size={15} />
        </button>
      </div>
    </header>
  );
}
