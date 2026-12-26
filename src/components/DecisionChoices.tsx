import { IGNORED_EFFECTS, formatCurrency } from '../engine/state';
import type { DecisionChoice, DecisionEffect, InboxMessage } from '../types/game';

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

function EffectTags({ effects, extra = [] }: { effects: DecisionEffect; extra?: string[] }) {
  return (
    <div className="choice-tags">
      {[...summarizeEffects(effects), ...extra].map((tag) => (
        <span key={tag} className="effect-tag">
          {tag}
        </span>
      ))}
    </div>
  );
}

function ChoiceEffects({ choice }: { choice: DecisionChoice }) {
  const extra = [
    ...(choice.coachLeaves ? ['Coach leaves'] : []),
    ...(choice.takeJob ? ['New school'] : []),
  ];
  if (choice.rivalryPlan?.kind === 'bet') {
    return (
      <>
        <div className="choice-odds">If we win</div>
        <EffectTags effects={choice.rivalryPlan.ifWon} />
        <div className="choice-odds">If we lose</div>
        <EffectTags effects={choice.rivalryPlan.ifLost} />
      </>
    );
  }
  if (!choice.gamble) return <EffectTags effects={choice.effects} extra={extra} />;
  return (
    <>
      <div className="choice-odds">{choice.gamble.winChance}% chance to win</div>
      <EffectTags effects={choice.effects} extra={extra} />
      <div className="choice-odds">{100 - choice.gamble.winChance}% chance to lose</div>
      <EffectTags effects={choice.gamble.loseEffects} />
    </>
  );
}

interface DecisionChoicesProps {
  msg: InboxMessage;
  cashOnHand: number;
  onResolveChoice: (messageId: string, choiceId: string) => void;
}

export function DecisionChoices({ msg, cashOnHand, onResolveChoice }: DecisionChoicesProps) {
  const ignored = [
    ...summarizeEffects(msg.ifIgnored?.effects ?? IGNORED_EFFECTS[msg.category]),
    ...(msg.ifIgnored?.coachLeaves ? ['Coach leaves'] : []),
  ];

  return (
    <>
      <div className="choice-grid">
        {msg.choices?.map((choice) => {
          const cantAfford = Boolean(choice.minCash && cashOnHand < choice.minCash);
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
              <ChoiceEffects choice={choice} />
              {cantAfford && (
                <div className="choice-warning">
                  Need {formatCurrency(choice.minCash!)} cash on hand
                </div>
              )}
            </button>
          );
        })}
      </div>
      {msg.weeksLeft !== undefined && (
        <div className="ignored-note">If you don&rsquo;t answer: {ignored.join(', ')}</div>
      )}
    </>
  );
}
