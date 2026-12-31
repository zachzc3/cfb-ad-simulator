import { ArrowRight, X } from 'lucide-react';
import type { FeedbackNotice } from '../engine/feedback';
import type { OfficeTab } from '../types/game';

interface FeedbackBannerProps {
  notice: FeedbackNotice;
  activeTab: OfficeTab;
  onNavigate: (tab: OfficeTab) => void;
  onDismiss: () => void;
}

export function FeedbackBanner({ notice, activeTab, onNavigate, onDismiss }: FeedbackBannerProps) {
  return (
    <section
      className={`feedback-banner tone-${notice.tone}`}
      role="status"
      aria-live="polite"
      aria-label="Latest update"
    >
      <div className="feedback-main">
        <div className="feedback-title">{notice.title}</div>
        {notice.detail && <div className="feedback-detail">{notice.detail}</div>}
        {notice.deltas.length > 0 && (
          <div className="feedback-deltas">
            {notice.deltas.map((delta) => (
              <span key={`${delta.label}-${delta.value}`} className={`delta-chip ${delta.tone}`}>
                {delta.label} {delta.value}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="feedback-actions">
        {notice.actionTab && notice.actionTab !== activeTab && notice.actionLabel && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              onNavigate(notice.actionTab!);
              onDismiss();
            }}
          >
            {notice.actionLabel}
            <ArrowRight size={13} />
          </button>
        )}
        <button
          type="button"
          className="feedback-close"
          onClick={onDismiss}
          aria-label="Dismiss update"
        >
          <X size={15} />
        </button>
      </div>
    </section>
  );
}
