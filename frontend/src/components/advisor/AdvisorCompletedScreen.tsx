import { useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  CalendarCheck,
  ArrowRight,
  Pencil,
  Plus,
  Sparkles,
  Check,
} from 'lucide-react';
import { formatTime12h } from '../../utils/timeFormat';
import { analyzeGoalAgainstHourlyAqi } from '../../utils/aqiGoalAdvisor';
import type { DailyGoal } from '../../types/advisor';
import type { HourlyAQIItem } from '../../types/aqi';

interface AdvisorCompletedScreenProps {
  addedGoals: DailyGoal[];
  hourlyAqi?: HourlyAQIItem[];
  onDone: () => void;
  onStartOver: () => void;
  onReviewGoals?: () => void;
  onEditGoal?: (goal: DailyGoal) => void;
  onApplySuggestedTime?: (goal: DailyGoal, newStartTime: string) => Promise<void> | void;
  onAddGoal?: () => void;
}

export const AdvisorCompletedScreen: React.FC<AdvisorCompletedScreenProps> = ({
  addedGoals,
  hourlyAqi = [],
  onDone,
  onStartOver,
  onReviewGoals,
  onEditGoal,
  onApplySuggestedTime,
  onAddGoal,
}) => {
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Record<string, boolean>>({});
  const [acceptedSuggestions, setAcceptedSuggestions] = useState<Record<string, string>>({});
  const [applyingGoalId, setApplyingGoalId] = useState<string | null>(null);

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
          {totalGoals} {totalGoals === 1 ? 'goal' : 'goals'}
        </h2>
        <p className="text-xs text-slate-500 text-center mb-6">
          Saved to Today's Goals on your dashboard.
        </p>

        {/* Goals List */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-2.5 text-left max-h-[55vh] overflow-y-auto">
          {addedGoals.map((g) => {
            const analysis = analyzeGoalAgainstHourlyAqi(g.start_time, g.place_type, hourlyAqi);
            const isDismissed = Boolean(dismissedSuggestions[g.goal_id]);
            const acceptedTime = acceptedSuggestions[g.goal_id];
            const isApplying = applyingGoalId === g.goal_id;

            return (
              <div
                key={g.goal_id}
                className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex flex-col gap-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <span className="font-bold text-slate-800">{g.title}</span>
                    <span className="text-[11px] text-slate-400">{g.reason}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                      {formatTime12h(g.start_time)}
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

                {/* AI AQI Meter Comparison */}
                {analysis.status === 'suggest_change' && analysis.suggestedTime24 && !isDismissed && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex flex-col gap-2">
                    <div className="flex items-start gap-1.5 text-[11px] text-rose-900 font-medium leading-snug">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span>{analysis.statement}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onApplySuggestedTime && (
                        <button
                          type="button"
                          disabled={isApplying}
                          onClick={async () => {
                            setApplyingGoalId(g.goal_id);
                            try {
                              await onApplySuggestedTime(g, analysis.suggestedTime24!);
                              setAcceptedSuggestions((prev) => ({
                                ...prev,
                                [g.goal_id]: analysis.suggestedTime24!,
                              }));
                            } finally {
                              setApplyingGoalId(null);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Okay, move to {formatTime12h(analysis.suggestedTime24)}</span>
                        </button>
                      )}
                      {onEditGoal && (
                        <button
                          type="button"
                          onClick={() => onEditGoal(g)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[11px] transition cursor-pointer"
                        >
                          Not okay, change
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDismissedSuggestions((prev) => ({ ...prev, [g.goal_id]: true }))
                        }
                        className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-700 transition cursor-pointer"
                      >
                        Keep {formatTime12h(g.start_time)}
                      </button>
                    </div>
                  </div>
                )}

                {(analysis.status === 'good' || acceptedTime) && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-between gap-2 text-[11px] text-emerald-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span>
                        {acceptedTime
                          ? `Moved to ${formatTime12h(acceptedTime)} — aligned with cleaner air on the AQI meter.`
                          : analysis.statement}
                      </span>
                    </span>
                    {onEditGoal && (
                      <button
                        type="button"
                        onClick={() => onEditGoal(g)}
                        className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 shrink-0 cursor-pointer"
                      >
                        Change
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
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
