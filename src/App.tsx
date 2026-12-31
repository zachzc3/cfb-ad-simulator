import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { BoostersView } from './components/BoostersView';
import { CareersView } from './components/CareersView';
import { CoachingView } from './components/CoachingView';
import { ComplianceView } from './components/ComplianceView';
import { ConferenceView } from './components/ConferenceView';
import { DashboardView } from './components/DashboardView';
import { FacilitiesView } from './components/FacilitiesView';
import { FeedbackBanner } from './components/FeedbackBanner';
import { FinancesView } from './components/FinancesView';
import { FiredView } from './components/FiredView';
import { GuideCard } from './components/GuideCard';
import { InboxView } from './components/InboxView';
import { LegacyView } from './components/LegacyView';
import { NewCareerView } from './components/NewCareerView';
import { NilView } from './components/NilView';
import { PhaseStepper } from './components/PhaseStepper';
import { RecruitingView } from './components/RecruitingView';
import { ScheduleView } from './components/ScheduleView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { CoachCandidate, FacilityProject } from './data/operations';
import {
  acceptJobOffer,
  adjustOperatingBudget,
  advanceToNextEvent,
  advanceWeek,
  allocateCashToNil,
  createInitialGameState,
  extendHeadCoach,
  formatCurrency,
  hireHeadCoach,
  isPendingDecision,
  markNewsRead,
  resolveInboxChoice,
  upgradeFacility,
} from './engine/state';
import { holdFundraisingDrive, holdPressConference, type PressLine } from './engine/boosters';
import { createBackup, readBackup } from './engine/backup';
import { summarizeAction, summarizeAdvance, type FeedbackNotice } from './engine/feedback';
import { currentStep, hideGuide, readStep, startGuide } from './engine/guide';
import { chooseGoal, reviewLegacy } from './engine/legacy';
import { fundRecruiting, payPlayer } from './engine/recruiting';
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

/** News counts as read once the player moves on from the inbox. */
const seenInbox = (state: GameState): GameState =>
  state.activeTab === 'inbox' ? markNewsRead(state) : state;

export function App() {
  const [slot, setSlot] = useState<SlotId>(loadActiveSlot);
  const [state, setState] = useState<GameState>(() => loadGame(slot) ?? createInitialGameState());
  const [careersOpen, setCareersOpen] = useState(false);
  // Slots are read from storage, so deleting one has to ask for a new render
  const [, refreshSlots] = useReducer((count: number) => count + 1, 0);
  /** The empty slot a new career will go in, while its school is being chosen. */
  const [newCareerSlot, setNewCareerSlot] = useState<SlotId | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);

  useEffect(() => {
    saveGame(state, slot);
  }, [state, slot]);

  // A new page or a new week starts at the top
  const { year, phase, week } = state.clock;
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [state.activeTab, year, phase, week]);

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
    setNotice(null);
    setState((prev) => ({ ...seenInbox(prev), activeTab: tab }));
  };

  const handleAdvanceWeek = () => {
    setState((prev) => {
      const next = advanceWeek(seenInbox(prev));
      if (next.clock !== prev.clock) setNotice(summarizeAdvance(prev, next, 1));
      return next;
    });
  };

  const handleFastForward = () => {
    setState((prev) => {
      const { state: next, steps } = advanceToNextEvent(seenInbox(prev));
      if (steps > 0) setNotice(summarizeAdvance(prev, next, steps));
      return next;
    });
  };

  const handleResolveChoice = (messageId: string, choiceId: string) => {
    setState((prev) => resolveInboxChoice(prev, messageId, choiceId));
  };

  const handleExtendCoach = () => {
    setState((prev) => {
      const next = extendHeadCoach(prev);
      if (next !== prev) {
        setNotice(
          summarizeAction(
            prev,
            next,
            `Extended ${next.school.headCoach.name}`,
            `New deal: ${next.school.headCoach.contractYearsRemaining} yrs at ${formatCurrency(next.school.headCoach.annualSalary)}/yr.`
          )
        );
      }
      return next;
    });
  };

  const handleHireCoach = (candidate: CoachCandidate) => {
    setState((prev) => {
      const next = hireHeadCoach(prev, candidate);
      if (next !== prev) {
        setNotice(
          summarizeAction(
            prev,
            next,
            `Hired ${candidate.name} (${candidate.archetype})`,
            `OVR ${candidate.overall} · ${candidate.yearsRequested}-year deal at ${formatCurrency(candidate.annualSalary)}/yr.`
          )
        );
      }
      return next;
    });
  };

  const handleAllocateNil = (amount: number) => {
    setState((prev) => {
      const next = allocateCashToNil(prev, amount);
      if (next !== prev) {
        setNotice(
          summarizeAction(prev, next, `Transferred ${formatCurrency(amount)} to NIL Collective`)
        );
      }
      return next;
    });
  };

  const handleAdjustBudget = (deltaExpenses: number, target: 'nil' | 'compliance') => {
    setState((prev) => adjustOperatingBudget(prev, deltaExpenses, target));
  };

  const handleUpgradeFacility = (project: FacilityProject) => {
    setState((prev) => {
      const next = upgradeFacility(prev, project);
      if (next !== prev) {
        setNotice(
          summarizeAction(
            prev,
            next,
            `Completed ${project.label}`,
            `+${project.boost} facility grade.`
          )
        );
      }
      return next;
    });
  };

  const handleHoldDrive = (target: 'cash' | 'nil') => {
    setState((prev) => {
      const next = holdFundraisingDrive(prev, target);
      if (next !== prev) {
        setNotice(
          summarizeAction(
            prev,
            next,
            `Fundraising drive completed (${target === 'cash' ? 'Cash reserves' : 'NIL pool'})`
          )
        );
      }
      return next;
    });
  };

  const handleHoldPress = (line: PressLine) => {
    setState((prev) => holdPressConference(prev, line));
  };

  const handleChooseGoal = (goalId: string) => {
    setState((prev) => chooseGoal(prev, goalId));
  };

  const handleStartCareer = (schoolId: string) => {
    const career = createInitialGameState(schoolId);
    // Someone with another career already knows the game
    const isNewPlayer = readSlots().every(({ contents }) => contents.status !== 'career');
    openCareer(isNewPlayer ? startGuide(career) : career, newCareerSlot ?? 1);
  };

  const openCareer = (career: GameState, careerSlot: SlotId) => {
    saveActiveSlot(careerSlot);
    setSlot(careerSlot);
    setState(career);
    setCareersOpen(false);
    setNewCareerSlot(null);
    setMenuOpen(false);
    setNotice(null);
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

  const handleBackUp = (careerSlot: SlotId) => {
    const backup = createBackup(careerSlot);
    if (!backup) return;
    const url = URL.createObjectURL(new Blob([backup.text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = backup.fileName;
    link.click();
    // Give the browser time to start the download
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const handleLoadBackup = (careerSlot: SlotId, text: string): string | undefined => {
    const result = readBackup(text);
    if ('error' in result) return result.error;
    if (!saveGame(result.career, careerSlot)) return 'This browser has no room to save that career.';
    openCareer(result.career, careerSlot);
    return undefined;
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
    setNotice(null);
    setState((prev) => acceptJobOffer(prev, schoolId));
  };

  const slots = careersOpen || !state.careerStarted ? readSlots() : null;
  const firstVisit = slots !== null && slots.every(({ contents }) => contents.status === 'empty');
  const choosingSchool = newCareerSlot !== null || firstVisit;

  const guide = currentStep(state);
  const unreadCount = state.inbox.filter((m) => !m.read || isPendingDecision(m)).length;
  const expiringCount = state.inbox.filter((m) => isPendingDecision(m) && m.weeksLeft === 1).length;

  const schoolTheme = {
    '--school-primary': state.school.primaryColor,
    '--school-secondary': state.school.secondaryColor,
  } as CSSProperties;

  return (
    <div className="app-shell" style={schoolTheme}>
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
        onFastForward={handleFastForward}
        onOpenCareers={() => setCareersOpen(true)}
        expiringCount={expiringCount}
        unreadCount={unreadCount}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
      />
      <main className="main-content" ref={mainRef}>
        <PhaseStepper clock={state.clock} />

        {notice && (
          <FeedbackBanner
            notice={notice}
            activeTab={state.activeTab}
            onNavigate={handleSelectTab}
            onDismiss={() => setNotice(null)}
          />
        )}

        {guide && (
          <GuideCard
            status={guide}
            activeTab={state.activeTab}
            onNavigate={handleSelectTab}
            onRead={(stepId) => setState((prev) => readStep(prev, stepId))}
            onHide={() => setState(hideGuide)}
          />
        )}
        {state.activeTab === 'dashboard' && (
          <DashboardView state={state} onNavigate={handleSelectTab} />
        )}
        {state.activeTab === 'inbox' && (
          <InboxView
            key={`${slot}-${state.clock.year}-${state.clock.phase}-${state.clock.week}`}
            inbox={state.inbox}
            cashOnHand={state.school.financials.cashOnHand}
            onResolveChoice={handleResolveChoice}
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
        {state.activeTab === 'finances' && (
          <FinancesView
            state={state}
            onAdjustBudget={handleAdjustBudget}
            onNavigate={handleSelectTab}
          />
        )}
        {state.activeTab === 'nil' && (
          <NilView
            state={state}
            onAllocateNil={handleAllocateNil}
            onAdjustBudget={handleAdjustBudget}
            onNavigate={handleSelectTab}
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
        {state.activeTab === 'recruiting' && (
          <RecruitingView
            state={state}
            onFund={(plan) =>
              setState((prev) => {
                const next = fundRecruiting(prev, plan);
                if (next !== prev) {
                  setNotice(
                    summarizeAction(
                      prev,
                      next,
                      `Funded ${plan === 'all-in' ? 'all-in' : 'extra'} recruiting push`
                    )
                  );
                }
                return next;
              })
            }
            onPayPlayer={(list, id) =>
              setState((prev) => {
                const next = payPlayer(prev, list, id);
                if (next !== prev) {
                  setNotice(
                    summarizeAction(
                      prev,
                      next,
                      list === 'leaving' ? 'Retained key player from portal' : 'Signed transfer portal player'
                    )
                  );
                }
                return next;
              })
            }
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
          onBackUp={handleBackUp}
          onLoadBackup={handleLoadBackup}
          onClose={state.careerStarted ? () => setCareersOpen(false) : undefined}
        />
      )}

      {choosingSchool && (
        <NewCareerView
          onSelectSchool={handleStartCareer}
          onLoadBackup={(text) => handleLoadBackup(newCareerSlot ?? 1, text)}
          onClose={firstVisit ? undefined : () => setNewCareerSlot(null)}
        />
      )}
    </div>
  );
}

export default App;
