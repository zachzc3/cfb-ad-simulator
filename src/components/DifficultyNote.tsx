import { DIFFICULTY, DIFFICULTY_LABELS } from '../data/difficulty';

const CHIPS = { easier: 'chip-ok', fair: 'chip-warn', hard: 'chip-danger' };

export function DifficultyNote({ schoolId }: { schoolId: string }) {
  const { level, reason } = DIFFICULTY[schoolId];
  return (
    <p className="difficulty-note">
      <span className={`status-chip ${CHIPS[level]}`}>{DIFFICULTY_LABELS[level]}</span> {reason}
    </p>
  );
}
