import { useEffect, useState } from 'react';
import { BoostersView } from './components/BoostersView';
import { CoachingView } from './components/CoachingView';
import { ComplianceView } from './components/ComplianceView';
import { ConferenceView } from './components/ConferenceView';
import { DashboardView } from './components/DashboardView';
import { FacilitiesView } from './components/FacilitiesView';
import { FinancesView } from './components/FinancesView';
import { FiredView } from './components/FiredView';
import { InboxView } from './components/InboxView';
import { NewCareerView } from './components/NewCareerView';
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
import { holdFundraisingDrive, holdPressConference, type PressLine } from './engine/boosters';
import { nextPostseasonGame } from './engine/postseason';
import { clearSave, loadGame, saveGame } from './engine/storage';
import type { GameState, OfficeTab } from './types/game';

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

  const handleExtendCoach = () => {
    setState((prev) => extendHeadCoach(prev));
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

  const handleHoldDrive = (target: 'cash' | 'nil') => {
    setState((prev) => holdFundraisingDrive(prev, target));
  };

  const handleHoldPress = (line: PressLine) => {
    setState((prev) => holdPressConference(prev, line));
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
        postseasonGame={nextPostseasonGame(state)?.label}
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
        {state.activeTab === 'conference' && <ConferenceView state={state} />}
        {state.activeTab === 'boosters' && (
          <BoostersView state={state} onHoldDrive={handleHoldDrive} onHoldPress={handleHoldPress} />
        )}
        {state.activeTab === 'compliance' && (
          <ComplianceView
            state={state}
            onAdjustBudget={handleAdjustBudget}
            onResolveChoice={handleResolveChoice}
          />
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
