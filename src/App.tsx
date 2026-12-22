import { useEffect, useState } from 'react';
import { CoachingView } from './components/CoachingView';
import { DashboardView } from './components/DashboardView';
import { FacilitiesView } from './components/FacilitiesView';
import { FinancesView } from './components/FinancesView';
import { InboxView } from './components/InboxView';
import { NewCareerView } from './components/NewCareerView';
import { PlaceholderView } from './components/PlaceholderView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { CoachCandidate, FacilityProject } from './data/operations';
import {
  adjustOperatingBudget,
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
  extendHeadCoach,
  hireHeadCoach,
  markMessageRead,
  resolveInboxChoice,
  upgradeFacility,
} from './engine/state';
import { clearSave, loadGame, saveGame } from './engine/storage';
import type { GameState, OfficeTab } from './types/game';

const OFFICE_STUBS: Record<
  'conference' | 'boosters' | 'compliance',
  { title: string; description: string; plannedSystems: string[] }
> = {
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

  const handleExtendCoach = (yearsAdded: number, raiseAmount: number) => {
    setState((prev) => extendHeadCoach(prev, yearsAdded, raiseAmount));
  };

  const handleHireCoach = (candidate: CoachCandidate) => {
    setState((prev) => hireHeadCoach(prev, candidate));
  };

  const handleAllocateNil = (amount: number) => {
    setState((prev) => allocateCashToNil(prev, amount));
  };

  const handleAdjustBudget = (deltaExpenses: number, target: 'nil' | 'compliance') => {
    setState((prev) => adjustOperatingBudget(prev, deltaExpenses, target));
  };

  const handleUpgradeFacility = (project: FacilityProject) => {
    setState((prev) => upgradeFacility(prev, project));
  };

  const handleStartCareer = (schoolId: string) => {
    clearSave();
    setState(createInitialGameState(schoolId));
  };

  const unreadCount = state.inbox.filter(
    (m) => !m.read || (m.choices && !m.resolvedChoiceId)
  ).length;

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
        {state.activeTab === 'coaching' && (
          <CoachingView
            state={state}
            onExtendCoach={handleExtendCoach}
            onHireCoach={handleHireCoach}
          />
        )}
        {(state.activeTab === 'finances' || state.activeTab === 'nil') && (
          <FinancesView
            mode={state.activeTab}
            state={state}
            onAllocateNil={handleAllocateNil}
            onAdjustBudget={handleAdjustBudget}
          />
        )}
        {state.activeTab === 'facilities' && (
          <FacilitiesView state={state} onUpgradeFacility={handleUpgradeFacility} />
        )}
        {(state.activeTab === 'conference' ||
          state.activeTab === 'boosters' ||
          state.activeTab === 'compliance') && (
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
