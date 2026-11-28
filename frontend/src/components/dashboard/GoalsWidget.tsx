import { useState, useEffect } from 'react';
import { CalendarCheck, Sparkles, ArrowRight, Clock, Check } from 'lucide-react';
import { loadTodayGoalsFromServer, toggleGoalOnServer, getTodayGoals, toggleGoalCompleted } from '../../services/advisorStorage';
import { useAuth } from '../../contexts/AuthContext';
import type { DailyGoal } from '../../types/advisor';

interface GoalsWidgetProps {
  onOpenAdvisor?: () => void;
  refreshTrigger?: number;
}

export function GoalsWidget({ onOpenAdvisor, refreshTrigger }: GoalsWidgetProps) {
  const { uid, loading: authLoading } = useAuth();
  const [goals, setGoals] = useState<DailyGoal[]>([]);
  const [loading, setLoading] = useState(true);

  // Load goals from server once auth is ready and when refreshTrigger or uid changes
  useEffect(() => {
    if (authLoading || !uid) return;
    const loadGoals = async () => {
      setLoading(true);
      try {
        const serverGoals = await loadTodayGoalsFromServer();
        setGoals(serverGoals);
      } catch {
        // Fallback to cache
        setGoals(getTodayGoals());
      } finally {
        setLoading(false);
      }
    };
    loadGoals();
  }, [refreshTrigger, authLoading, uid]);

  const handleToggle = async (id: string) => {
    // Optimistic update locally
    const updated = toggleGoalCompleted(id);
    setGoals(updated);

    // Find the goal to determine new status
    const goal = updated.find((g) => g.goal_id === id);
    if (goal) {
      await toggleGoalOnServer(id, !goal.completed);
    }
  };

  const totalMinutes = goals.reduce((acc, g) => acc + g.duration_minutes, 0);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const totalTimeString = hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
  const completedCount = goals.filter((g) => g.completed).length;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
      {/* Widget Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          <span className="font-bold text-slate-800 text-sm">Today's Goals</span>
        </div>
        {goals.length > 0 ? (
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
            {completedCount}/{goals.length} done · {totalTimeString}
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
            Complete a quick check-in with your Personal Advisor to get customized indoor-first daily routines.
          </p>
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
      ) : (
        /* Goals List */
        <div className="py-4 flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
          {goals.map((goal) => {
            const isCompleted = goal.completed;
            return (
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
                className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isCompleted
                    ? 'bg-slate-50 border-slate-200/60 opacity-60'
                    : 'bg-white hover:bg-slate-50 border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label={isCompleted ? 'Mark incomplete' : 'Mark complete'}
                    className={`w-5 h-5 rounded-lg border flex items-center justify-center transition shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 hover:border-emerald-500 bg-white'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : null}
                  </button>

                  <div className="flex flex-col min-w-0">
                    <span
                      className={`text-xs font-bold truncate ${
                        isCompleted ? 'line-through text-slate-400' : 'text-slate-800'
                      }`}
                    >
                      {goal.title}
                    </span>
                    <span className="text-[11px] text-slate-400 truncate">{goal.reason}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    {goal.start_time}
                  </span>
                  <span className="text-[10px] text-slate-400">{goal.duration_minutes}m</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Widget Footer */}
      <div className="text-[11px] text-slate-400 text-center border-t border-slate-100 pt-2 flex items-center justify-between">
        <span>Goals adapt to shifting outdoor air quality bands.</span>
        {goals.length > 0 && (
          <button
            type="button"
            onClick={onOpenAdvisor}
            className="text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
          >
            Review plan
          </button>
        )}
      </div>
    </div>
  );
}
