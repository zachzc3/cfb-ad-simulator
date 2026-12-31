import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { isPendingDecision } from '../engine/state';
import type { InboxMessage } from '../types/game';
import { DecisionChoices } from './DecisionChoices';

interface InboxViewProps {
  inbox: InboxMessage[];
  cashOnHand: number;
  onResolveChoice: (messageId: string, choiceId: string) => void;
}

/** Older messages listed before the player asks for more. */
const EARLIER_SHOWN = 10;

export function InboxView({ inbox, cashOnHand, onResolveChoice }: InboxViewProps) {
  /** Decisions made on this visit, which stay put so their outcome can be read. */
  const [answered, setAnswered] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);

  const isDecision = (msg: InboxMessage) => isPendingDecision(msg) || answered.includes(msg.id);
  const decisions = inbox.filter(isDecision);
  const news = inbox.filter((msg) => !isDecision(msg) && !msg.read);
  const earlier = inbox.filter((msg) => !isDecision(msg) && msg.read);
  const pending = inbox.filter(isPendingDecision).length;

  const handleResolve = (messageId: string, choiceId: string) => {
    setAnswered((ids) => [...ids, messageId]);
    onResolveChoice(messageId, choiceId);
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Inbox &amp; Decisions</h1>
        <p className="page-subtitle">
          {pending > 0
            ? `${pending} decision${pending === 1 ? '' : 's'} waiting for your call.`
            : 'All caught up. Advance the calendar for new events.'}
        </p>
      </div>

      {decisions.length + news.length > 0 && (
        <div className="inbox-stack">
          {[...decisions, ...news].map((msg) => (
            <article
              key={msg.id}
              className={`card inbox-card${msg.urgent && !msg.resolvedChoiceId ? ' urgent' : ''}${isPendingDecision(msg) ? ' needs-action' : ''}`}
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
                  <StatusChip msg={msg} />
                  <span className="inbox-date">
                    {msg.year} Wk {msg.week}
                  </span>
                </div>
              </div>
              <MessageText msg={msg} />
              {isPendingDecision(msg) && (
                <DecisionChoices
                  msg={msg}
                  cashOnHand={cashOnHand}
                  onResolveChoice={handleResolve}
                />
              )}
              <Outcome msg={msg} />
            </article>
          ))}
        </div>
      )}

      {earlier.length > 0 && (
        <section className="card inbox-earlier" aria-label="Earlier messages">
          <h2 className="card-title">Earlier</h2>
          {(showAll ? earlier : earlier.slice(0, EARLIER_SHOWN)).map((msg) => (
            <details key={msg.id}>
              <summary>
                <span className="inbox-earlier-subject">{msg.subject}</span>
                {msg.expired && <span className="status-chip chip-danger">Missed</span>}
                <span className="inbox-date">
                  {msg.year} Wk {msg.week}
                </span>
              </summary>
              <MessageText msg={msg} />
              <Outcome msg={msg} />
            </details>
          ))}
          {!showAll && earlier.length > EARLIER_SHOWN && (
            <button type="button" className="btn-ghost" onClick={() => setShowAll(true)}>
              Show {earlier.length - EARLIER_SHOWN} older
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function StatusChip({ msg }: { msg: InboxMessage }) {
  if (isPendingDecision(msg)) {
    return (
      <span className="status-chip chip-warn">
        <AlertTriangle size={12} />{' '}
        {msg.weeksLeft === undefined
          ? 'Decision'
          : msg.weeksLeft === 1
            ? 'Due this week'
            : `${msg.weeksLeft} weeks left`}
      </span>
    );
  }
  if (!msg.resolvedChoiceId) return null;
  return (
    <span className="status-chip chip-ok">
      <CheckCircle2 size={12} /> Resolved
    </span>
  );
}

function MessageText({ msg }: { msg: InboxMessage }) {
  return (
    <>
      {msg.followsUp && (
        <p className="inbox-follow-up">Because of your earlier decision: {msg.followsUp}</p>
      )}
      <p className="inbox-card-body">{msg.body}</p>
    </>
  );
}

function Outcome({ msg }: { msg: InboxMessage }) {
  if (!msg.resolvedOutcome) return null;
  return (
    <div className={`resolved-box${msg.expired ? ' expired' : ''}`}>
      <strong>Outcome:</strong> {msg.resolvedOutcome}
    </div>
  );
}
