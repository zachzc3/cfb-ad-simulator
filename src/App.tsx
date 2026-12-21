import { useEffect, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { PlaceholderView } from './components/PlaceholderView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { advanceWeek, createInitialGameState } from './engine/state';
import { clearSave, loadGame, saveGame } from './engine/storage';
import type { GameState, OfficeTab } from './types/game';

const OFFICE_STUBS: Record<
  Exclude<OfficeTab, 'dashboard'>,
  { title: string; description: string; plannedSystems: string[] }
> = {
  inbox: {
    title: 'Inbox & Decisions',
    description: 'Messages from the President, boosters, coaches, agents, and compliance.',
    plannedSystems: [
      'Decision cards with branching consequences',
      'Urgent crisis alerts and deadlines',
      'Read/archive filtering and message history',
    ],
  },
  finances: {
    title: 'Budget & Finance',
    description: 'Manage athletic department revenue, expenses, debt service, and reserves.',
    plannedSystems: [
      'Media rights, ticket sales, sponsorships, and bowl payouts',
      'Annual department budget allocation sliders',
      'Multi-year cash flow projections and bond financing',
    ],
  },
  coaching: {
    title: 'Coaching Staff',
    description: 'Hire, extend, evaluate, and fire your head coach and coordinators.',
    plannedSystems: [
      'Coaching carousel with candidate interviews and agents',
      'Buyout negotiations and contract incentives',
      'Hot seat tracking tied to expectations and booster pressure',
    ],
  },
  nil: {
    title: 'NIL & Revenue Sharing',
    description: 'Balance direct revenue sharing, collective fundraising, and roster retention.',
    plannedSystems: [
      'Roster tier allocation and portal retention budgets',
      'Donor-backed NIL collective campaigns',
      'Competitive market tracking vs. conference rivals',
    ],
  },
  schedule: {
    title: 'Scheduling',
    description: 'Build non-conference slates, neutral-site games, and rivalry matchups.',
    plannedSystems: [
      'Home-and-home negotiations and buy-game payouts',
      'Strength-of-schedule vs. bowl eligibility tradeoffs',
      'Season calendar and game-day result simulation',
    ],
  },
  facilities: {
    title: 'Facilities & Stadium',
    description: 'Upgrade your stadium, training complex, locker rooms, and academic center.',
    plannedSystems: [
      'Capital projects with multi-season build timelines',
      'Premium seating and attendance revenue boosts',
      'Recruiting grade impact from modern amenities',
    ],
  },
  conference: {
    title: 'Conference & Realignment',
    description: 'Track media deals, conference prestige, expansion rumors, and invite odds.',
    plannedSystems: [
      'Conference standings and revenue distribution',
      'Realignment pitches, exit fees, and invitations',
      'TV partner negotiations',
    ],
  },
  boosters: {
    title: 'Boosters & Media',
    description: 'Manage donor expectations, press conferences, and public perception.',
    plannedSystems: [
      'Individual major donor profiles and pet projects',
      'Media appearances and narrative management',
      'Fundraising drives during hot streaks',
    ],
  },
  compliance: {
    title: 'Compliance & Risk',
    description: 'Stay ahead of audits, recruiting violations, and eligibility crises.',
    plannedSystems: [
      'Compliance staffing and internal review budgets',
      'Investigation response options and penalties',
      'Academic progress and institutional control tracking',
    ],
  },
};

export function App() {
  const [state, setState] = useState<GameState>(() => loadGame() ?? createInitialGameState());

  useEffect(() => {
    saveGame(state);
  }, [state]);

  const handleSelectTab = (tab: OfficeTab) => {
    setState((prev) => ({ ...prev, activeTab: tab }));
  };

  const handleAdvanceWeek = () => {
    setState((prev) => advanceWeek(prev));
  };

  const handleReset = () => {
    clearSave();
    setState(createInitialGameState());
  };

  const unreadCount = state.inbox.filter((m) => !m.read).length;

  return (
    <div className="app-shell">
      <Sidebar activeTab={state.activeTab} unreadCount={unreadCount} onSelect={handleSelectTab} />
      <TopBar
        school={state.school}
        clock={state.clock}
        onAdvanceWeek={handleAdvanceWeek}
        onReset={handleReset}
      />
      <main className="main-content">
        {state.activeTab === 'dashboard' ? (
          <DashboardView state={state} />
        ) : (
          <PlaceholderView {...OFFICE_STUBS[state.activeTab]} />
        )}
      </main>
    </div>
  );
}

export default App;
