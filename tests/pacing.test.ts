import { describe, expect, it } from 'vitest';
import {
  advanceToNextEvent,
  advanceWeek,
  isPendingDecision,
  markNewsRead,
  resolveInboxChoice,
} from '../src/engine/state';
import { summarizeAdvance } from '../src/engine/feedback';
import { describeAwards } from '../src/engine/stats';
import type { GameState, InboxMessage } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, pendingDecisions, secureCareer } from './helpers';

const answerAll = (start: GameState): GameState =>
  pendingDecisions(start).reduce((state, msg) => {
    const choice = msg.choices!.find(({ minCash, takeJob }) => !minCash && !takeJob);
    return choice ? resolveInboxChoice(state, msg.id, choice.id) : state;
  }, start);

/** One season, with every step's new messages. */
function playSeason(id: string): Array<{ state: GameState; arrived: InboxMessage[] }> {
  let state = secureCareer(id);
  const steps = [];
  while (state.clock.year === 2026) {
    const known = new Set(state.inbox.map((msg) => msg.id));
    state = advanceWeek(answerAll(state));
    steps.push({ state, arrived: state.inbox.filter((msg) => !known.has(msg.id)) });
  }
  return steps;
}

describe('a season', () => {
  it.each(SCHOOL_IDS)('at %s never asks for more than it needs to', (id) => {
    for (let i = 0; i < 4; i++) {
      const steps = playSeason(id);
      const inSeason = steps.filter(({ state }) => state.clock.phase === 'regular-season');
      const askedIn = inSeason
        .filter(({ arrived }) => arrived.some(({ choices }) => choices))
        .map(({ state }) => state.clock.week);
      expect(askedIn).toEqual([1, 6, 12]);

      const arrived = steps.flatMap((step) => step.arrived);
      expect(arrived.filter(({ choices }) => choices).length).toBeLessThanOrEqual(10);
      for (const { subject } of arrived) {
        expect(subject).not.toMatch(/Championship Is Set|No Bowl|Season Awards/);
      }
    }
  });

  it('brings no random event when players or the coach may be leaving', () => {
    let busy = 0;
    let quiet = 0;
    for (let i = 0; i < 5; i++) {
      for (const id of SCHOOL_IDS) {
        const { arrived } = playSeason(id).find(
          ({ state }) => state.clock.phase === 'coaching-carousel'
        )!;
        const isBusy = arrived.some((msg) =>
          /^(portal-open|contract-ending|coach-retired|coach-offer|job-offer|investigation)-/.test(msg.id)
        );
        const events = arrived.filter((msg) => msg.eventTemplateId).length;
        expect(events).toBe(isBusy ? 0 : 1);
        if (isBusy) busy += 1;
        else quiet += 1;
      }
    }
    expect(busy).toBeGreaterThan(0);
    expect(quiet).toBeGreaterThan(0);
  });

  it('is summed up in one review', () => {
    for (const id of SCHOOL_IDS) {
      const state = advanceTo(secureCareer(id), 'coaching-carousel');
      const [season] = state.history;
      const reviews = state.inbox.filter((msg) => msg.id.startsWith('season-recap-'));
      expect(reviews).toHaveLength(1);
      const lines = reviews[0].body.split('\n');
      expect(lines).toContain(`Postseason: ${season.postseasonResult}.`);
      expect(lines).toContain(`Awards: ${describeAwards(season.awards!)}.`);
      expect(reviews[0].body).not.toMatch(/undefined|\n\n/);
    }
  });
});

describe('awards in words', () => {
  it('name each player once', () => {
    const award = { name: 'Sam Boone', position: 'Safety', line: '90 tackles' };
    expect(
      describeAwards([
        { ...award, kind: 'all-american' },
        { ...award, name: 'Cole Tran', kind: 'all-conference' },
        { ...award, kind: 'mvp' },
      ])
    ).toBe(
      'Sam Boone, safety, All-American and Team MVP (90 tackles); Cole Tran, safety, All-Conference (90 tackles)'
    );
  });
});

describe('skipping ahead', () => {
  it('never lets a decision lapse or go by unseen', () => {
    for (const id of SCHOOL_IDS) {
      let state = secureCareer(id);
      for (let i = 0; i < 25 && state.clock.year === 2026; i++) {
        const before = new Set(state.inbox.map((msg) => msg.id));
        const next = advanceToNextEvent(answerAll(state)).state;
        for (const msg of next.inbox.filter(({ id: key }) => !before.has(key))) {
          expect(msg.expired).toBeFalsy();
          if (msg.choices) expect(isPendingDecision(msg)).toBe(true);
        }
        state = next;
      }
      expect(state.clock.year).toBe(2027);
    }
  });

  it('stops three times in the regular season', () => {
    let state = advanceTo(secureCareer('cascadia-state'), 'regular-season');
    const stops: number[] = [];
    while (state.clock.phase === 'regular-season') {
      stops.push(state.clock.week);
      state = advanceToNextEvent(answerAll(state)).state;
    }
    expect(stops).toEqual([1, 6, 12]);
  });
});

describe('moving on from the inbox', () => {
  it('marks news as read but keeps open decisions', () => {
    const state = advanceTo(secureCareer('peachtree-u'), 'offseason', 2);
    const open = pendingDecisions(state);
    const next = markNewsRead(state);
    expect(next.inbox.filter((msg) => !msg.read)).toEqual(open);
    expect(open.length).toBeGreaterThan(0);
    expect(markNewsRead(next)).toBe(next);
  });
});

describe('the update banner', () => {
  it('does not celebrate missing a bowl', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'postseason');
    const next = structuredClone(state);
    next.postseason!.result = 'No bowl';
    expect(summarizeAdvance(state, next).tone).toBe('loss');
    next.postseason!.result = 'Won Copper Canyon Bowl';
    expect(summarizeAdvance(state, next).tone).toBe('win');
  });
});
