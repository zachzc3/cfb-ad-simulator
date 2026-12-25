import { ArrowRight, Compass } from 'lucide-react';
import type { GuideStatus } from '../engine/guide';
import type { OfficeTab } from '../types/game';

interface GuideCardProps {
  status: GuideStatus;
  activeTab: OfficeTab;
  onNavigate: (tab: OfficeTab) => void;
  onRead: (stepId: string) => void;
  onHide: () => void;
}

export function GuideCard({ status, activeTab, onNavigate, onRead, onHide }: GuideCardProps) {
  const { step, number, total } = status;
  const { page } = step;

  return (
    <section className="guide-card" aria-label="First-season guide">
      <div className="guide-head">
        <span className="guide-count">
          <Compass size={14} /> First season &middot; {number} of {total}
        </span>
        <button type="button" className="guide-hide" onClick={onHide}>
          Hide guide
        </button>
      </div>
      <div className="guide-title">{step.title}</div>
      <p className="inbox-body">{step.text}</p>
      {page && activeTab !== page.tab && (
        <button type="button" className="btn-ghost" onClick={() => onNavigate(page.tab)}>
          {page.label}
          <ArrowRight size={14} />
        </button>
      )}
      {page && activeTab === page.tab && !step.done && (
        <button type="button" className="btn-ghost" onClick={() => onRead(step.id)}>
          Got it
        </button>
      )}
    </section>
  );
}
