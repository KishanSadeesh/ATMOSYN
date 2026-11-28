import { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Sparkles,
  ArrowRight,
  Clock,
  Check,
  Pencil,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  loadTodayGoalsFromServer,
  toggleGoalOnServer,
  getTodayGoals,
  toggleGoalCompleted,
} from '../../services/advisorStorage';
import { useAuth } from '../../contexts/AuthContext';
import type { DailyGoal } from '../../types/advisor';

interface GoalsWidgetProps {
  onOpenAdvisor?: () => void;
  onEditPlan?: () => void;
  onEditGoal?: (goal: DailyGoal) => void;
  refreshTrigger?: number;
  onGoalToggled?: () => void;
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function GoalsWidget({
  onOpenAdvisor,
  onEditPlan,
  onEditGoal,
  refreshTrigger,
  onGoalToggled,
}: GoalsWidgetProps) {
  const { uid, loading: authLoading } = useAuth();
  const [goals, setGoals] = useState<DailyGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);

  // Load goals from server once auth is ready and when refreshTrigger or uid changes
  useEffect(() => {
    if (authLoading || !uid) return;
    const loadGoals = async () => {
      setLoading(true);
      try {
        const serverGoals = await loadTodayGoalsFromServer();
        setGoals(serverGoals);
      } catch {
        setGoals(getTodayGoals());
      } finally {
        setLoading(false);
      }
    };
    loadGoals();
  }, [refreshTrigger, authLoading, uid]);

  const handleToggle = async (id: string) => {
    const prevGoal = goals.find((g) => g.goal_id === id);
    const updated = toggleGoalCompleted(id);
    setGoals(updated);
    onGoalToggled?.();

    if (prevGoal) {
      await toggleGoalOnServer(id, prevGoal.completed);
    }
  };

  const pendingGoals = goals.filter((g) => !g.completed);
  const completedGoals = goals.filter((g) => g.completed);

  const totalMinutes = goals.reduce((acc, g) => acc + g.duration_minutes, 0);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const totalTimeString = hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;

  const renderGoalCard = (goal: DailyGoal, isCompleted: boolean) => (
    <div
      key={goal.goal_id}
      role="checkbox"
      aria-checked={isCompleted}
      tabIndex={0}
      onClick={() => handleToggle(goal.goal_id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleToggle(goal.goal_id);
        }
      }}
      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2.5 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-600 ${
        isCompleted
          ? 'bg-slate-50/80 border-slate-200/70'
          : 'bg-white hover:bg-slate-50 border-slate-200 shadow-2xs'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          aria-label={isCompleted ? 'Mark pending' : 'Mark complete'}
          className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center transition shrink-0 cursor-pointer ${
            isCompleted
              ? 'bg-emerald-600 border-emerald-600 text-white'
              : 'border-slate-300 hover:border-emerald-500 bg-white'
          }`}
        >
          {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : null}
        </button>

        <div className="flex flex-col min-w-0 flex-1">
          <span
            className={`text-xs font-bold leading-snug ${
              isCompleted ? 'text-slate-500' : 'text-slate-800'
            }`}
          >
            {goal.title}
          </span>
          <span className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{goal.reason}</span>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-600" />
              {goal.start_time}
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              {formatDuration(goal.duration_minutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Top-right Edit Icon */}
      <button
        type="button"
        aria-label={`Edit ${goal.title}`}
        title="Edit goal"
        onClick={(e) => {
          e.stopPropagation();
          onEditGoal?.(goal);
        }}
        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition shrink-0 cursor-pointer"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
      {/* Widget Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          <span className="font-bold text-slate-800 text-sm">Today's Goals</span>
        </div>
        {goals.length > 0 ? (
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-100">
            {completedGoals.length}/{goals.length} done · {totalTimeString}
          </span>
        ) : (
          <span className="text-[11px] font-semibold text-slate-400">Indoor-First</span>
        )}
      </div>

      {/* Loading */}
      {loading ? (
        <div className="py-8 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-emerald-200 border-t-emerald-600 rounded-full animate-spin" />
        </div>
      ) : goals.length === 0 ? (
        /* Empty State */
        <div className="py-8 flex flex-col items-center justify-center text-center px-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <CalendarCheck className="w-6 h-6 text-slate-400" />
          </div>
          <h4 className="text-sm font-bold text-slate-800 mb-1">No goals yet</h4>
          <p className="text-xs text-slate-500 max-w-xs mb-4">
            Complete a quick check-in with your Personal Advisor or add a custom goal for today.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Plan with Advisor</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>
        </div>
      ) : (
        /* Google Tasks Style: Pending + Collapsible Completed Dropdown */
        <div className="py-3 flex flex-col gap-3 max-h-80 overflow-y-auto pr-1">
          {/* Pending Section */}
          <div>
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Pending ({pendingGoals.length})
              </span>
            </div>

            {pendingGoals.length === 0 ? (
              <div className="py-4 px-3 rounded-xl bg-emerald-50/60 border border-emerald-100 text-center text-xs font-medium text-emerald-700">
                All tasks completed for today!
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {pendingGoals.map((goal) => renderGoalCard(goal, false))}
              </div>
            )}
          </div>

          {/* Completed Dropdown Section */}
          {completedGoals.length > 0 && (
            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => setShowCompleted((prev) => !prev)}
                className="w-full flex items-center justify-between px-1.5 py-1.5 rounded-lg hover:bg-slate-50 text-xs font-bold text-slate-600 transition cursor-pointer"
                aria-expanded={showCompleted}
              >
                <span className="inline-flex items-center gap-1.5">
                  {showCompleted ? (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  )}
                  <span>Completed ({completedGoals.length})</span>
                </span>
                <span className="text-[11px] font-medium text-slate-400">
                  {showCompleted ? 'Hide' : 'Show'}
                </span>
              </button>

              {showCompleted && (
                <div className="flex flex-col gap-2 mt-1.5">
                  {completedGoals.map((goal) => renderGoalCard(goal, true))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Widget Footer */}
      <div className="text-[11px] text-slate-400 text-center border-t border-slate-100 pt-2.5 flex items-center justify-between">
        <span>Goals adapt to shifting outdoor air quality bands.</span>
        <button
          type="button"
          onClick={onEditPlan || onOpenAdvisor}
          className="text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
        >
          Edit plan
        </button>
      </div>
    </div>
  );
}
