import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { advanceWeek, createInitialGameState } from '../src/engine/state';
import { saveGame } from '../src/engine/storage';
import type { GameState, OfficeTab } from '../src/types/game';
import { SCHOOL_IDS, advanceTo, secureCareer } from './helpers';

/** Every page in the menu, with its heading. */
const PAGES: Record<OfficeTab, string> = {
  dashboard: 'Board',
  inbox: 'Inbox &amp; Decisions',
  coaching: 'Coaching Staff',
  finances: 'Budget',
  nil: 'NIL',
  schedule: 'Schedule',
  facilities: 'Facilities',
  conference: 'Conference',
  boosters: 'Boosters &amp; Media',
  compliance: 'Compliance &amp; Risk',
};
const TABS = Object.entries(PAGES) as Array<[OfficeTab, string]>;

function renderMain(state: GameState): string {
  saveGame(state);
  const html = renderToString(<App />);
  return html.slice(html.indexOf('<main'), html.indexOf('</main>'));
}

describe.each(TABS)('the %s page', (activeTab, heading) => {
  it('renders at every point in the season', () => {
    let state = secureCareer('cascadia-state');
    const year = state.clock.year;
    for (let i = 0; i < 40 && state.clock.year === year; i++) {
      const html = renderMain({ ...state, activeTab });
      expect(html).toContain(heading);
      expect(html).not.toMatch(/NaN|undefined|\[object Object\]/);
      state = advanceWeek(state);
    }
    expect(state.clock.year).toBe(year + 1);
    expect(renderMain({ ...state, activeTab })).toContain(heading);
  });
});

describe('full-screen views', () => {
  it('asks a new player to pick from every school', () => {
    const html = renderToString(<App />);
    expect(html.match(/Take the Job/g)).toHaveLength(SCHOOL_IDS.length);
  });

  it('shows a firing', () => {
    let state = createInitialGameState('cascadia-state');
    while (!state.fired) state = advanceWeek(state);
    saveGame(state);
    expect(renderToString(<App />)).toContain('New Career');
  });

  it('shows an interim coach', () => {
    const state = secureCareer('cascadia-state');
    state.school.headCoach.contractYearsRemaining = 1;
    const next = advanceTo(state, 'offseason', 2);
    expect(next.school.headCoach.name).toBeTruthy();
    const later = advanceTo(advanceTo(next, 'coaching-carousel'), 'offseason');
    expect(later.school.headCoach.isInterim).toBe(true);
    expect(renderMain({ ...later, activeTab: 'coaching' })).toContain('Interim');
  });
});
