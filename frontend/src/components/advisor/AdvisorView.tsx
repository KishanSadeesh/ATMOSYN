import React, { useState, useEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type { AdvisorSession, ActivityDetails } from '../../types/advisor';
import {
  getAdvisorSession,
  createInitialSession,
  saveAdvisorSession,
  clearAdvisorSession
} from '../../services/advisorStorage';
import { AdvisorEntryScreen } from './AdvisorEntryScreen';
import { QuestionActivities } from './QuestionActivities';
import { QuestionActivityDetails } from './QuestionActivityDetails';
import { QuestionHousehold } from './QuestionHousehold';
import { QuestionEquipment } from './QuestionEquipment';
import { QuestionNotes } from './QuestionNotes';
import { AdvisorCompletedScreen } from './AdvisorCompletedScreen';

interface AdvisorViewProps {
  onClose: () => void;
}

export const AdvisorView: React.FC<AdvisorViewProps> = ({ onClose }) => {
  const [session, setSession] = useState<AdvisorSession | null>(null);
  const [viewMode, setViewMode] = useState<'entry' | 'questions' | 'completed'>('entry');

  // Load existing session on mount
  useEffect(() => {
    const existing = getAdvisorSession();
    if (existing) {
      setSession(existing);
      if (existing.state === 'completed') {
        setViewMode('entry'); // Show "Your plan is ready." -> View goals / Start over
      } else if (existing.state === 'asking') {
        setViewMode('entry'); // Show "Welcome back." -> Continue / Start over
      } else {
        setViewMode('entry'); // Show "Let's plan your day." -> Start
      }
    } else {
      setViewMode('entry');
    }
  }, []);

  // Update session helper
  const updateSession = (updater: (prev: AdvisorSession) => AdvisorSession) => {
    setSession((prev) => {
      if (!prev) return prev;
      const updated = updater(prev);
      saveAdvisorSession(updated);
      return updated;
    });
  };

  // Actions on Entry Screen
  const handleStart = () => {
    const newSession = createInitialSession();
    setSession(newSession);
    setViewMode('questions');
  };

  const handleContinue = () => {
    if (!session) return;
    setViewMode('questions');
  };

  const handleStartOver = () => {
    clearAdvisorSession();
    const newSession = createInitialSession();
    setSession(newSession);
    setViewMode('questions');
  };

  const handleViewGoals = () => {
    setViewMode('completed');
  };

  // Question navigation handlers
  const handleActivitiesChange = (activities: string[]) => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        activities
      }
    }));
  };

  const handleActivitiesNext = () => {
    if (!session || session.answers.activities.length === 0) return;
    updateSession((prev) => ({
      ...prev,
      currentStepIndex: 1,
      currentActivityDetailIndex: 0
    }));
  };

  const handleActivityDetailChange = (details: ActivityDetails) => {
    if (!session) return;
    const currentActivity = session.answers.activities[session.currentActivityDetailIndex];
    if (!currentActivity) return;

    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        activityDetails: {
          ...prev.answers.activityDetails,
          [currentActivity]: details
        }
      }
    }));
  };

  const handleActivityDetailNext = () => {
    if (!session) return;
    const totalActivities = session.answers.activities.length;
    if (session.currentActivityDetailIndex + 1 < totalActivities) {
      updateSession((prev) => ({
        ...prev,
        currentActivityDetailIndex: prev.currentActivityDetailIndex + 1
      }));
    } else {
      updateSession((prev) => ({
        ...prev,
        currentStepIndex: 2,
        currentActivityDetailIndex: 0
      }));
    }
  };

  const handleHouseholdChange = (household: string[]) => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        household
      }
    }));
  };

  const handleHouseholdNext = () => {
    updateSession((prev) => ({
      ...prev,
      currentStepIndex: 3
    }));
  };

  const handleEquipmentChange = (equipment: string[]) => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        equipment
      }
    }));
  };

  const handleEquipmentNext = () => {
    updateSession((prev) => ({
      ...prev,
      currentStepIndex: 4
    }));
  };

  const handleNotesChange = (notes: string) => {
    updateSession((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        notes
      }
    }));
  };

  const handleFinish = () => {
    updateSession((prev) => ({
      ...prev,
      state: 'completed'
    }));
    setViewMode('completed');
  };

  // Back navigation within questions
  const handleQuestionBack = () => {
    if (!session) return;

    if (session.currentStepIndex === 0) {
      // Back to entry screen or dashboard
      setViewMode('entry');
    } else if (session.currentStepIndex === 1) {
      if (session.currentActivityDetailIndex > 0) {
        updateSession((prev) => ({
          ...prev,
          currentActivityDetailIndex: prev.currentActivityDetailIndex - 1
        }));
      } else {
        updateSession((prev) => ({
          ...prev,
          currentStepIndex: 0
        }));
      }
    } else if (session.currentStepIndex === 2) {
      const lastIndex = Math.max(0, session.answers.activities.length - 1);
      updateSession((prev) => ({
        ...prev,
        currentStepIndex: 1,
        currentActivityDetailIndex: lastIndex
      }));
    } else if (session.currentStepIndex === 3) {
      updateSession((prev) => ({
        ...prev,
        currentStepIndex: 2
      }));
    } else if (session.currentStepIndex === 4) {
      updateSession((prev) => ({
        ...prev,
        currentStepIndex: 3
      }));
    }
  };

  // Calculate thin progress bar percentage
  const calculateProgress = (): number => {
    if (viewMode === 'entry') return 0;
    if (viewMode === 'completed') return 100;
    if (!session) return 0;

    const totalSteps = 1 + (session.answers.activities.length || 1) + 1 + 1 + 1; // Q1 + Q2s + Q3 + Q4 + Q5
    let currentStep = 0;

    if (session.currentStepIndex === 0) {
      currentStep = 0.5;
    } else if (session.currentStepIndex === 1) {
      currentStep = 1 + session.currentActivityDetailIndex + 0.5;
    } else if (session.currentStepIndex === 2) {
      currentStep = 1 + session.answers.activities.length + 0.5;
    } else if (session.currentStepIndex === 3) {
      currentStep = 1 + session.answers.activities.length + 1.5;
    } else if (session.currentStepIndex === 4) {
      currentStep = 1 + session.answers.activities.length + 2.5;
    }

    return Math.min(100, Math.round((currentStep / totalSteps) * 100));
  };

  const progressPercent = calculateProgress();

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 flex flex-col justify-between overflow-y-auto">
      {/* Top Header Bar */}
      <div className="sticky top-0 z-20 bg-slate-50/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          {viewMode === 'questions' ? (
            <button
              onClick={handleQuestionBack}
              className="p-2 -ml-2 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-200/60 transition cursor-pointer flex items-center gap-1 text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div className="text-xs font-bold text-slate-400">Personal Advisor</div>
          )}

          {/* Close button always returns to dashboard without losing state */}
          <button
            onClick={onClose}
            className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition cursor-pointer flex items-center gap-1 text-xs font-medium"
            title="Return to dashboard"
          >
            <span>Exit</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Thin progress bar */}
        {viewMode === 'questions' && (
          <div className="w-full bg-slate-200 h-1">
            <div
              className="bg-emerald-600 h-1 transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </div>

      {/* Main Content Area: Centered, minimal, lots of white space */}
      <div className="flex-1 flex flex-col justify-center px-4 py-6 sm:py-10 max-w-2xl mx-auto w-full">
        {viewMode === 'entry' && (
          <AdvisorEntryScreen
            state={session?.state || 'not_started'}
            onStart={handleStart}
            onContinue={handleContinue}
            onStartOver={handleStartOver}
            onViewGoals={handleViewGoals}
          />
        )}

        {viewMode === 'questions' && session && (
          <>
            {session.currentStepIndex === 0 && (
              <QuestionActivities
                selectedActivities={session.answers.activities}
                onChange={handleActivitiesChange}
                onNext={handleActivitiesNext}
              />
            )}

            {session.currentStepIndex === 1 && (
              <QuestionActivityDetails
                activityName={session.answers.activities[session.currentActivityDetailIndex] || 'Activity'}
                activityIndex={session.currentActivityDetailIndex}
                totalActivities={session.answers.activities.length}
                details={session.answers.activityDetails[session.answers.activities[session.currentActivityDetailIndex]]}
                onChange={handleActivityDetailChange}
                onNext={handleActivityDetailNext}
              />
            )}

            {session.currentStepIndex === 2 && (
              <QuestionHousehold
                selected={session.answers.household}
                onChange={handleHouseholdChange}
                onNext={handleHouseholdNext}
              />
            )}

            {session.currentStepIndex === 3 && (
              <QuestionEquipment
                selected={session.answers.equipment}
                onChange={handleEquipmentChange}
                onNext={handleEquipmentNext}
              />
            )}

            {session.currentStepIndex === 4 && (
              <QuestionNotes
                notes={session.answers.notes}
                onChange={handleNotesChange}
                onFinish={handleFinish}
                onSkip={handleFinish}
              />
            )}
          </>
        )}

        {viewMode === 'completed' && session && (
          <AdvisorCompletedScreen
            answers={session.answers}
            onViewGoals={onClose}
            onStartOver={handleStartOver}
          />
        )}
      </div>
    </div>
  );
};
