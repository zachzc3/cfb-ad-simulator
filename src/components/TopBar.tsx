import { ChevronRight, FastForward, FolderOpen, Menu } from 'lucide-react';
import { formatPhase } from '../engine/state';
import type { GameClock, School } from '../types/game';

interface TopBarProps {
  school: School;
  clock: GameClock;
  /** Name of the postseason game that advancing will play. */
  postseasonGame?: string;
  onAdvanceWeek: () => void;
  onFastForward: () => void;
  onOpenCareers: () => void;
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
  onFastForward,
  onOpenCareers,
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

  const showFastForward = clock.phase !== 'postseason';
  const fastForwardLabel = clock.phase === 'regular-season' ? 'Sim 4 Wks' : 'Next Phase';
  const fastForwardTitle =
    expiringCount > 0
      ? 'Answer expiring inbox decisions first'
      : clock.phase === 'regular-season'
        ? 'Sim up to 4 weeks, pausing for new/expiring decisions or rivalry week'
        : 'Advance to the next phase, pausing for any new or expiring decision';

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
        <div
          className="school-crest"
          style={{ background: school.primaryColor, borderColor: school.secondaryColor }}
        >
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

        <button
          type="button"
          className="btn-ghost"
          onClick={onOpenCareers}
          title="Switch or start a career"
          aria-label="Careers"
        >
          <FolderOpen size={14} />
          <span className="btn-text">Careers</span>
        </button>

        {showFastForward && (
          <button
            type="button"
            className="btn-ghost fast-forward-btn"
            disabled={expiringCount > 0}
            onClick={onFastForward}
            title={fastForwardTitle}
            aria-label={fastForwardLabel}
          >
            <FastForward size={14} />
            <span className="btn-text">{fastForwardLabel}</span>
          </button>
        )}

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
