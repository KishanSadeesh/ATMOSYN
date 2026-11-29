import { useState, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Clock,
  Check,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import {
  loadTodayGoalsFromServer,
  toggleGoalOnServer,
  getTodayGoals,
  toggleGoalCompleted,
  removeGoalFromToday,
  updateGoalOnServer,
} from '../../services/advisorStorage';
import { useAuth } from '../../contexts/AuthContext';
import { formatTime12h } from '../../utils/timeFormat';
import { GoalActionsMenu } from '../common/GoalActionsMenu';
import {
  DeleteGoalConfirmModal,
  shouldSkipDeleteConfirm,
  setSkipDeleteConfirm,
} from '../common/DeleteGoalConfirmModal';
import type { AdvisorStatus, DailyGoal } from '../../types/advisor';

interface AdvisorGoalsCardProps {
  status?: AdvisorStatus;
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

export function AdvisorGoalsCard({
  status = 'not_started',
  onOpenAdvisor,
  onEditPlan,
  onEditGoal,
  refreshTrigger,
  onGoalToggled,
}: AdvisorGoalsCardProps) {
  const { uid, loading: authLoading } = useAuth();
  const [goals, setGoals] = useState<DailyGoal[]>(() => getTodayGoals());
  const [loading, setLoading] = useState<boolean>(() => getTodayGoals().length === 0);
  const [goalPendingDelete, setGoalPendingDelete] = useState<DailyGoal | null>(null);

  useEffect(() => {
    if (authLoading || !uid) return;
    let cancelled = false;
    const loadGoals = async () => {
      try {
        const serverGoals = await loadTodayGoalsFromServer();
        if (!cancelled) setGoals(serverGoals);
      } catch {
        if (!cancelled) setGoals(getTodayGoals());
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadGoals();
    return () => {
      cancelled = true;
    };
  }, [refreshTrigger, authLoading, uid]);

  const handleToggle = async (id: string) => {
    const prevGoal = goals.find((g) => g.goal_id === id);
    const updated = toggleGoalCompleted(id);
    setGoals(updated);
    onGoalToggled?.();

    if (prevGoal) {
      await toggleGoalOnServer(id, prevGoal.completed);
      onGoalToggled?.();
    }
  };

  const executeDeleteGoal = async (goal: DailyGoal) => {
    const updated = removeGoalFromToday(goal.goal_id);
    setGoals(updated);
    onGoalToggled?.();
    await updateGoalOnServer(goal.goal_id, { status: 'skipped' });
    onGoalToggled?.();
  };

  const handleRequestDelete = (goal: DailyGoal) => {
    if (shouldSkipDeleteConfirm()) {
      executeDeleteGoal(goal);
    } else {
      setGoalPendingDelete(goal);
    }
  };

  const pendingGoals = goals.filter((g) => !g.completed);
  const completedGoals = goals.filter((g) => g.completed);

  const isInProgress = status === 'asking' || status === 'reviewing_goals';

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
      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2.5 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white ${
        isCompleted
          ? 'bg-white/90 hover:bg-white border-white/40'
          : 'bg-white hover:bg-emerald-50/40 border-white/60 shadow-xs'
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
              isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
            }`}
          >
            {goal.title}
          </span>
          <span className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{goal.reason}</span>
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="text-[10px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-600" />
              {formatTime12h(goal.start_time)}
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              {formatDuration(goal.duration_minutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Top-right 3-Dots Menu */}
      <GoalActionsMenu
        goalTitle={goal.title}
        onEdit={() => onEditGoal?.(goal)}
        onDelete={() => handleRequestDelete(goal)}
      />
    </div>
  );

  // State 1: Start of webpage (no goals created yet) -> Full-width green card with only Start button
  if (!loading && goals.length === 0) {
    return (
      <div className="w-full bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 text-[11px] font-semibold mb-3 border border-white/10 backdrop-blur-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>{isInProgress ? 'Plan in Progress' : 'Daily Air & Health Plan'}</span>
            </div>

            <h3 className="text-2xl font-bold tracking-tight text-white mb-1.5 leading-snug">
              Air &amp; Health Advisor
            </h3>

            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed max-w-xl">
              {isInProgress
                ? 'Your air & health check-in is saved. Continue right where you left off.'
                : 'Build a personalized, indoor-first routine calibrated to your local hourly air quality.'}
            </p>
          </div>

          <div className="shrink-0 flex flex-col items-start sm:items-end gap-2">
            <button
              type="button"
              onClick={onOpenAdvisor}
              className="px-6 py-3 bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition shadow-sm cursor-pointer active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>{isInProgress ? 'Continue' : 'Start Planning'}</span>
              <ArrowRight className="w-4 h-4 text-emerald-700" />
            </button>
            <span className="text-[11px] text-emerald-200/80 font-medium">
              Takes under 1 minute
            </span>
          </div>
        </div>
      </div>
    );
  }

  // State 2: Goals exist -> Full-width green card with Pending (left) + Completed (right) + Edit plan / View my goals (bottom right)
  return (
    <div className="w-full bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-2xl p-6 sm:p-7 shadow-md flex flex-col justify-between relative overflow-hidden">
      <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

      {/* Top Header */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/15">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 text-[11px] font-semibold mb-2 border border-white/10 backdrop-blur-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>Active Daily Plan</span>
          </div>

          <h3 className="text-xl font-bold tracking-tight text-white leading-snug">
            Air &amp; Health Advisor
          </h3>

          <p className="text-xs text-emerald-100/90 mt-0.5">
            Your daily air &amp; health routine is active and tailored to today&apos;s air quality.
          </p>
        </div>

        {!loading && (
          <span className="text-xs font-bold text-white bg-white/15 px-3 py-1 rounded-full border border-white/20 backdrop-blur-xs">
            {completedGoals.length}/{goals.length} done
          </span>
        )}
      </div>

      {/* Body: Pending (Left Column) & Completed (Right Column) */}
      {loading ? (
        <div className="relative z-10 py-10 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        </div>
      ) : (
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 py-5">
          {/* Left Column: Pending Goals */}
          <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex flex-col gap-2.5 backdrop-blur-xs">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                Pending ({pendingGoals.length})
              </span>
            </div>

            {pendingGoals.length === 0 ? (
              <div className="py-6 px-3 rounded-xl bg-white/10 border border-white/15 text-center text-xs font-medium text-emerald-50 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                <span>All tasks completed for today!</span>
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
                {pendingGoals.map((goal) => renderGoalCard(goal, false))}
              </div>
            )}
          </div>

          {/* Right Column: Completed Goals */}
          <div className="bg-white/10 border border-white/15 rounded-2xl p-4 flex flex-col gap-2.5 backdrop-blur-xs">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                Completed ({completedGoals.length})
              </span>
            </div>

            {completedGoals.length === 0 ? (
              <div className="py-6 px-3 rounded-xl bg-white/10 border border-white/15 text-center text-xs text-emerald-100/80">
                Completed tasks will appear here.
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-1">
                {completedGoals.map((goal) => renderGoalCard(goal, true))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer with bottom-right Edit plan & View my goals buttons */}
      <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-emerald-100/80 font-medium">
          Goals adapt to shifting outdoor air quality bands.
        </span>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={onEditPlan}
            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add goal</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdvisor}
            className="px-4 py-2 bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition shadow-sm cursor-pointer active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>View my goals</span>
            <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
          </button>
        </div>
      </div>

      {goalPendingDelete && (
        <DeleteGoalConfirmModal
          goalTitle={goalPendingDelete.title}
          onCancel={() => setGoalPendingDelete(null)}
          onConfirm={(dontAskAgain) => {
            if (dontAskAgain) {
              setSkipDeleteConfirm(true);
            }
            const target = goalPendingDelete;
            setGoalPendingDelete(null);
            executeDeleteGoal(target);
          }}
        />
      )}
    </div>
  );
}
