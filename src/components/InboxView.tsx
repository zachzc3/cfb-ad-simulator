import { AlertTriangle, Check, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { isPendingDecision } from '../engine/state';
import type { InboxMessage } from '../types/game';
import { DecisionChoices } from './DecisionChoices';

interface InboxViewProps {
  inbox: InboxMessage[];
  cashOnHand: number;
  onResolveChoice: (messageId: string, choiceId: string) => void;
  onMarkRead: (messageId: string) => void;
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
            const canMarkRead = !msg.read && !hasChoices;

            return (
              <article
                key={msg.id}
                className={`card inbox-card${msg.urgent && !isResolved ? ' urgent' : ''}${needsAction ? ' needs-action' : ''}`}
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
                    {canMarkRead && (
                      <button
                        type="button"
                        className="btn-ghost btn-xs"
                        onClick={() => onMarkRead(msg.id)}
                      >
                        <Check size={12} /> Mark read
                      </button>
                    )}
                    <span className="inbox-date">
                      {msg.year} Wk {msg.week}
                    </span>
                  </div>
                </div>

                {msg.followsUp && (
                  <p className="inbox-follow-up">Because of your earlier decision: {msg.followsUp}</p>
                )}
                <p className="inbox-card-body">{msg.body}</p>

                {needsAction && (
                  <DecisionChoices
                    msg={msg}
                    cashOnHand={cashOnHand}
                    onResolveChoice={onResolveChoice}
                  />
                )}

                {msg.resolvedOutcome && (
                  <div className={`resolved-box${msg.expired ? ' expired' : ''}`}>
                    <strong>Outcome:</strong> {msg.resolvedOutcome}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
