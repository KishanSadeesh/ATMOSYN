import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import type {
  AdvisorSession,
  ActivityDetail,
  AdvisorQuestion,
  CustomEntryItem,
  DailyGoal,
} from '../../types/advisor';
import type { CurrentAQIResponse, HourlyAQIItem } from '../../types/aqi';
import type { CurrentWeatherResponse, HourlyWeatherItem } from '../../types/weather';
import {
  loadSessionFromServer,
  startNewSession,
  saveSessionToServer,
  saveGoalsToServer,
  saveGoalDecision,
  saveAdvisorSession,
  clearAdvisorSession,
  loadTodayGoalsFromServer,
  addGoalToToday,
  removeGoalFromToday,
  clearTodayGoals,
  getTodayGoals,
  createInitialSession,
  updateGoalOnServer,
} from '../../services/advisorStorage';
import { advisorApi, profileApi } from '../../api/client';
import { AdvisorEntryScreen } from './AdvisorEntryScreen';
import { QuestionActivities } from './QuestionActivities';
import { QuestionActivityDetails } from './QuestionActivityDetails';
import { AdaptiveQuestion } from './AdaptiveQuestion';
import { GoalLoadingScreen } from './GoalLoadingScreen';
import { GoalReviewScreen } from './GoalReviewScreen';
import { AdvisorCompletedScreen } from './AdvisorCompletedScreen';
import { PlanEditorScreen } from './PlanEditorScreen';

export type AdvisorInitialMode = 'default' | 'view_goals' | 'edit_plan' | 'edit_goal';

interface AdvisorViewProps {
  onClose: () => void;
  currentAqi?: CurrentAQIResponse | null;
  hourlyAqi?: HourlyAQIItem[];
  currentWeather?: CurrentWeatherResponse | null;
  hourlyWeather?: HourlyWeatherItem[];
  forceRegenerate?: boolean;
  initialMode?: AdvisorInitialMode;
  initialEditGoal?: DailyGoal | null;
  onGoalsChanged?: () => void;
}

// Fixed core questions for the advisor
const CORE_QUESTIONS: AdvisorQuestion[] = [
  {
    question_id: 'equipment_check',
    text: 'What do you have?', // 4 words <= 8
    type: 'multi',
    options: [
      { id: 'air_purifier', label: 'Air purifier', icon: 'wind' },
      { id: 'ac', label: 'AC', icon: 'air_vent' },
      { id: 'exhaust_fan', label: 'Exhaust fan', icon: 'fan' },
      { id: 'open_windows', label: 'Openable windows', icon: 'window' },
      { id: 'none', label: 'None', icon: 'circle' },
    ],
    allow_skip: true,
    source: 'core',
    target_field: 'equipment',
  },
  {
    question_id: 'household_check',
    text: "Who's at home?", // 3 words <= 8
    type: 'multi',
    options: [
      { id: 'just_me', label: 'Just me', icon: 'user' },
      { id: 'young_kids', label: 'Kids under 5', icon: 'baby' },
      { id: 'kids_5_12', label: 'Kids 5–12', icon: 'users' },
      { id: 'teens', label: 'Teens', icon: 'user' },
      { id: 'older_adults', label: 'Older adults', icon: 'users' },
      { id: 'breathing_issues', label: 'Breathing issues', icon: 'shield' },
      { id: 'pregnant', label: 'Pregnant', icon: 'heart' },
    ],
    allow_skip: true,
    source: 'core',
    target_field: 'household',
  },
];

export const AdvisorView: React.FC<AdvisorViewProps> = ({
  onClose,
  currentAqi,
  hourlyAqi = [],
  currentWeather,
  hourlyWeather = [],
  forceRegenerate = false,
  initialMode = 'default',
  initialEditGoal = null,
  onGoalsChanged,
}) => {
  const skipEntryOnMount = forceRegenerate || initialMode !== 'default';
  const [session, setSession] = useState<AdvisorSession | null>(null);
  const [, setGoalsRefreshTick] = useState<number>(0);
  const [isEntryView, setIsEntryView] = useState<boolean>(!skipEntryOnMount);
  const [showPlanEditor, setShowPlanEditor] = useState<boolean>(initialMode === 'edit_plan');
  const [editingSingleGoal, setEditingSingleGoal] = useState<DailyGoal | null>(
    initialMode === 'edit_goal' ? initialEditGoal : null
  );
  const [dynamicQuestionIndex, setDynamicQuestionIndex] = useState<number>(0);
  const [allQuestions, setAllQuestions] = useState<AdvisorQuestion[]>(CORE_QUESTIONS);
  const [goalLoadingError, setGoalLoadingError] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState<boolean>(initialMode === 'default');
  const [savedProfile, setSavedProfile] = useState<{ household: string[]; equipment: string[] } | null>(null);
  const [showProfileReuse, setShowProfileReuse] = useState<boolean>(false);
  const [isSubmittingAi, setIsSubmittingAi] = useState<boolean>(false);
  const [goalChoicePrompt, setGoalChoicePrompt] = useState<{
    mode: 'insufficient_activities' | 'needs_prioritization';
    message: string;
    targetCount: number;
    availableCount: number;
  } | null>(null);
  const [prioritizedPick, setPrioritizedPick] = useState<string[]>([]);
  const isEvaluatingAiRef = useRef<boolean>(false);

  // Load session from server on mount
  useEffect(() => {
    const loadSession = async () => {
      setSessionLoading(true);
      try {
        const [serverSession] = await Promise.all([
          loadSessionFromServer(),
          loadTodayGoalsFromServer(),
        ]);
        if (serverSession) {
          setSession(serverSession);
          const combined =
            serverSession.generatedQuestions && serverSession.generatedQuestions.length > 0
              ? [...CORE_QUESTIONS, ...serverSession.generatedQuestions]
              : CORE_QUESTIONS;
          setAllQuestions(combined);
          if (serverSession.currentScreen === 'adaptive_question') {
            const answers = serverSession.questionAnswers || {};
            const firstUnanswered = combined.findIndex((q) => !(q.question_id in answers));
            setDynamicQuestionIndex(
              firstUnanswered >= 0 ? firstUnanswered : Math.max(0, combined.length - 1)
            );
          }
        }
        // Load saved profile for "Same as before?" feature
        try {
          const profile = await profileApi.get();
          if (
            profile &&
            ((profile.household && profile.household.length > 0) ||
              (profile.equipment && profile.equipment.length > 0))
          ) {
            setSavedProfile({ household: profile.household || [], equipment: profile.equipment || [] });
          }
        } catch {}
      } catch (err) {
        console.error('Failed to load session:', err);
      } finally {
        setSessionLoading(false);
        if (skipEntryOnMount) {
          setIsEntryView(false);
        } else {
          setIsEntryView(true);
        }
      }
    };
    loadSession();
  }, [forceRegenerate, skipEntryOnMount]);

  // Update session and persist to server
  const updateSession = useCallback(
    (updater: (prev: AdvisorSession) => AdvisorSession) => {
      setSession((prev) => {
        if (!prev) return prev;
        const updated = updater(prev);
        saveAdvisorSession(updated); // local cache
        saveSessionToServer(updated); // server persist (async, fire-and-forget)
        return updated;
      });
    },
    []
  );

  // Request Goal Generation
  const requestGoalGeneration = useCallback(
    async (
      baseSession: AdvisorSession,
      options?: { allowFewerGoals?: boolean; prioritizedActivities?: string[] }
    ) => {
      updateSession((prev) => ({
        ...prev,
        status: 'reviewing_goals',
        currentScreen: 'goal_loading',
      }));
      setGoalLoadingError(null);
      setGoalChoicePrompt(null);

      try {
        const answersPayload = {
          activities: baseSession.selectedActivities,
          activity_details: baseSession.activityDetails,
          equipment: baseSession.questionAnswers['equipment_check'] || [],
          household: baseSession.questionAnswers['household_check'] || [],
          followup_answers: baseSession.questionAnswers,
        };

        const res = await advisorApi.generateGoals({
          answers: answersPayload,
          target_goal_count: baseSession.targetGoalCount,
          allow_fewer_goals: options?.allowFewerGoals ?? false,
          prioritized_activities: options?.prioritizedActivities ?? baseSession.prioritizedActivities,
          custom_entries: baseSession.customEntries || [],
          planning_constraints: baseSession.planningConstraints || [],
          current_aqi: currentAqi
            ? { aqi: currentAqi.aqi, category: currentAqi.category, band: currentAqi.band }
            : undefined,
          hourly_aqi: hourlyAqi.map((h) => ({
            time: h.time,
            aqi: h.aqi,
            band: h.band,
            kind: h.kind,
          })),
          current_weather: currentWeather?.current
            ? {
                temperature_c: currentWeather.current.temperature_c,
                humidity_percent: currentWeather.current.humidity_percent,
                wind_speed_kmh: currentWeather.current.wind_speed_kmh,
                condition: currentWeather.current.condition,
                latitude: currentWeather.latitude,
              }
            : undefined,
          hourly_weather: hourlyWeather.map((w) => ({
            time: w.time,
            temperature_c: w.temperature_c,
            humidity_percent: w.humidity_percent,
            wind_speed_kmh: w.wind_speed_kmh,
            condition: w.condition,
          })),
          is_winter: Boolean(currentWeather?.is_winter) || currentAqi?.band === 'High',
        });

        if (res.status === 'insufficient_activities' || res.status === 'needs_prioritization') {
          setPrioritizedPick(baseSession.selectedActivities.slice(0, res.target_goal_count || 3));
          setGoalChoicePrompt({
            mode: res.status,
            message: res.message || 'Please adjust your activities or goal count.',
            targetCount: res.target_goal_count || baseSession.targetGoalCount || 3,
            availableCount: res.available_activity_count || baseSession.selectedActivities.length,
          });
          return;
        }

        if (res && res.goals && res.goals.length > 0) {
          // Save goals to server session
          const aqiSnap = currentAqi ? { aqi: currentAqi.aqi, band: currentAqi.band } : undefined;
          await saveGoalsToServer(res.goals, aqiSnap);

          // Save profile for "Same as before?" reuse
          try {
            const equipment = baseSession.questionAnswers['equipment_check'] || [];
            const household = baseSession.questionAnswers['household_check'] || [];
            if (equipment.length > 0 || household.length > 0) {
              await profileApi.update({
                equipment: Array.isArray(equipment) ? equipment : [equipment],
                household: Array.isArray(household) ? household : [household],
              });
            }
          } catch {}

          updateSession((prev) => ({
            ...prev,
            status: 'reviewing_goals',
            currentScreen: 'goal_review',
            generatedGoals: res.goals,
            currentGoalIndex: 0,
            goalDecisions: {},
            aqiSnapshot: aqiSnap,
          }));
        } else {
          throw new Error('No goals returned by advisor engine.');
        }
      } catch (err: any) {
        console.error('Goal generation failed:', err);
        setGoalLoadingError(err?.response?.data?.detail || err?.message || 'Goal generation failed.');
      }
    },
    [currentAqi, hourlyAqi, currentWeather, hourlyWeather, updateSession]
  );

  // Handle Force Regeneration
  useEffect(() => {
    if (forceRegenerate && session && session.selectedActivities.length > 0) {
      requestGoalGeneration(session);
    }
  }, [forceRegenerate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Entry Screen Handlers ───

  const handleStart = async () => {
    clearTodayGoals();
    try {
      const newSession = await startNewSession();
      setSession(newSession);
    } catch {
      // Fallback: create locally
      const newSession = createInitialSession();
      setSession(newSession);
    }
    setAllQuestions(CORE_QUESTIONS);
    setDynamicQuestionIndex(0);
    setGoalLoadingError(null);
    setShowProfileReuse(false);
    setIsEntryView(false);
  };

  const handleContinue = () => {
    if (!session) return;
    setIsEntryView(false);
  };

  const handleStartOver = async () => {
    clearAdvisorSession();
    clearTodayGoals();
    try {
      const newSession = await startNewSession();
      setSession(newSession);
    } catch {
      const newSession = createInitialSession();
      setSession(newSession);
    }
    setAllQuestions(CORE_QUESTIONS);
    setDynamicQuestionIndex(0);
    setGoalLoadingError(null);
    setShowProfileReuse(false);
    setIsEntryView(false);
  };

  const handleViewGoals = () => {
    if (session) {
      updateSession((prev) => ({
        ...prev,
        currentScreen: 'completed',
      }));
    }
    setIsEntryView(false);
  };

  // ─── Q1 Activities ───

  const handleActivitiesChange = (activities: string[]) => {
    updateSession((prev) => ({
      ...prev,
      selectedActivities: activities,
    }));
  };

  const handleAddCustomEntry = (entry: CustomEntryItem) => {
    updateSession((prev) => {
      if (entry.parsed.entry_type === 'constraint') {
        return {
          ...prev,
          planningConstraints: [...(prev.planningConstraints || []), entry],
        };
      }
      const nextActivities = prev.selectedActivities.includes(entry.original_text)
        ? prev.selectedActivities
        : [...prev.selectedActivities, entry.original_text];
      return {
        ...prev,
        selectedActivities: nextActivities,
        customEntries: [...(prev.customEntries || []), entry],
      };
    });
  };

  const handleUpdateCustomEntry = (entryId: string, updated: CustomEntryItem) => {
    updateSession((prev) => {
      const oldEntry =
        (prev.customEntries || []).find((e) => e.entry_id === entryId) ||
        (prev.planningConstraints || []).find((e) => e.entry_id === entryId);
      const filteredCustom = (prev.customEntries || []).filter((e) => e.entry_id !== entryId);
      const filteredConstraints = (prev.planningConstraints || []).filter((e) => e.entry_id !== entryId);
      let nextActivities = prev.selectedActivities;
      if (oldEntry) {
        nextActivities = nextActivities.filter((a) => a !== oldEntry.original_text);
      }

      if (updated.parsed.entry_type === 'constraint') {
        return {
          ...prev,
          selectedActivities: nextActivities,
          customEntries: filteredCustom,
          planningConstraints: [...filteredConstraints, updated],
        };
      }
      return {
        ...prev,
        selectedActivities: [...nextActivities, updated.original_text],
        customEntries: [...filteredCustom, updated],
        planningConstraints: filteredConstraints,
      };
    });
  };

  const handleRemoveCustomEntry = (entryId: string) => {
    updateSession((prev) => {
      const oldEntry = (prev.customEntries || []).find((e) => e.entry_id === entryId);
      return {
        ...prev,
        selectedActivities: oldEntry
          ? prev.selectedActivities.filter((a) => a !== oldEntry.original_text)
          : prev.selectedActivities,
        customEntries: (prev.customEntries || []).filter((e) => e.entry_id !== entryId),
        planningConstraints: (prev.planningConstraints || []).filter((e) => e.entry_id !== entryId),
      };
    });
  };

  const handleActivitiesNext = () => {
    if (!session) return;
    const hasAny = session.selectedActivities.length > 0 || (session.customEntries?.length || 0) > 0;
    if (!hasAny) return;
    updateSession((prev) => ({
      ...prev,
      currentScreen: 'activity_details',
      currentActivityIndex: 0,
    }));
  };

  // ─── Q2 Activity Details ───

  const handleActivityDetailChange = (details: ActivityDetail) => {
    if (!session) return;
    const currentActivity = session.selectedActivities[session.currentActivityIndex];
    if (!currentActivity) return;
    updateSession((prev) => ({
      ...prev,
      activityDetails: {
        ...prev.activityDetails,
        [currentActivity]: details,
      },
    }));
  };

  const handleActivityDetailNext = () => {
    if (!session) return;
    const totalActivities = session.selectedActivities.length;
    if (session.currentActivityIndex + 1 < totalActivities) {
      updateSession((prev) => ({
        ...prev,
        currentActivityIndex: prev.currentActivityIndex + 1,
      }));
    } else {
      // Check if we can reuse saved profile
      if (savedProfile && (savedProfile.equipment.length > 0 || savedProfile.household.length > 0)) {
        setShowProfileReuse(true);
      }
      setDynamicQuestionIndex(0);
      updateSession((prev) => ({
        ...prev,
        currentScreen: 'adaptive_question',
        currentActivityIndex: 0,
      }));
    }
  };

  // ─── Profile reuse ("Same as before?") ───

  const handleProfileReuse = (reuse: boolean) => {
    if (reuse && savedProfile && session) {
      const updatedAnswers = {
        ...session.questionAnswers,
        equipment_check: savedProfile.equipment,
        household_check: savedProfile.household,
      };
      updateSession((prev) => ({
        ...prev,
        questionAnswers: updatedAnswers,
      }));
      // Skip equipment and household questions
      const firstNonProfileQ = CORE_QUESTIONS.findIndex(
        (q) => q.question_id !== 'equipment_check' && q.question_id !== 'household_check'
      );
      if (firstNonProfileQ >= 0) {
        setDynamicQuestionIndex(firstNonProfileQ);
      } else {
        setShowProfileReuse(false);
        requestAiEvaluation(updatedAnswers, session.followupCount || 0);
        return;
      }
    }
    setShowProfileReuse(false);
  };

  // ─── Adaptive Questions ───

  const currentAdaptiveQuestion = allQuestions[dynamicQuestionIndex];

  const handleAdaptiveAnswerChange = (val: string | string[]) => {
    if (!currentAdaptiveQuestion) return;
    updateSession((prev) => ({
      ...prev,
      questionAnswers: {
        ...prev.questionAnswers,
        [currentAdaptiveQuestion.question_id]: val,
      },
    }));
  };

  const requestAiEvaluation = async (
    currentAnswers: Record<string, any>,
    currentFollowupCount: number,
    skippedIdsOverride?: string[],
    askedKeysOverride?: string[],
  ) => {
    if (!session || isEvaluatingAiRef.current) return;
    if (currentFollowupCount >= 2) {
      await requestGoalGeneration(session);
      return;
    }

    isEvaluatingAiRef.current = true;
    setIsSubmittingAi(true);
    const answerEventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const payloadAnswers = {
        activities: session.selectedActivities,
        activity_details: session.activityDetails,
        equipment: currentAnswers['equipment_check'] || [],
        household: currentAnswers['household_check'] || [],
        followup_answers: currentAnswers,
      };

      const allAskedIds = Array.from(
        new Set([
          ...(session.askedQuestionIds || []),
          ...allQuestions.map((q) => q.question_id),
        ])
      );
      const allAskedKeys = Array.from(
        new Set([
          ...(askedKeysOverride ?? session.askedQuestionKeys ?? []),
          ...allQuestions.map((q) => q.semantic_key).filter((k): k is string => Boolean(k)),
          ...allQuestions.map((q) => q.text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 32)).filter(Boolean),
        ])
      );

      const res = await advisorApi.answer({
        answers: payloadAnswers,
        followup_count: currentFollowupCount,
        asked_question_ids: allAskedIds,
        skipped_question_ids: skippedIdsOverride ?? session.skippedQuestionIds ?? [],
        asked_question_keys: allAskedKeys,
        custom_entries: session.customEntries || [],
        planning_constraints: session.planningConstraints || [],
        profile: savedProfile || undefined,
        answer_event_id: answerEventId,
        session_version: session.sessionVersion || 1,
        environmental_context: {
          current_aqi: currentAqi
            ? { aqi: currentAqi.aqi, category: currentAqi.category, band: currentAqi.band }
            : undefined,
          hourly_aqi: hourlyAqi.map((h) => ({ time: h.time, aqi: h.aqi, band: h.band })),
          current_weather: currentWeather?.current
            ? {
                temperature_c: currentWeather.current.temperature_c,
                humidity_percent: currentWeather.current.humidity_percent,
                wind_speed_kmh: currentWeather.current.wind_speed_kmh,
                condition: currentWeather.current.condition,
              }
            : undefined,
          is_winter: Boolean(currentWeather?.is_winter) || currentAqi?.band === 'High',
        },
      });

      if (res.status === 'next_question' && res.question) {
        const nextQ: AdvisorQuestion = res.question;
        const normalizedNextText = nextQ.text.trim().toLowerCase();
        const isDuplicate = allQuestions.some(
          (q) =>
            q.question_id === nextQ.question_id ||
            (nextQ.semantic_key && q.semantic_key === nextQ.semantic_key) ||
            q.text.trim().toLowerCase() === normalizedNextText
        );
        if (isDuplicate) {
          await requestGoalGeneration(session);
          return;
        }
        const updatedList = [...allQuestions, nextQ];
        setAllQuestions(updatedList);
        setDynamicQuestionIndex(allQuestions.length);

        updateSession((prev) => ({
          ...prev,
          followupCount: res.followup_count,
          askedQuestionIds: Array.from(new Set([...(prev.askedQuestionIds || []), nextQ.question_id])),
          askedQuestionKeys: nextQ.semantic_key
            ? Array.from(new Set([...(prev.askedQuestionKeys || []), nextQ.semantic_key]))
            : prev.askedQuestionKeys || [],
          generatedQuestions: [...(prev.generatedQuestions || []), nextQ],
        }));
      } else {
        await requestGoalGeneration(session);
      }
    } catch (err: any) {
      console.error('Question engine request failed:', err);
      await requestGoalGeneration(session);
    } finally {
      isEvaluatingAiRef.current = false;
      setIsSubmittingAi(false);
    }
  };

  const handleAdaptiveNext = () => {
    if (!session) return;

    if (dynamicQuestionIndex + 1 < allQuestions.length) {
      setDynamicQuestionIndex((idx) => idx + 1);
    } else {
      if ((session.followupCount || 0) < 2) {
        requestAiEvaluation(session.questionAnswers, session.followupCount || 0);
      } else {
        requestGoalGeneration(session);
      }
    }
  };

  const handleAdaptiveSkip = () => {
    if (!session) {
      handleAdaptiveNext();
      return;
    }
    const q = currentAdaptiveQuestion;
    const nextSkipped = q
      ? Array.from(new Set([...(session.skippedQuestionIds || []), q.question_id]))
      : session.skippedQuestionIds || [];
    const nextKeys =
      q && q.semantic_key
        ? Array.from(new Set([...(session.askedQuestionKeys || []), q.semantic_key]))
        : session.askedQuestionKeys || [];

    if (q) {
      updateSession((prev) => ({
        ...prev,
        skippedQuestionIds: nextSkipped,
        askedQuestionKeys: nextKeys,
      }));
    }

    if (dynamicQuestionIndex + 1 < allQuestions.length) {
      setDynamicQuestionIndex((idx) => idx + 1);
    } else if ((session.followupCount || 0) < 2) {
      requestAiEvaluation(session.questionAnswers, session.followupCount || 0, nextSkipped, nextKeys);
    } else {
      requestGoalGeneration(session);
    }
  };

  // ─── Goal Review ───

  const currentGoalIndex = session?.currentGoalIndex ?? 0;
  const generatedGoals = session?.generatedGoals ?? [];
  const currentGoal = generatedGoals[currentGoalIndex];

  const handleAddGoal = async (edits?: {
    start_time?: string;
    title?: string;
    reason?: string;
    priority?: 'high' | 'medium' | 'low';
    linked_activity?: string;
  }) => {
    if (!session || !currentGoal) return;

    const goalToAdd: DailyGoal = {
      ...currentGoal,
      start_time: edits?.start_time || currentGoal.start_time,
      title: edits?.title || currentGoal.title,
      reason: edits?.reason || currentGoal.reason,
      priority: edits?.priority || currentGoal.priority,
      linked_activity: edits?.linked_activity || currentGoal.linked_activity,
      completed: false,
      decision: 'added',
    };

    addGoalToToday(goalToAdd);

    // Save decision to server (and receive recalculated goals if a fixed commitment changed)
    const decisionRes = await saveGoalDecision(
      currentGoal.goal_id,
      'added',
      currentGoalIndex,
      generatedGoals.length,
      edits?.start_time,
      edits?.title,
      edits?.priority,
      edits?.linked_activity,
      edits?.reason
    );

    const updatedGoalsFromServer =
      decisionRes?.updated_goals && Array.isArray(decisionRes.updated_goals) && decisionRes.updated_goals.length > 0
        ? decisionRes.updated_goals
        : undefined;

    const nextIndex = currentGoalIndex + 1;
    if (nextIndex < generatedGoals.length) {
      updateSession((prev) => ({
        ...prev,
        ...(updatedGoalsFromServer ? { generatedGoals: updatedGoalsFromServer } : {}),
        currentGoalIndex: nextIndex,
        goalDecisions: {
          ...(prev.goalDecisions || {}),
          [currentGoal.goal_id]: 'added',
        },
      }));
    } else {
      updateSession((prev) => ({
        ...prev,
        ...(updatedGoalsFromServer ? { generatedGoals: updatedGoalsFromServer } : {}),
        status: 'completed',
        currentScreen: 'completed',
        goalDecisions: {
          ...(prev.goalDecisions || {}),
          [currentGoal.goal_id]: 'added',
        },
      }));
    }
  };

  const handleSkipGoal = async () => {
    if (!session || !currentGoal) return;

    removeGoalFromToday(currentGoal.goal_id);

    // Save decision to server
    await saveGoalDecision(
      currentGoal.goal_id,
      'skipped',
      currentGoalIndex,
      generatedGoals.length
    );

    const nextIndex = currentGoalIndex + 1;
    if (nextIndex < generatedGoals.length) {
      updateSession((prev) => ({
        ...prev,
        currentGoalIndex: nextIndex,
        goalDecisions: {
          ...(prev.goalDecisions || {}),
          [currentGoal.goal_id]: 'skipped',
        },
      }));
    } else {
      updateSession((prev) => ({
        ...prev,
        status: 'completed',
        currentScreen: 'completed',
        goalDecisions: {
          ...(prev.goalDecisions || {}),
          [currentGoal.goal_id]: 'skipped',
        },
      }));
    }
  };

  // ─── Back Navigation ───

  const handleBack = () => {
    if (!session) return;

    if (session.currentScreen === 'activities') {
      setIsEntryView(true);
    } else if (session.currentScreen === 'activity_details') {
      if (session.currentActivityIndex > 0) {
        updateSession((prev) => ({
          ...prev,
          currentActivityIndex: prev.currentActivityIndex - 1,
        }));
      } else {
        updateSession((prev) => ({
          ...prev,
          currentScreen: 'activities',
        }));
      }
    } else if (session.currentScreen === 'adaptive_question') {
      if (dynamicQuestionIndex > 0) {
        setDynamicQuestionIndex((idx) => idx - 1);
      } else {
        const lastActIndex = Math.max(0, session.selectedActivities.length - 1);
        updateSession((prev) => ({
          ...prev,
          currentScreen: 'activity_details',
          currentActivityIndex: lastActIndex,
        }));
      }
    } else if (session.currentScreen === 'goal_review') {
      if (currentGoalIndex > 0) {
        updateSession((prev) => ({
          ...prev,
          currentGoalIndex: currentGoalIndex - 1,
        }));
      } else {
        updateSession((prev) => ({
          ...prev,
          currentScreen: 'adaptive_question',
        }));
        setDynamicQuestionIndex(Math.max(0, allQuestions.length - 1));
      }
    } else if (session.currentScreen === 'completed') {
      if (generatedGoals.length > 0) {
        updateSession((prev) => ({
          ...prev,
          currentScreen: 'goal_review',
          currentGoalIndex: Math.max(0, generatedGoals.length - 1),
        }));
      } else {
        setIsEntryView(true);
      }
    }
  };

  // ─── Progress ───

  const getProgressPercentage = (): number => {
    if (!session || isEntryView) return 0;
    if (session.currentScreen === 'completed') return 100;

    const totalSteps =
      1 +
      session.selectedActivities.length +
      allQuestions.length +
      (session.generatedGoals?.length || 5);

    let currentStep = 1;
    if (session.currentScreen === 'activity_details') {
      currentStep = 1 + session.currentActivityIndex + 1;
    } else if (session.currentScreen === 'adaptive_question') {
      currentStep = 1 + session.selectedActivities.length + dynamicQuestionIndex + 1;
    } else if (session.currentScreen === 'goal_loading') {
      currentStep = 1 + session.selectedActivities.length + allQuestions.length;
    } else if (session.currentScreen === 'goal_review') {
      currentStep = 1 + session.selectedActivities.length + allQuestions.length + currentGoalIndex + 1;
    }

    return Math.min(100, Math.round((currentStep / totalSteps) * 100));
  };

  const progress = getProgressPercentage();

  // Loading state
  if (sessionLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-3 border-emerald-200 border-t-emerald-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">Loading your session...</p>
        </div>
      </div>
    );
  }

  // Profile reuse prompt
  if (showProfileReuse && savedProfile) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col font-sans overflow-hidden">
        <header className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-extrabold tracking-wider text-slate-800 uppercase">
            Personal Air Advisor
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -mr-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            aria-label="Close Advisor"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-md mx-auto py-12">
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
            Same as before?
          </h2>
          <p className="text-xs text-slate-500 mb-6 leading-relaxed max-w-xs">
            We saved your household and equipment from last time.
          </p>

          <div className="w-full max-w-xs space-y-2 mb-6">
            {savedProfile.equipment.length > 0 && (
              <div className="bg-slate-50 rounded-xl px-3 py-2 text-xs text-slate-600 text-left">
                <span className="font-bold text-slate-700">Equipment:</span>{' '}
                {savedProfile.equipment.join(', ')}
              </div>
            )}
            {savedProfile.household.length > 0 && (
              <div className="bg-slate-50 rounded-xl px-3 py-2 text-xs text-slate-600 text-left">
                <span className="font-bold text-slate-700">Household:</span>{' '}
                {savedProfile.household.join(', ')}
              </div>
            )}
          </div>

          <div className="w-full flex flex-col gap-2.5 max-w-xs">
            <button
              type="button"
              onClick={() => handleProfileReuse(true)}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-sm transition cursor-pointer"
            >
              Yes, same
            </button>
            <button
              type="button"
              onClick={() => handleProfileReuse(false)}
              className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-xs transition cursor-pointer"
            >
              Change
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col font-sans overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {!isEntryView && session?.currentScreen !== 'goal_review' && !editingSingleGoal && !showPlanEditor && initialMode !== 'view_goals' && (
            <button
              type="button"
              onClick={handleBack}
              className="p-1.5 -ml-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <span className="text-xs font-extrabold tracking-wider text-slate-800 uppercase">
            Personal Air Advisor
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 -mr-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          aria-label="Close Advisor"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Thin Progress Bar */}
      {!isEntryView && session?.currentScreen !== 'completed' && session?.currentScreen !== 'goal_review' && (
        <div className="w-full h-1 bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-emerald-600 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Screen Body */}
      <main className="flex-1 flex flex-col px-4 sm:px-6 overflow-y-auto bg-slate-50/50">
        {editingSingleGoal ? (
          <GoalReviewScreen
            goal={{
              goal_id: editingSingleGoal.goal_id,
              title: editingSingleGoal.title,
              start_time: editingSingleGoal.start_time,
              duration_minutes: editingSingleGoal.duration_minutes,
              place_type: editingSingleGoal.place_type,
              linked_activity: editingSingleGoal.linked_activity,
              reason: editingSingleGoal.reason,
              tips: editingSingleGoal.tips || [],
              priority: editingSingleGoal.priority,
            }}
            currentIndex={0}
            totalGoals={1}
            availableActivities={session?.selectedActivities || []}
            decision={editingSingleGoal.decision || 'added'}
            hourlyAqi={hourlyAqi}
            isSingleEdit={true}
            onAdd={async (edits) => {
              await updateGoalOnServer(editingSingleGoal.goal_id, {
                status: editingSingleGoal.completed ? 'done' : 'added',
                ...(edits?.title ? { title: edits.title } : {}),
                ...(edits?.reason ? { reason: edits.reason } : {}),
                ...(edits?.start_time ? { start_time: edits.start_time } : {}),
                ...(edits?.duration_minutes ? { duration_minutes: edits.duration_minutes } : {}),
                ...(edits?.priority ? { priority: edits.priority } : {}),
                ...(edits?.linked_activity ? { linked_activity: edits.linked_activity } : {}),
              });
              onGoalsChanged?.();
              if (initialMode === 'edit_goal') {
                onClose();
              } else {
                setEditingSingleGoal(null);
              }
            }}
            onSkip={async () => {
              await updateGoalOnServer(editingSingleGoal.goal_id, { status: 'skipped' });
              onGoalsChanged?.();
              if (initialMode === 'edit_goal') {
                onClose();
              } else {
                setEditingSingleGoal(null);
              }
            }}
            onBack={() => {
              if (initialMode === 'edit_goal') {
                onClose();
              } else {
                setEditingSingleGoal(null);
              }
            }}
          />
        ) : showPlanEditor ? (
          <PlanEditorScreen
            hourlyAqi={hourlyAqi}
            onBack={() => {
              if (initialMode === 'edit_plan') {
                onClose();
              } else {
                setShowPlanEditor(false);
              }
            }}
            onEditGoal={(goal) => setEditingSingleGoal(goal)}
            onRunAdvisor={() => {
              setShowPlanEditor(false);
              handleStartOver();
            }}
            onGoalsChanged={() => onGoalsChanged?.()}
          />
        ) : isEntryView ? (
          <AdvisorEntryScreen
            status={session?.status || 'not_started'}
            onStart={handleStart}
            onContinue={handleContinue}
            onStartOver={handleStartOver}
            onViewGoals={handleViewGoals}
          />
        ) : session?.currentScreen === 'activities' ? (
          <QuestionActivities
            selectedActivities={session.selectedActivities}
            customEntries={session.customEntries || []}
            planningConstraints={session.planningConstraints || []}
            targetGoalCount={session.targetGoalCount}
            onChange={handleActivitiesChange}
            onTargetGoalCountChange={(count) =>
              updateSession((prev) => ({ ...prev, targetGoalCount: count }))
            }
            onAddCustomEntry={handleAddCustomEntry}
            onUpdateCustomEntry={handleUpdateCustomEntry}
            onRemoveCustomEntry={handleRemoveCustomEntry}
            onNext={handleActivitiesNext}
          />
        ) : session?.currentScreen === 'activity_details' ? (
          <QuestionActivityDetails
            activityName={session.selectedActivities[session.currentActivityIndex] || ''}
            activityIndex={session.currentActivityIndex}
            totalActivities={session.selectedActivities.length}
            details={
              session.activityDetails[session.selectedActivities[session.currentActivityIndex]] || {
                when: '',
                duration: '',
                can_move: '',
              }
            }
            onChange={handleActivityDetailChange}
            onNext={handleActivityDetailNext}
          />
        ) : session?.currentScreen === 'adaptive_question' && currentAdaptiveQuestion ? (
          <AdaptiveQuestion
            question={currentAdaptiveQuestion}
            value={session.questionAnswers[currentAdaptiveQuestion.question_id]}
            stepLabel={`Question ${dynamicQuestionIndex + 1} of ${allQuestions.length}`}
            isSubmitting={isSubmittingAi}
            onChange={handleAdaptiveAnswerChange}
            onNext={handleAdaptiveNext}
            onSkip={handleAdaptiveSkip}
          />
        ) : session?.currentScreen === 'goal_loading' ? (
          goalChoicePrompt ? (
            <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto text-center py-8 px-4">
              <h2 className="text-xl font-extrabold text-slate-900 mb-2">
                {goalChoicePrompt.mode === 'insufficient_activities'
                  ? 'Need more activities?'
                  : `Pick your top ${goalChoicePrompt.targetCount} activities`}
              </h2>
              <p className="text-xs text-slate-500 mb-5 leading-relaxed">
                {goalChoicePrompt.message}
              </p>

              {goalChoicePrompt.mode === 'needs_prioritization' && session && (
                <div className="w-full flex flex-wrap gap-2 justify-center mb-5">
                  {session.selectedActivities.map((act) => {
                    const picked = prioritizedPick.includes(act);
                    return (
                      <button
                        key={act}
                        type="button"
                        onClick={() => {
                          setPrioritizedPick((prev) =>
                            prev.includes(act)
                              ? prev.filter((a) => a !== act)
                              : prev.length < goalChoicePrompt.targetCount
                              ? [...prev, act]
                              : prev
                          );
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                          picked
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {act}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="w-full flex flex-col gap-2.5">
                {goalChoicePrompt.mode === 'insufficient_activities' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setGoalChoicePrompt(null);
                        updateSession((prev) => ({ ...prev, currentScreen: 'activities' }));
                      }}
                      className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm cursor-pointer"
                    >
                      Add more activities
                    </button>
                    {goalChoicePrompt.availableCount > 0 && (
                      <button
                        type="button"
                        onClick={() => session && requestGoalGeneration(session, { allowFewerGoals: true })}
                        className="w-full py-3 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-xs cursor-pointer"
                      >
                        Generate {goalChoicePrompt.availableCount}{' '}
                        {goalChoicePrompt.availableCount === 1 ? 'goal' : 'goals'} instead
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={prioritizedPick.length !== goalChoicePrompt.targetCount}
                    onClick={() =>
                      session && requestGoalGeneration(session, { prioritizedActivities: prioritizedPick })
                    }
                    className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl font-bold text-sm cursor-pointer"
                  >
                    Generate {goalChoicePrompt.targetCount} goals
                  </button>
                )}
              </div>
            </div>
          ) : (
            <GoalLoadingScreen
              error={goalLoadingError}
              onRetry={() => session && requestGoalGeneration(session)}
            />
          )
        ) : session?.currentScreen === 'goal_review' && currentGoal ? (
          <GoalReviewScreen
            goal={currentGoal}
            currentIndex={currentGoalIndex}
            totalGoals={generatedGoals.length}
            availableActivities={session.selectedActivities}
            hourlyAqi={hourlyAqi}
            decision={session?.goalDecisions?.[currentGoal.goal_id]}
            onAdd={handleAddGoal}
            onSkip={handleSkipGoal}
            onBack={handleBack}
            onRegenerate={() => session && requestGoalGeneration(session, { allowFewerGoals: true })}
          />
        ) : initialMode === 'view_goals' ? (
          <AdvisorCompletedScreen
            addedGoals={getTodayGoals()}
            hourlyAqi={hourlyAqi}
            onDone={onClose}
            onStartOver={handleStartOver}
            onEditGoal={(goal) => setEditingSingleGoal(goal)}
            onApplySuggestedTime={async (goal, newStartTime) => {
              await updateGoalOnServer(goal.goal_id, { start_time: newStartTime });
              setGoalsRefreshTick((t) => t + 1);
              onGoalsChanged?.();
            }}
            onAddGoal={() => setShowPlanEditor(true)}
          />
        ) : (
          <AdvisorCompletedScreen
            addedGoals={getTodayGoals()}
            hourlyAqi={hourlyAqi}
            onDone={onClose}
            onStartOver={handleStartOver}
            onEditGoal={(goal) => setEditingSingleGoal(goal)}
            onApplySuggestedTime={async (goal, newStartTime) => {
              await updateGoalOnServer(goal.goal_id, { start_time: newStartTime });
              setGoalsRefreshTick((t) => t + 1);
              onGoalsChanged?.();
            }}
            onAddGoal={() => setShowPlanEditor(true)}
            onReviewGoals={() =>
              updateSession((prev) => ({
                ...prev,
                currentScreen: 'goal_review',
                currentGoalIndex: 0,
              }))
            }
          />
        )}
      </main>
    </div>
  );
};
