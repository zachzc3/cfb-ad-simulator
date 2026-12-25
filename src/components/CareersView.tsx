import { X } from 'lucide-react';
import { useState } from 'react';
import { formatPhase } from '../engine/state';
import type { SlotContents, SlotId } from '../engine/storage';

interface CareersViewProps {
  slots: Array<{ id: SlotId; contents: SlotContents }>;
  /** The slot being played, if any. */
  activeSlot?: SlotId;
  onContinue: (slot: SlotId) => void;
  onStart: (slot: SlotId) => void;
  onDelete: (slot: SlotId) => void;
  onClose?: () => void;
}

export function CareersView({
  slots,
  activeSlot,
  onContinue,
  onStart,
  onDelete,
  onClose,
}: CareersViewProps) {
  const [confirming, setConfirming] = useState<SlotId | null>(null);
  const full = slots.every(({ contents }) => contents.status !== 'empty');

  return (
    <div className="career-overlay">
      <div className="career-modal" role="dialog" aria-modal="true" aria-labelledby="careers-title">
        <div className="career-head">
          <div>
            <h1 id="careers-title" className="page-title">
              Your Careers
            </h1>
            <p className="page-subtitle">
              {full
                ? 'All three slots are full. Delete a career to start another.'
                : 'Careers save as you play, in this browser only.'}
            </p>
          </div>
          {onClose && (
            <button type="button" className="btn-ghost" onClick={onClose}>
              <X size={16} />
              Close
            </button>
          )}
        </div>

        <div className="school-grid">
          {slots.map(({ id, contents }) => (
            <section key={id} className="school-card" aria-label={`Slot ${id}`}>
              <div className="slot-head">
                <span className="school-archetype">Slot {id}</span>
                {id === activeSlot && <span className="status-chip chip-ok">Playing now</span>}
              </div>

              {contents.status === 'career' && (
                <>
                  <div className="slot-name" style={{ borderColor: contents.career.color }}>
                    {contents.career.schoolName}
                  </div>
                  <div className="school-meta">
                    {contents.career.clock.year} &middot;{' '}
                    {contents.career.fired
                      ? 'Fired'
                      : `${formatPhase(contents.career.clock.phase)}, Week ${contents.career.clock.week}`}
                  </div>
                  <div className="school-meta">
                    Career record: {contents.career.wins}-{contents.career.losses}
                  </div>
                  <div className="school-meta">Legacy score: {contents.career.legacyScore}</div>
                </>
              )}
              {contents.status === 'empty' && <p className="school-tagline">Empty</p>}
              {contents.status === 'unreadable' && (
                <p className="school-tagline">
                  This save can&rsquo;t be opened. It is kept until you delete it.
                </p>
              )}

              {confirming === id ? (
                <div className="confirm-box" role="alert">
                  <p>Delete this career for good?</p>
                  <div className="action-btn-row">
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => {
                        setConfirming(null);
                        onDelete(id);
                      }}
                    >
                      Delete career
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      autoFocus
                      onClick={() => setConfirming(null)}
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <div className="action-btn-row slot-actions">
                  {contents.status === 'empty' && (
                    <button type="button" className="btn-primary" onClick={() => onStart(id)}>
                      New career
                    </button>
                  )}
                  {contents.status === 'career' && (
                    <button type="button" className="btn-primary" onClick={() => onContinue(id)}>
                      {id === activeSlot ? 'Keep playing' : 'Continue'}
                    </button>
                  )}
                  {contents.status !== 'empty' && (
                    <button type="button" className="btn-ghost" onClick={() => setConfirming(id)}>
                      Delete
                    </button>
                  )}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
