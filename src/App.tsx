import { useEffect, useState } from 'react';
import { CoachingView } from './components/CoachingView';
import { DashboardView } from './components/DashboardView';
import { FacilitiesView } from './components/FacilitiesView';
import { FinancesView } from './components/FinancesView';
import { FiredView } from './components/FiredView';
import { InboxView } from './components/InboxView';
import { NewCareerView } from './components/NewCareerView';
import { PlaceholderView } from './components/PlaceholderView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { CoachCandidate, FacilityProject } from './data/operations';
import {
  acceptJobOffer,
  adjustOperatingBudget,
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
  extendHeadCoach,
  hireHeadCoach,
  isPendingDecision,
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

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    saveGame(state);
  }, [state]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const handleSelectTab = (tab: OfficeTab) => {
    setMenuOpen(false);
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

  const handleAcceptOffer = (schoolId: string) => {
    setState((prev) => acceptJobOffer(prev, schoolId));
  };

  const openNewCareer = () => setState((prev) => ({ ...prev, showNewCareer: true }));

  const unreadCount = state.inbox.filter((m) => !m.read || isPendingDecision(m)).length;
  const expiringCount = state.inbox.filter((m) => isPendingDecision(m) && m.weeksLeft === 1).length;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={state.activeTab}
        unreadCount={unreadCount}
        open={menuOpen}
        onSelect={handleSelectTab}
      />
      {menuOpen && <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />}
      <TopBar
        school={state.school}
        clock={state.clock}
        onAdvanceWeek={handleAdvanceWeek}
        onNewCareer={openNewCareer}
        expiringCount={expiringCount}
        unreadCount={unreadCount}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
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

      {state.fired && !state.showNewCareer && (
        <FiredView
          firing={state.fired}
          onAcceptOffer={handleAcceptOffer}
          onNewCareer={openNewCareer}
        />
      )}

      {state.showNewCareer && (
        <NewCareerView
          onSelectSchool={handleStartCareer}
          replacing={
            state.careerStarted && !state.fired
              ? `${state.school.name}, ${state.clock.year}`
              : undefined
          }
          onClose={
            state.careerStarted
              ? () => setState((prev) => ({ ...prev, showNewCareer: false }))
              : undefined
          }
        />
      )}
    </div>
  );
}

export default App;
