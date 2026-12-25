import { describe, expect, it } from 'vitest';
import { EVENT_TEMPLATES, findFollowUp } from '../src/data/events';
import type { EventContext, EventTemplate } from '../src/data/eventTypes';
import { FOLLOW_UP_EVENTS } from '../src/data/followUpEvents';
import { advanceWeek, createInitialGameState, resolveInboxChoice } from '../src/engine/state';
import type { DecisionChoice, GameState, InboxMessage } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, pendingDecisions, secureCareer } from './helpers';

const ALL_EVENTS = [...EVENT_TEMPLATES, ...FOLLOW_UP_EVENTS];

function choicesOf(event: EventTemplate, context: EventContext): DecisionChoice[] {
  return typeof event.choices === 'function' ? event.choices(context) : event.choices;
}

/** Plays seasons with random answers and returns every decision that arrived. */
function playDecisions(schoolId: string, seasons: number): InboxMessage[] {
  let state = secureCareer(schoolId);
  const arrived = new Map<string, InboxMessage>();
  while (state.history.length < seasons) {
    for (const msg of pendingDecisions(state)) {
      arrived.set(msg.id, msg);
      const choice = msg.choices![Math.floor(Math.random() * msg.choices!.length)];
      state = resolveInboxChoice(state, msg.id, choice.id);
    }
    state.school.stakeholders.boardConfidence = 100;
    state = advanceWeek(state);
  }
  return [...arrived.values()];
}

describe('event list', () => {
  it('has unique ids, and a real event behind every follow-up', () => {
    expect(new Set(ALL_EVENTS.map((event) => event.id)).size).toBe(ALL_EVENTS.length);
    const context = createInitialGameState('cascadia-state');
    const targets = ALL_EVENTS.flatMap((event) => choicesOf(event, context))
      .map((choice) => choice.followUp?.eventId)
      .filter((id): id is string => Boolean(id));
    for (const id of targets) expect(findFollowUp(id), id).toBeDefined();
    expect(new Set(targets)).toEqual(new Set(FOLLOW_UP_EVENTS.map((event) => event.id)));
  });

  it.each(ALL_EVENTS)('$id is a real choice at every school', (event) => {
    for (const id of SCHOOL_IDS) {
      const choices = choicesOf(event, createInitialGameState(id));
      expect(choices.length).toBeGreaterThan(1);

      // Someone who is broke must still have a way to answer
      expect(choices.some((choice) => !choice.minCash)).toBe(true);
      for (const { minCash, effects } of choices) {
        if (minCash) expect(-(effects.cashOnHand ?? 0)).toBe(minCash);
      }

      // Every certain choice needs a downside, unless it gives up something another choice offers
      for (const choice of choices) {
        const others = choices.filter((other) => other !== choice && !other.gamble && !choice.gamble);
        for (const other of others) {
          const keys = Object.keys({ ...choice.effects, ...other.effects }) as Array<
            keyof DecisionChoice['effects']
          >;
          const better = keys.every((key) => {
            const gain = (choice.effects[key] ?? 0) - (other.effects[key] ?? 0);
            return key === 'coachHotSeat' || key === 'annualSalary' ? gain <= 0 : gain >= 0;
          });
          expect(better, `"${choice.label}" beats "${other.label}" at everything`).toBe(false);
        }
      }
    }
  });
});

describe('events during a career', () => {
  it('stay fresh for years', () => {
    for (const id of SCHOOL_IDS) {
      const decisions = playDecisions(id, 6);
      const events = decisions.filter((msg) => msg.eventTemplateId);
      const firstThree = events.filter((msg) => msg.year < 2029 && !msg.followsUp);
      const distinct = new Set(firstThree.map((msg) => msg.eventTemplateId));
      expect(distinct.size / firstThree.length).toBeGreaterThan(0.85);
      expect(new Set(events.map((msg) => msg.eventTemplateId)).size).toBeGreaterThan(24);
    }
  });

  it('never show broken text', () => {
    for (const id of SCHOOL_IDS) {
      const text = JSON.stringify(playDecisions(id, 8));
      expect(text).not.toMatch(/NaN|undefined|\[object|\$-|--/);
    }
  });

  it('all come up sooner or later', () => {
    const seen = new Set<string | undefined>();
    for (let i = 0; i < 24; i++) {
      for (const msg of playDecisions(SCHOOL_IDS[i % SCHOOL_IDS.length], 10)) seen.add(msg.eventTemplateId);
    }
    expect(ALL_EVENTS.map((event) => event.id).filter((id) => !seen.has(id))).toEqual([]);
  });

  it('only fit the season being played', () => {
    const state = createInitialGameState('cascadia-state');
    const streaky = (result: 'W' | 'L'): GameState => ({
      ...state,
      schedule: state.schedule.map((game) =>
        game.week <= 3 ? { ...game, played: true, result } : game
      ),
    });
    const fits = (id: string, context: GameState) =>
      EVENT_TEMPLATES.find((event) => event.id === id)!.when!(context);
    expect(fits('hot-streak-tickets', streaky('W'))).toBe(true);
    expect(fits('hot-streak-tickets', streaky('L'))).toBe(false);
    expect(fits('cold-streak-empty-seats', streaky('L'))).toBe(true);
    expect(fits('midseason-heat', streaky('W'))).toBe(false);
  });
});

describe('follow-ups', () => {
  it('arrive at the next event, once, and name the decision behind them', () => {
    const state = secureCareer('cascadia-state');
    state.followUps = [{ eventId: 'sponsor-trouble', followsUp: 'Name the Field After My Mattresses' }];
    const spring = advanceTo(state, 'spring');
    const arrived = spring.inbox.filter((msg) => msg.eventTemplateId === 'sponsor-trouble');
    expect(arrived).toHaveLength(1);
    expect(arrived[0].followsUp).toBe('Name the Field After My Mattresses');
    expect(spring.followUps).toEqual([]);
  });
});
