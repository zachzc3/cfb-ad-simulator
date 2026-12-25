import { describe, expect, it } from 'vitest';
import { STARTER_SCHOOLS } from '../src/data/schools';
import { STAR_SLOTS, computeTeamRating, rosterBonus } from '../src/engine/ratings';
import {
  MAX_TRANSFERS,
  PROGRAM_COUNT,
  RECRUITING_PLANS,
  createRoster,
  fundRecruiting,
  payPlayer,
  planCost,
  projectedRank,
  turnOverRoster,
} from '../src/engine/recruiting';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import { loadGame, saveGame } from '../src/engine/storage';
import type { GameState } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, findMessage, secureCareer } from './helpers';

/** A career at season's end with at least one key player leaving, and money to spend. */
function withPortal(schoolId = 'cascadia-state'): GameState {
  for (let i = 0; i < 50; i++) {
    const state = advanceTo(secureCareer(schoolId), 'coaching-carousel');
    if (state.school.roster!.portal!.leaving.length === 0) continue;
    state.school.financials.nilCollectivePool = 50_000_000;
    return state;
  }
  throw new Error('Nobody ever entered the portal');
}

const portalOf = (state: GameState) => state.school.roster!.portal!;

describe('rosters', () => {
  it('start neutral, so every school begins at its listed rating', () => {
    for (const school of STARTER_SCHOOLS) {
      const state = createInitialGameState(school.id);
      expect(rosterBonus(state.school.roster)).toBe(0);
      expect(computeTeamRating(state.school)).toBe(computeTeamRating(school));
    }
  });

  it.each(SCHOOL_IDS)('at %s stay full and valid for years', (id) => {
    let state = secureCareer(id);
    for (let i = 0; i < 130; i++) {
      state.school.stakeholders.boardConfidence = 90;
      state = advanceWeek(state);
      const { classes, stars } = state.school.roster!;
      expect(stars).toHaveLength(STAR_SLOTS);
      expect(new Set(stars.map((star) => star.id)).size).toBe(STAR_SLOTS);
      for (const { year, impact } of stars) {
        expect(year).toBeGreaterThanOrEqual(1);
        expect(year).toBeLessThanOrEqual(4);
        expect([1, 2, 3, 4]).toContain(impact);
      }
      expect(classes).toHaveLength(4);
      for (const { rank } of classes) {
        expect(rank).toBeGreaterThanOrEqual(1);
        expect(rank).toBeLessThanOrEqual(PROGRAM_COUNT);
      }
    }
  });

  it('are added to older careers without changing the team rating', () => {
    const state = advanceTo(secureCareer('gulf-coastal'), 'regular-season', 6);
    delete state.school.roster;
    saveGame(state, 1);
    const loaded = loadGame(1)!;
    expect(loaded.school.roster).toBeDefined();
    expect(computeTeamRating(loaded.school)).toBe(computeTeamRating(state.school));
    expect(advanceTo(loaded, 'coaching-carousel').school.roster!.portal).toBeDefined();
  });
});

describe('a recruiting push', () => {
  it('costs cash, improves the class, and happens once a year', () => {
    for (const plan of RECRUITING_PLANS) {
      const state = secureCareer('cascadia-state');
      const funded = fundRecruiting(state, plan.id);
      expect(state.school.financials.cashOnHand - funded.school.financials.cashOnHand).toBe(
        planCost(state.school, plan)
      );
      // A small gain may not pass the next school, but never drops a place
      expect(projectedRank(funded.school)).toBeLessThanOrEqual(projectedRank(state.school));
      expect(fundRecruiting(funded, 'all-in')).toBe(funded);
      expect(advanceTo(advanceTo(funded, 'postseason'), 'offseason').school.roster!.plan).toBeUndefined();
    }
  });

  it('raises the quality of the class that signs', () => {
    const averageClass = (plan?: 'extra' | 'all-in') => {
      let total = 0;
      for (let i = 0; i < 300; i++) {
        const { school, history } = closed;
        const next = structuredClone(school);
        next.roster!.plan = plan;
        total += turnOverRoster(next, history[0])!.signing.quality;
      }
      return total / 300;
    };
    const closed = advanceTo(secureCareer('cascadia-state'), 'coaching-carousel');
    expect(averageClass('extra') - averageClass()).toBeCloseTo(1.5, 0);
    expect(averageClass('all-in') - averageClass()).toBeCloseTo(3, 0);
  });

  it('needs the cash', () => {
    const state = secureCareer('cascadia-state');
    state.school.financials.cashOnHand = 0;
    expect(fundRecruiting(state, 'extra')).toBe(state);
  });

  it('pays off more as the class gets older', () => {
    const school = createInitialGameState('cascadia-state').school;
    const bonuses = [0, 1, 2].map((age) => {
      const roster = createRoster(school, 2026);
      roster.classes[age].quality = 6;
      return rosterBonus(roster);
    });
    expect(bonuses[1]).toBeGreaterThan(bonuses[0]);
    expect(bonuses[2]).toBeGreaterThan(bonuses[1]);
  });
});

describe('the transfer portal', () => {
  it('takes players nobody pays, and reports it on signing day', () => {
    const state = withPortal();
    expect(findMessage(state, 'portal-open')).toBeDefined();
    const next = advanceTo(state, 'offseason');
    const ids = next.school.roster!.stars.map((star) => star.id);
    for (const player of portalOf(state).leaving) {
      expect(ids).not.toContain(player.id);
      expect(findMessage(next, 'signing-day')!.body).toContain(player.name);
    }
    expect(next.school.roster!.portal).toBeUndefined();
  });

  it('lets the AD pay a player to stay', () => {
    const state = withPortal();
    const [player] = portalOf(state).leaving;
    const paid = payPlayer(state, 'leaving', player.id);
    expect(state.school.financials.nilCollectivePool - paid.school.financials.nilCollectivePool).toBe(
      player.price
    );
    expect(payPlayer(paid, 'leaving', player.id)).toBe(paid);
    expect(findMessage(advanceTo(paid, 'offseason'), 'signing-day')!.body).not.toContain(
      `Transferred out: ${player.name}`
    );
  });

  it('limits how many transfers can sign', () => {
    let state = withPortal();
    for (const player of portalOf(state).available) state = payPlayer(state, 'available', player.id);
    expect(portalOf(state).signed).toHaveLength(MAX_TRANSFERS);
    const next = advanceTo(state, 'offseason');
    // A transfer good enough for the first group plays, a year older
    const best = [...portalOf(state).signed].sort((a, b) => b.impact - a.impact)[0];
    expect(next.school.roster!.stars.find((star) => star.id === best.id)?.year).toBe(best.year + 1);
  });

  it('turns down offers the NIL pool can’t cover', () => {
    const state = withPortal();
    state.school.financials.nilCollectivePool = 0;
    expect(payPlayer(state, 'leaving', portalOf(state).leaving[0].id)).toBe(state);
  });
});
