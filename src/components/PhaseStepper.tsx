import { PHASES } from '../engine/state';
import type { GameClock, SeasonPhase } from '../types/game';

const SHORT_PHASE_LABELS: Record<SeasonPhase, string> = {
  offseason: 'Offseason',
  spring: 'Spring',
  preseason: 'Preseason',
  'regular-season': 'Regular Season',
  postseason: 'Postseason',
  'coaching-carousel': 'Carousel',
};

export function PhaseStepper({ clock }: { clock: GameClock }) {
  const currentIdx = PHASES.indexOf(clock.phase);

  return (
    <nav className="phase-stepper" aria-label="Season calendar phases">
      {PHASES.map((phase, idx) => {
        const stateClass =
          idx < currentIdx ? 'done' : idx === currentIdx ? 'active' : 'upcoming';
        return (
          <div
            key={phase}
            className={`phase-step ${stateClass}`}
            aria-current={idx === currentIdx ? 'step' : undefined}
          >
            <span className="phase-dot" />
            <span>{SHORT_PHASE_LABELS[phase]}</span>
          </div>
        );
      })}
    </nav>
  );
}
