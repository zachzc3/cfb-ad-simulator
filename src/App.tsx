import { useEffect, useReducer, useState } from 'react';
import { BoostersView } from './components/BoostersView';
import { CareersView } from './components/CareersView';
import { CoachingView } from './components/CoachingView';
import { ComplianceView } from './components/ComplianceView';
import { ConferenceView } from './components/ConferenceView';
import { DashboardView } from './components/DashboardView';
import { FacilitiesView } from './components/FacilitiesView';
import { FinancesView } from './components/FinancesView';
import { FiredView } from './components/FiredView';
import { InboxView } from './components/InboxView';
import { LegacyView } from './components/LegacyView';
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
import { chooseGoal, reviewLegacy } from './engine/legacy';
import { nextPostseasonGame } from './engine/postseason';
import {
  SLOTS,
  clearSave,
  loadActiveSlot,
  loadGame,
  readSlot,
  saveActiveSlot,
  saveGame,
  summarizeCareer,
  type SlotContents,
  type SlotId,
} from './engine/storage';
import type { GameState, OfficeTab } from './types/game';

export function App() {
  const [slot, setSlot] = useState<SlotId>(loadActiveSlot);
  const [state, setState] = useState<GameState>(() => loadGame(slot) ?? createInitialGameState());
  const [careersOpen, setCareersOpen] = useState(false);
  // Slots are read from storage, so deleting one has to ask for a new render
  const [, refreshSlots] = useReducer((count: number) => count + 1, 0);
  /** The empty slot a new career will go in, while its school is being chosen. */
  const [newCareerSlot, setNewCareerSlot] = useState<SlotId | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    saveGame(state, slot);
  }, [state, slot]);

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

  const handleChooseGoal = (goalId: string) => {
    setState((prev) => chooseGoal(prev, goalId));
  };

  const handleStartCareer = (schoolId: string) => {
    openCareer(createInitialGameState(schoolId), newCareerSlot ?? 1);
  };

  const openCareer = (career: GameState, careerSlot: SlotId) => {
    saveActiveSlot(careerSlot);
    setSlot(careerSlot);
    setState(career);
    setCareersOpen(false);
    setNewCareerSlot(null);
    setMenuOpen(false);
  };

  const handleContinueCareer = (careerSlot: SlotId) => {
    const career = careerSlot === slot ? state : loadGame(careerSlot);
    if (career) openCareer(career, careerSlot);
  };

  const handleDeleteCareer = (careerSlot: SlotId) => {
    clearSave(careerSlot);
    if (careerSlot === slot) setState(createInitialGameState());
    // Stay on the career list, which now has an empty slot
    setCareersOpen(true);
    refreshSlots();
  };

  const readSlots = () =>
    SLOTS.map((id): { id: SlotId; contents: SlotContents } => ({
      id,
      contents:
        id === slot && state.careerStarted
          ? { status: 'career', career: summarizeCareer(state) }
          : readSlot(id),
    }));

  /** Goes straight to choosing a school when there is room, or to the career list when full. */
  const handleNewCareer = () => {
    const empty = readSlots().find(({ contents }) => contents.status === 'empty');
    if (empty) setNewCareerSlot(empty.id);
    else setCareersOpen(true);
  };

  const handleAcceptOffer = (schoolId: string) => {
    setState((prev) => acceptJobOffer(prev, schoolId));
  };

  const slots = careersOpen || !state.careerStarted ? readSlots() : null;
  const firstVisit = slots !== null && slots.every(({ contents }) => contents.status === 'empty');
  const choosingSchool = newCareerSlot !== null || firstVisit;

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
        onOpenCareers={() => setCareersOpen(true)}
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
        {state.activeTab === 'legacy' && (
          <LegacyView state={state} onChooseGoal={handleChooseGoal} />
        )}
      </main>

      {state.fired && !slots && !choosingSchool && (
        <FiredView
          firing={state.fired}
          legacy={reviewLegacy(state)}
          onAcceptOffer={handleAcceptOffer}
          onNewCareer={handleNewCareer}
          onOpenCareers={() => setCareersOpen(true)}
        />
      )}

      {slots && !choosingSchool && (
        <CareersView
          slots={slots}
          activeSlot={state.careerStarted ? slot : undefined}
          onContinue={handleContinueCareer}
          onStart={setNewCareerSlot}
          onDelete={handleDeleteCareer}
          onClose={state.careerStarted ? () => setCareersOpen(false) : undefined}
        />
      )}

      {choosingSchool && (
        <NewCareerView
          onSelectSchool={handleStartCareer}
          onClose={firstVisit ? undefined : () => setNewCareerSlot(null)}
        />
      )}
    </div>
  );
}

export default App;
