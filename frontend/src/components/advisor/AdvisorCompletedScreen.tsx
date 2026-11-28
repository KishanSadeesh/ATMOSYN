import { useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  CalendarCheck,
  ArrowRight,
  Pencil,
  Plus,
} from 'lucide-react';
import type { DailyGoal } from '../../types/advisor';

interface AdvisorCompletedScreenProps {
  addedGoals: DailyGoal[];
  onDone: () => void;
  onStartOver: () => void;
  onReviewGoals?: () => void;
  onEditGoal?: (goal: DailyGoal) => void;
  onAddGoal?: () => void;
}

export const AdvisorCompletedScreen: React.FC<AdvisorCompletedScreenProps> = ({
  addedGoals,
  onDone,
  onStartOver,
  onReviewGoals,
  onEditGoal,
  onAddGoal,
}) => {
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  // Start Over Confirmation
  if (showConfirmReset) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-sm mx-auto py-12">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-5 shadow-xs">
          <AlertTriangle className="w-7 h-7 text-amber-600" />
        </div>

        <h3 className="text-xl font-extrabold text-slate-900 tracking-tight mb-1">
          Discard current plan?
        </h3>
        <p className="text-xs text-slate-500 mb-6 leading-relaxed">
          All today's answers and goals will be cleared.
        </p>

        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowConfirmReset(false);
              onStartOver();
            }}
            className="w-full py-3.5 px-6 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-bold text-xs shadow-xs transition cursor-pointer"
          >
            Yes, start over
          </button>
          <button
            type="button"
            onClick={() => setShowConfirmReset(false)}
            className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-xs transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const totalGoals = addedGoals.length;
  const totalMinutes = addedGoals.reduce((acc, g) => acc + g.duration_minutes, 0);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const timeSummary = hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;

  // CASE 1: EVERYTHING SKIPPED ("No goals added.")
  if (totalGoals === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-sm mx-auto py-12">
        <div className="w-16 h-16 rounded-3xl bg-slate-100 text-slate-400 flex items-center justify-center mb-6 shadow-xs">
          <CalendarCheck className="w-8 h-8" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          No goals added.
        </h2>
        <p className="text-xs text-slate-500 mb-8 max-w-xs leading-relaxed">
          You skipped all suggested routines. You can start over to adjust your answers or return to the dashboard.
        </p>

        <div className="w-full flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setShowConfirmReset(true)}
            className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Start over</span>
          </button>

          <button
            type="button"
            onClick={onDone}
            className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-xs transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  // CASE 2: GOALS ADDED ("5 goals · 2 h 10 min")
  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-6">
      {/* Header */}
      <div>
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4 mx-auto shadow-xs">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-center mb-1">
          {totalGoals} {totalGoals === 1 ? 'goal' : 'goals'} · {timeSummary}
        </h2>
        <p className="text-xs text-slate-500 text-center mb-6">
          Saved to Today's Goals on your dashboard.
        </p>

        {/* Goals List */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-2.5 text-left max-h-[50vh] overflow-y-auto">
          {addedGoals.map((g) => (
            <div
              key={g.goal_id}
              className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-start justify-between text-xs gap-2"
            >
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <span className="font-bold text-slate-800">{g.title}</span>
                <span className="text-[11px] text-slate-400">{g.reason}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                  {g.start_time}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {g.duration_minutes}m
                </span>
                {onEditGoal && (
                  <button
                    type="button"
                    onClick={() => onEditGoal(g)}
                    title="Edit goal"
                    aria-label={`Edit ${g.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="pt-8 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onDone}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Confirm & Done</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {onAddGoal && (
          <button
            type="button"
            onClick={onAddGoal}
            className="w-full py-2.5 px-4 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add more goals / Edit plan</span>
          </button>
        )}

        {onReviewGoals && !onEditGoal && (
          <button
            type="button"
            onClick={onReviewGoals}
            className="w-full py-2.5 px-4 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition cursor-pointer"
          >
            Review or edit goals
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowConfirmReset(true)}
          className="w-full py-2.5 px-4 text-xs font-semibold text-slate-400 hover:text-slate-600 transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Start over</span>
        </button>
      </div>
    </div>
  );
};
