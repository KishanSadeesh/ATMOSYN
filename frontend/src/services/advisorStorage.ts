/**
 * advisorStorage.ts — Module 7 rewrite
 *
 * This module now talks to the backend API for all persistence.
 * Local storage is used only as a temporary cache between renders
 * (not as the source of truth — Firestore is).
 */
import type { AdvisorSession, DailyGoal } from '../types/advisor';
import { sessionApi, goalsApi } from '../api/client';

const CACHE_KEY = 'urban_air_advisor_cache';
const GOALS_CACHE_KEY = 'urban_air_goals_cache';

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ─── Cache helpers (fast reads between API calls) ───

function setCachedSession(session: AdvisorSession | null): void {
  try {
    if (session) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(CACHE_KEY);
    }
  } catch {}
}

function getCachedSession(): AdvisorSession | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const session: AdvisorSession = JSON.parse(raw);
    if (session.date !== getTodayDateString()) {
      session.status = 'expired';
    }
    return session;
  } catch {
    return null;
  }
}

// ─── Server-backed session operations ───

/** Load today's session from the server and cache it */
export async function loadSessionFromServer(): Promise<AdvisorSession | null> {
  try {
    const data = await sessionApi.getSession();
    const session = serverToLocalSession(data);
    setCachedSession(session);
    return session;
  } catch (err) {
    console.error('Failed to load session from server:', err);
    return getCachedSession();
  }
}

/** Start a new session on the server */
export async function startNewSession(): Promise<AdvisorSession> {
  const data = await sessionApi.startSession();
  const session = serverToLocalSession(data);
  setCachedSession(session);
  return session;
}

/** Save session state to the server */
export async function saveSessionToServer(session: AdvisorSession): Promise<void> {
  setCachedSession(session); // Optimistic local cache
  try {
    await sessionApi.saveAnswer({
      currentStep: session.currentScreen,
      currentActivityIndex: session.currentActivityIndex,
      selectedActivities: session.selectedActivities,
      customEntries: session.customEntries,
      planningConstraints: session.planningConstraints,
      activityDetails: session.activityDetails,
      questionAnswers: session.questionAnswers,
      followupCount: session.followupCount,
      askedQuestionIds: session.askedQuestionIds,
      skippedQuestionIds: session.skippedQuestionIds,
      askedQuestionKeys: session.askedQuestionKeys,
      currentQuestionId: session.currentQuestionId,
      sessionVersion: session.sessionVersion,
      generatedQuestions: session.generatedQuestions,
    });
  } catch (err) {
    console.error('Failed to save session to server:', err);
  }
}

/** Save generated goals to the server session */
export async function saveGoalsToServer(
  goals: any[],
  aqiSnapshot?: { aqi: number; band: string },
  weatherSnapshot?: Record<string, any>
): Promise<void> {
  try {
    await sessionApi.saveGoals({ goals, aqiSnapshot, weatherSnapshot });
  } catch (err) {
    console.error('Failed to save goals to server:', err);
  }
}

/** Record a goal decision (Add/Skip) on the server */
export async function saveGoalDecision(
  goalId: string,
  decision: 'added' | 'skipped',
  currentGoalIndex: number,
  totalGoals: number,
  modifiedStartTime?: string,
  modifiedTitle?: string,
  modifiedPriority?: 'high' | 'medium' | 'low',
  modifiedLinkedActivity?: string,
  modifiedReason?: string
): Promise<any> {
  try {
    return await sessionApi.goalDecision(goalId, {
      decision,
      modified_start_time: modifiedStartTime,
      modified_title: modifiedTitle,
      modified_reason: modifiedReason,
      modified_priority: modifiedPriority,
      modified_linked_activity: modifiedLinkedActivity,
      current_goal_index: currentGoalIndex,
      total_goals: totalGoals,
    });
  } catch (err) {
    console.error('Failed to save goal decision:', err);
    return null;
  }
}

// ─── Today's Goals (server-backed) ───

/** Map server goal object to DailyGoal */
function mapServerGoal(g: any): DailyGoal {
  return {
    goal_id: g.goalId,
    title: g.title,
    start_time: g.startTime,
    duration_minutes: g.durationMinutes,
    place_type: g.placeType,
    linked_activity: g.linkedActivity,
    reason: g.reason,
    tips: g.tips || [],
    priority: g.priority,
    completed: g.status === 'done',
    date: g.date,
    created_at: g.createdAt,
    completed_at: g.completedAt,
    decision: g.status === 'done' ? 'added' : g.status,
  };
}

/** Load today's goals from the server */
export async function loadTodayGoalsFromServer(): Promise<DailyGoal[]> {
  try {
    const data = await goalsApi.getToday();
    const goals: DailyGoal[] = (data.goals || []).map(mapServerGoal);
    // Cache locally
    try {
      localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(goals));
    } catch {}
    return goals;
  } catch (err) {
    console.error('Failed to load goals from server:', err);
    // Fallback to cache
    try {
      const raw = localStorage.getItem(GOALS_CACHE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}

/** Load upcoming goals (after today) from the server */
export async function loadUpcomingGoalsFromServer(): Promise<DailyGoal[]> {
  try {
    const data = await goalsApi.getUpcoming();
    return (data.goals || []).map(mapServerGoal);
  } catch (err) {
    console.error('Failed to load upcoming goals from server:', err);
    return [];
  }
}

/** Create a custom goal on the server (today or upcoming) */
export async function createCustomGoalOnServer(payload: {
  title: string;
  start_time: string;
  duration_minutes: number;
  place_type?: 'indoor' | 'outdoor_best_hour' | 'essential_precaution';
  linked_activity?: string;
  reason?: string;
  priority?: 'high' | 'medium' | 'low';
  date?: string;
}): Promise<DailyGoal | null> {
  try {
    const created = await goalsApi.createGoal(payload);
    const mapped = mapServerGoal(created);
    const todayStr = getTodayDateString();
    if (!mapped.date || mapped.date === todayStr) {
      addGoalToToday(mapped);
    }
    return mapped;
  } catch (err) {
    console.error('Failed to create custom goal on server:', err);
    return null;
  }
}

/** Update goal fields or status on the server */
export async function updateGoalOnServer(
  goalId: string,
  payload: {
    status?: 'added' | 'done' | 'skipped';
    title?: string;
    start_time?: string;
    duration_minutes?: number;
    place_type?: 'indoor' | 'outdoor_best_hour' | 'essential_precaution';
    linked_activity?: string;
    reason?: string;
    priority?: 'high' | 'medium' | 'low';
    date?: string;
  }
): Promise<DailyGoal | null> {
  try {
    const updated = await goalsApi.updateGoal(goalId, payload);
    const mapped = mapServerGoal(updated);
    if (payload.status === 'skipped') {
      removeGoalFromToday(goalId);
    } else {
      const todayStr = getTodayDateString();
      if (!mapped.date || mapped.date === todayStr) {
        addGoalToToday(mapped);
      }
    }
    return mapped;
  } catch (err) {
    console.error('Failed to update goal on server:', err);
    return null;
  }
}

/** Toggle goal done/added on the server */
export async function toggleGoalOnServer(goalId: string, currentlyDone: boolean): Promise<void> {
  try {
    await goalsApi.updateGoal(goalId, currentlyDone ? 'added' : 'done');
  } catch (err) {
    console.error('Failed to toggle goal on server:', err);
  }
}

// ─── Legacy compatibility (for immediate read without async) ───

export function getAdvisorSession(): AdvisorSession | null {
  return getCachedSession();
}

export function saveAdvisorSession(session: AdvisorSession): void {
  setCachedSession(session);
}

export function clearAdvisorSession(): void {
  setCachedSession(null);
}

export function createInitialSession(): AdvisorSession {
  const session: AdvisorSession = {
    sessionId: `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    date: getTodayDateString(),
    status: 'asking',
    currentScreen: 'activities',
    currentActivityIndex: 0,
    currentGoalIndex: 0,
    goalDecisions: {},
    selectedActivities: [],
    customEntries: [],
    planningConstraints: [],
    activityDetails: {},
    questionAnswers: {},
    followupCount: 0,
    askedQuestionIds: [],
    skippedQuestionIds: [],
    askedQuestionKeys: [],
    generatedQuestions: [],
    generatedGoals: [],
    updatedAt: new Date().toISOString(),
  };
  setCachedSession(session);
  return session;
}

export function getTodayGoals(): DailyGoal[] {
  try {
    const raw = localStorage.getItem(GOALS_CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveTodayGoals(goals: DailyGoal[]): void {
  try {
    const sorted = [...goals].sort((a, b) => a.start_time.localeCompare(b.start_time));
    localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(sorted));
  } catch {}
}

export function addGoalToToday(goal: DailyGoal): DailyGoal[] {
  const current = getTodayGoals();
  const filtered = current.filter((g) => g.goal_id !== goal.goal_id);
  filtered.push({
    ...goal,
    created_at: goal.created_at || new Date().toISOString(),
  });
  saveTodayGoals(filtered);
  return getTodayGoals();
}

export function removeGoalFromToday(goalId: string): DailyGoal[] {
  const current = getTodayGoals();
  const filtered = current.filter((g) => g.goal_id !== goalId);
  saveTodayGoals(filtered);
  return filtered;
}

export function toggleGoalCompleted(goalId: string): DailyGoal[] {
  const current = getTodayGoals();
  const updated = current.map((g) => {
    if (g.goal_id === goalId) {
      const isCompleted = !g.completed;
      return {
        ...g,
        completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : undefined,
      };
    }
    return g;
  });
  saveTodayGoals(updated);
  return updated;
}

export function clearTodayGoals(): void {
  try {
    localStorage.removeItem(GOALS_CACHE_KEY);
  } catch {}
}

// ─── Conversion helpers ───

function serverToLocalSession(data: any): AdvisorSession {
  return {
    sessionId: data.sessionId || '',
    date: data.date || getTodayDateString(),
    status: data.state || 'not_started',
    currentScreen: data.currentStep || 'activities',
    currentActivityIndex: data.currentActivityIndex || 0,
    currentGoalIndex: data.currentGoalIndex || 0,
    goalDecisions: data.goalDecisions || {},
    selectedActivities: data.selectedActivities || [],
    customEntries: data.customEntries || [],
    planningConstraints: data.planningConstraints || [],
    activityDetails: data.activityDetails || {},
    questionAnswers: data.answers || {},
    followupCount: data.followupCount || 0,
    askedQuestionIds: data.askedQuestionIds || [],
    skippedQuestionIds: data.skippedQuestionIds || [],
    askedQuestionKeys: data.askedQuestionKeys || [],
    currentQuestionId: data.currentQuestionId,
    sessionVersion: data.sessionVersion || 1,
    generatedQuestions: data.generatedQuestions || [],
    generatedGoals: data.generatedGoals || [],
    aqiSnapshot: data.aqiSnapshot,
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
}
