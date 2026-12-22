import { useEffect, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { InboxView } from './components/InboxView';
import { NewCareerView } from './components/NewCareerView';
import { PlaceholderView } from './components/PlaceholderView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  advanceWeek,
  createInitialGameState,
  markMessageRead,
  resolveInboxChoice,
} from './engine/state';
import { clearSave, loadGame, saveGame } from './engine/storage';
import type { GameState, OfficeTab } from './types/game';

const OFFICE_STUBS: Record<
  Exclude<OfficeTab, 'dashboard' | 'inbox' | 'schedule'>,
  { title: string; description: string; plannedSystems: string[] }
> = {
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
  const [state, setState] = useState<GameState>(() => {
    const saved = loadGame();
    if (saved) return saved;
    return { ...createInitialGameState(), showNewCareer: true };
  });

  useEffect(() => {
    saveGame(state);
  }, [state]);

  const handleSelectTab = (tab: OfficeTab) => {
    setState((prev) => ({ ...prev, activeTab: tab }));
  };

  const handleAdvanceWeek = () => {
    setState((prev) => advanceWeek(prev));
  };

  const handleResolveChoice = (messageId: string, choiceId: string) => {
    setState((prev) => resolveInboxChoice(prev, messageId, choiceId));
  };

  const handleMarkRead = (messageId: string) => {
    setState((prev) => markMessageRead(prev, messageId));
  };

  const handleStartCareer = (schoolId: string) => {
    clearSave();
    setState(createInitialGameState(schoolId));
  };

  const unreadCount = state.inbox.filter((m) => !m.read || (m.choices && !m.resolvedChoiceId)).length;

  return (
    <div className="app-shell">
      <Sidebar activeTab={state.activeTab} unreadCount={unreadCount} onSelect={handleSelectTab} />
      <TopBar
        school={state.school}
        clock={state.clock}
        onAdvanceWeek={handleAdvanceWeek}
        onNewCareer={() => setState((prev) => ({ ...prev, showNewCareer: true }))}
      />
      <main className="main-content">
        {state.activeTab === 'dashboard' && (
          <DashboardView state={state} onNavigate={handleSelectTab} />
        )}
        {state.activeTab === 'inbox' && (
          <InboxView
            inbox={state.inbox}
            cashOnHand={state.school.financials.cashOnHand}
            onResolveChoice={handleResolveChoice}
            onMarkRead={handleMarkRead}
          />
        )}
        {state.activeTab === 'schedule' && <ScheduleView state={state} />}
        {state.activeTab !== 'dashboard' &&
          state.activeTab !== 'inbox' &&
          state.activeTab !== 'schedule' && (
            <PlaceholderView {...OFFICE_STUBS[state.activeTab]} />
          )}
      </main>

      {state.showNewCareer && (
        <NewCareerView
          onSelectSchool={handleStartCareer}
          onClose={() => setState((prev) => ({ ...prev, showNewCareer: false }))}
        />
      )}
    </div>
  );
}

export default App;
