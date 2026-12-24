import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { IGNORED_EFFECTS, formatCurrency, isPendingDecision } from '../engine/state';
import type { DecisionEffect, InboxMessage } from '../types/game';

interface InboxViewProps {
  inbox: InboxMessage[];
  cashOnHand: number;
  onResolveChoice: (messageId: string, choiceId: string) => void;
  onMarkRead: (messageId: string) => void;
}

function summarizeEffects(effects: DecisionEffect): string[] {
  const tags: string[] = [];
  if (effects.cashOnHand) {
    tags.push(`${effects.cashOnHand > 0 ? '+' : ''}${formatCurrency(effects.cashOnHand)} Cash`);
  }
  if (effects.nilCollectivePool) {
    tags.push(`${effects.nilCollectivePool > 0 ? '+' : ''}${formatCurrency(effects.nilCollectivePool)} NIL`);
  }
  if (effects.annualSalary) {
    tags.push(`+${formatCurrency(effects.annualSalary)}/yr Salary`);
  }
  if (effects.boardConfidence) tags.push(`${effects.boardConfidence > 0 ? '+' : ''}${effects.boardConfidence} Board`);
  if (effects.boosterSupport) tags.push(`${effects.boosterSupport > 0 ? '+' : ''}${effects.boosterSupport} Boosters`);
  if (effects.fanMorale) tags.push(`${effects.fanMorale > 0 ? '+' : ''}${effects.fanMorale} Fans`);
  if (effects.mediaReputation) tags.push(`${effects.mediaReputation > 0 ? '+' : ''}${effects.mediaReputation} Media`);
  if (effects.complianceStanding) tags.push(`${effects.complianceStanding > 0 ? '+' : ''}${effects.complianceStanding} Compliance`);
  if (effects.coachHotSeat) tags.push(`${effects.coachHotSeat > 0 ? '+' : ''}${effects.coachHotSeat} Hot Seat`);
  if (effects.prestige) tags.push(`${effects.prestige > 0 ? '+' : ''}${effects.prestige} Prestige`);
  if (effects.stadiumGrade) tags.push(`+${effects.stadiumGrade} Stadium`);
  if (effects.trainingFacilityGrade) tags.push(`+${effects.trainingFacilityGrade} Training`);
  return tags;
}

export function InboxView({
  inbox,
  cashOnHand,
  onResolveChoice,
  onMarkRead,
}: InboxViewProps) {
  const [filter, setFilter] = useState<'all' | 'pending'>('all');

  const items =
    filter === 'pending'
      ? inbox.filter((m) => isPendingDecision(m) || !m.read)
      : inbox;

  const pendingDecisions = inbox.filter(isPendingDecision).length;

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1 className="page-title">Inbox &amp; Decisions</h1>
          <p className="page-subtitle">
            {pendingDecisions > 0
              ? `${pendingDecisions} decision${pendingDecisions === 1 ? '' : 's'} waiting for your call.`
              : 'All caught up. Advance the calendar for new events.'}
          </p>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={filter === 'all' ? 'active' : ''}
            onClick={() => setFilter('all')}
          >
            All ({inbox.length})
          </button>
          <button
            type="button"
            className={filter === 'pending' ? 'active' : ''}
            onClick={() => setFilter('pending')}
          >
            Action Needed ({pendingDecisions})
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card" style={{ padding: 28, color: 'var(--text-muted)' }}>
          No messages in this view right now.
        </div>
      ) : (
        <div className="inbox-stack">
          {items.map((msg) => {
            const hasChoices = Boolean(msg.choices && msg.choices.length > 0);
            const isResolved = Boolean(msg.resolvedChoiceId);
            const needsAction = isPendingDecision(msg);

            return (
              <div
                key={msg.id}
                className={`card inbox-card${msg.urgent && !isResolved ? ' urgent' : ''}${needsAction ? ' needs-action' : ''}`}
                onClick={() => {
                  if (!msg.read && !hasChoices) onMarkRead(msg.id);
                }}
              >
                <div className="inbox-card-head">
                  <div>
                    <div className="inbox-meta-line">
                      <span className={`cat-pill cat-${msg.category}`}>{msg.category}</span>
                      <span>
                        {msg.from} &middot; {msg.role}
                      </span>
                    </div>
                    <h2 className="inbox-card-title">{msg.subject}</h2>
                  </div>
                  <div className="inbox-card-right">
                    {needsAction && (
                      <span className="status-chip chip-warn">
                        <AlertTriangle size={12} />{' '}
                        {msg.weeksLeft === undefined
                          ? 'Decision'
                          : msg.weeksLeft === 1
                            ? 'Due this week'
                            : `${msg.weeksLeft} weeks left`}
                      </span>
                    )}
                    {msg.expired && <span className="status-chip chip-danger">Expired</span>}
                    {isResolved && (
                      <span className="status-chip chip-ok">
                        <CheckCircle2 size={12} /> Resolved
                      </span>
                    )}
                    <span className="inbox-date">
                      {msg.year} Wk {msg.week}
                    </span>
                  </div>
                </div>

                <p className="inbox-card-body">{msg.body}</p>

                {needsAction && (
                  <div className="choice-grid">
                    {msg.choices!.map((choice) => {
                      const cantAfford = Boolean(choice.minCash && cashOnHand < choice.minCash);
                      const tags = summarizeEffects(choice.effects);
                      if (choice.coachLeaves) tags.push('Coach leaves');
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          className="choice-btn"
                          disabled={cantAfford}
                          onClick={() => onResolveChoice(msg.id, choice.id)}
                        >
                          <div className="choice-label">{choice.label}</div>
                          <div className="choice-desc">{choice.description}</div>
                          <div className="choice-tags">
                            {tags.map((t) => (
                              <span key={t} className="effect-tag">
                                {t}
                              </span>
                            ))}
                          </div>
                          {cantAfford && (
                            <div className="choice-warning">
                              Need {formatCurrency(choice.minCash!)} cash on hand
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {needsAction && msg.weeksLeft !== undefined && (
                  <div className="ignored-note">
                    If you don&rsquo;t answer:{' '}
                    {[
                      ...summarizeEffects(msg.ifIgnored?.effects ?? IGNORED_EFFECTS[msg.category]),
                      ...(msg.ifIgnored?.coachLeaves ? ['Coach leaves'] : []),
                    ].join(', ')}
                  </div>
                )}

                {msg.resolvedOutcome && (
                  <div className={`resolved-box${msg.expired ? ' expired' : ''}`}>
                    <strong>Outcome:</strong> {msg.resolvedOutcome}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
