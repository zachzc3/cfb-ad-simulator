import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { fundraisingEstimate, pressRisk } from '../src/engine/boosters';
import { COACH_PERKS, developCoach } from '../src/engine/coaches';
import { summarizeAction, summarizeAdvance } from '../src/engine/feedback';
import { buildNationalRankings, getConferenceDirectory } from '../src/engine/league';
import {
  NIL_RATING_CAP_DOLLARS,
  calculateWinProbability,
  describeRatingBreakdown,
} from '../src/engine/ratings';
import {
  advanceToNextEvent,
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
} from '../src/engine/state';
import { saveGame } from '../src/engine/storage';
import { advanceTo, secureCareer } from './helpers';

describe('coach archetype perks', () => {
  it('defines visible perk copy for every archetype', () => {
    for (const archetype of ['Recruiter', 'Tactician', 'Motivator', 'CEO', 'Rising Star'] as const) {
      expect(COACH_PERKS[archetype].badge).toBeTruthy();
      expect(COACH_PERKS[archetype].detail).toBeTruthy();
    }
  });

  it('gives Tactician coaches a game-day win probability edge', () => {
    const base = createInitialGameState('cascadia-state').school;
    const recruiter = { ...base, headCoach: { ...base.headCoach, archetype: 'Recruiter' as const } };
    const tactician = { ...base, headCoach: { ...base.headCoach, archetype: 'Tactician' as const } };
    expect(calculateWinProbability(tactician, 75, true)).toBeGreaterThan(
      calculateWinProbability(recruiter, 75, true)
    );
  });

  it('gives CEO coaches higher fundraising proceeds and lower press backfire risk', () => {
    const state = createInitialGameState('cascadia-state');
    const regularState = {
      ...state,
      school: { ...state.school, headCoach: { ...state.school.headCoach, archetype: 'Recruiter' as const } },
    };
    const ceoState = {
      ...state,
      school: { ...state.school, headCoach: { ...state.school.headCoach, archetype: 'CEO' as const } },
    };

    expect(fundraisingEstimate(ceoState).amount).toBeGreaterThan(
      fundraisingEstimate(regularState).amount
    );
    expect(fundraisingEstimate(ceoState).ceoBonus).toBe(true);
    expect(pressRisk(ceoState.school)).toBeLessThan(pressRisk(regularState.school));
  });

  it('develops young Rising Star coaches faster than other young coaches', () => {
    const template = createInitialGameState('cascadia-state').school.headCoach;
    const avg = (archetype: 'Rising Star' | 'Recruiter') => {
      let sum = 0;
      for (let i = 0; i < 600; i++) {
        const coach = { ...template, age: 38, overall: 70, archetype };
        developCoach(coach, 7, 7);
        sum += coach.overall - 70;
      }
      return sum / 600;
    };
    expect(avg('Rising Star')).toBeGreaterThan(avg('Recruiter') + 0.25);
  });
});

describe('rating breakdown & NIL cap', () => {
  it('flags when NIL pool reaches the $21.6M rating cap', () => {
    const school = createInitialGameState('cascadia-state').school;
    const below = describeRatingBreakdown({
      ...school,
      financials: { ...school.financials, nilCollectivePool: 10_000_000 },
    });
    const capped = describeRatingBreakdown({
      ...school,
      financials: { ...school.financials, nilCollectivePool: NIL_RATING_CAP_DOLLARS + 2_000_000 },
    });

    expect(below.nilCapped).toBe(false);
    expect(below.nilUtilization).toBeLessThan(100);
    expect(capped.nilCapped).toBe(true);
    expect(capped.nilUtilization).toBe(100);
    expect(capped.nil).toBe(16.2);
  });
});

describe('fast-forward & feedback summaries', () => {
  it('advances cleanly to the next phase or decision and summarizes deltas', () => {
    const start = secureCareer('cascadia-state');
    const { state: next, steps } = advanceToNextEvent(start);
    expect(steps).toBeGreaterThanOrEqual(1);
    expect(steps).toBeLessThanOrEqual(4);
    const notice = summarizeAdvance(start, next, steps);
    expect(notice.title).toBeTruthy();

    const afterNil = allocateCashToNil(start, 1_000_000);
    const actionNotice = summarizeAction(start, afterNil, 'Transferred $1.0M');
    expect(actionNotice.deltas.some((d) => d.label === 'Cash')).toBe(true);
    expect(actionNotice.deltas.some((d) => d.label === 'NIL')).toBe(true);
  });

  it('stops fast-forwarding on rivalry week during regular season', () => {
    const week10 = advanceTo(secureCareer('cascadia-state'), 'regular-season', 10);
    // Clear inbox so decisions don't stop early
    week10.inbox = [];
    const { state: after } = advanceToNextEvent(week10);
    expect(after.clock.phase).toBe('regular-season');
    expect(after.clock.week).toBeLessThanOrEqual(12);
  });
});

describe('national rankings & conference directory', () => {
  it('ranks all 36 programs and lists all 4 conferences by media payout', () => {
    const state = advanceTo(secureCareer('cascadia-state'), 'regular-season', 6);
    const rankings = buildNationalRankings(state.school, state.league, state.schedule);
    expect(rankings).toHaveLength(36);
    expect(rankings.some((r) => r.isPlayer)).toBe(true);
    expect(rankings[0].rank).toBe(1);

    const directory = getConferenceDirectory();
    expect(directory).toHaveLength(4);
    expect(directory[0].annualMediaPayout).toBeGreaterThanOrEqual(directory[1].annualMediaPayout);
  });
});

describe('distinct NIL, Finances, and Conference UI', () => {
  it('renders distinct content for NIL vs Budget & Finance and Playoff Watch on Conference', () => {
    const state = secureCareer('cascadia-state');
    const renderTab = (activeTab: typeof state.activeTab) => {
      saveGame({ ...state, activeTab }, 1);
      return renderToString(createElement(App));
    };

    const financesHtml = renderTab('finances');
    const nilHtml = renderTab('nil');
    const confHtml = renderTab('conference');

    expect(financesHtml).toContain('Projected Annual P&amp;L');
    expect(nilHtml).toContain('NIL Rating Curve &amp; Cap');
    expect(nilHtml).not.toContain('Projected Annual P&amp;L');
    expect(confHtml).toContain('National Top 12 &amp; Playoff Watch');
    expect(confHtml).toContain('National Conference Landscape');

    // Sanity check advanceWeek still plays smoothly with all new perks
    const next = advanceWeek(state);
    expect(next.clock.week).toBe(2);
  });
});
