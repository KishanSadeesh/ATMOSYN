import { useState, useEffect } from 'react';
import { Target, Check, Clock, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import {
  loadTodayGoalsFromServer,
  toggleGoalOnServer,
  getTodayGoals,
  toggleGoalCompleted,
} from '../../services/advisorStorage';
import { useAuth } from '../../contexts/AuthContext';
import { formatTime12h } from '../../utils/timeFormat';
import type { DailyGoal } from '../../types/advisor';

interface CurrentGoalBannerProps {
  onOpenAdvisor: () => void;
  refreshTrigger: number;
  onGoalToggled: () => void;
}

/** Parse "HH:MM" or "h:mm AM/PM" into { hours, minutes }. */
function parseTimeParts(startTime: string | undefined): { hours: number; minutes: number } | null {
  if (!startTime) return null;
  const match = startTime.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toLowerCase();

  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
}

/**
 * Resolve the actual scheduled Date for a goal.
 * If the goal was created after its scheduled time-of-day (e.g. created in the
 * evening for a morning slot), shift it to the next day.
 */
function getScheduledDateTime(goal: DailyGoal): Date | null {
  const time = parseTimeParts(goal.start_time);
  if (!time) return null;

  let created: Date | null = null;
  if (goal.created_at) {
    const parsed = new Date(goal.created_at);
    if (!Number.isNaN(parsed.getTime())) created = parsed;
  }

  // Fallback to goal.date (YYYY-MM-DD) at local start of day if created_at is absent
  let baseDate: Date;
  if (created) {
    baseDate = new Date(created.getFullYear(), created.getMonth(), created.getDate());
  } else if (goal.date) {
    const [y, m, d] = goal.date.split('-').map(Number);
    baseDate = y && m && d ? new Date(y, m - 1, d) : new Date();
  } else {
    baseDate = new Date();
  }

  const scheduled = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    time.hours,
    time.minutes,
    0,
    0
  );

  // If created after this time-of-day, the goal is meant for tomorrow
  if (created && scheduled.getTime() < created.getTime()) {
    scheduled.setDate(scheduled.getDate() + 1);
  }

  return scheduled;
}

/** Format delay duration in minutes into a concise human-readable string. */
function formatDelay(delayMinutes: number): string {
  if (delayMinutes <= 0) return 'Time reached';
  const hrs = Math.floor(delayMinutes / 60);
  const mins = delayMinutes % 60;
  if (hrs > 0 && mins > 0) return `Delayed by ${hrs}h ${mins}m`;
  if (hrs > 0) return `Delayed by ${hrs}h`;
  return `Delayed by ${mins}m`;
}

export function CurrentGoalBanner({
  onOpenAdvisor,
  refreshTrigger,
  onGoalToggled,
}: CurrentGoalBannerProps) {
  const { uid, loading: authLoading } = useAuth();
  const [goals, setGoals] = useState<DailyGoal[]>(() => getTodayGoals());
  const [initialLoading, setInitialLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  // Keep current time updated every 30s so delay status updates automatically
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setGoals(getTodayGoals());
    if (authLoading || !uid) return;
    let cancelled = false;
    const loadGoals = async () => {
      try {
        const serverGoals = await loadTodayGoalsFromServer();
        if (!cancelled) setGoals(serverGoals);
      } catch {
        if (!cancelled) setGoals(getTodayGoals());
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    };
    loadGoals();
    return () => {
      cancelled = true;
    };
  }, [refreshTrigger, authLoading, uid]);

  if (initialLoading && goals.length === 0) {
    return null;
  }

  // Sort by actual scheduled DateTime so tonight's goals come before tomorrow morning's
  const sortedGoals = [...goals].sort((a, b) => {
    const aDate = getScheduledDateTime(a);
    const bDate = getScheduledDateTime(b);
    if (aDate && bDate) return aDate.getTime() - bDate.getTime();
    return (a.start_time || '').localeCompare(b.start_time || '');
  });

  const currentGoal = sortedGoals.find((g) => !g.completed);
  const allCompleted = goals.length > 0 && !currentGoal;

  const handleCompleteCurrent = async (goalId: string) => {
    const updated = toggleGoalCompleted(goalId);
    setGoals(updated);
    // currentlyDone = false -> sends 'done' to server
    await toggleGoalOnServer(goalId, false);
    onGoalToggled();
  };

  if (goals.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <span>
            <strong className="text-slate-800">Today&apos;s Focus:</strong> No goal set yet for today.
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAdvisor}
          className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span>Set a Goal</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  if (allCompleted) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 shadow-xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-900 font-medium">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Check className="w-4 h-4 stroke-[3]" />
          </div>
          <span>
            <strong>All done for today!</strong> You completed all {goals.length} air-smart goals.
          </span>
        </div>
      </div>
    );
  }

  const scheduledAt = getScheduledDateTime(currentGoal!);
  const delayMinutes = scheduledAt
    ? Math.floor((now.getTime() - scheduledAt.getTime()) / 60000)
    : -1;
  const isDelayed = scheduledAt !== null && delayMinutes >= 0;

  const isTomorrow =
    scheduledAt !== null &&
    (scheduledAt.getFullYear() > now.getFullYear() ||
      scheduledAt.getMonth() > now.getMonth() ||
      scheduledAt.getDate() > now.getDate());

  return (
    <div
      className={`border rounded-2xl px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
        isDelayed
          ? 'bg-rose-50 border-rose-300'
          : 'bg-gradient-to-r from-blue-50/80 via-teal-50/70 to-emerald-50/80 border-emerald-200/80'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs ${
            isDelayed
              ? 'bg-rose-100 border-rose-200 text-rose-600'
              : 'bg-white border-emerald-200 text-emerald-600'
          }`}
        >
          {isDelayed ? <AlertCircle className="w-4 h-4" /> : <Target className="w-4 h-4" />}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isDelayed ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {isDelayed ? 'Delayed Goal' : 'Current Goal'}
            </span>

            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                isDelayed
                  ? 'text-rose-700 bg-white border-rose-200'
                  : 'text-slate-600 bg-white/80 border-slate-200/80'
              }`}
            >
              <Clock className={`w-3 h-3 ${isDelayed ? 'text-rose-600' : 'text-emerald-600'}`} />
              {isTomorrow ? 'Tomorrow · ' : ''}
              {formatTime12h(currentGoal!.start_time)} · {currentGoal!.duration_minutes}m
            </span>

            {isDelayed && (
              <span className="inline-flex items-center text-[11px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded-full">
                {formatDelay(delayMinutes)}
              </span>
            )}
          </div>

          <p className={`text-sm font-bold truncate mt-0.5 ${isDelayed ? 'text-rose-950' : 'text-slate-900'}`}>
            {currentGoal!.title}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => handleCompleteCurrent(currentGoal!.goal_id)}
        className={`px-3.5 py-2 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer shrink-0 self-end sm:self-auto ${
          isDelayed ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
        }`}
      >
        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Mark Done</span>
      </button>
    </div>
  );
}
