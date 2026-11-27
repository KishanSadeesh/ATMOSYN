import React from 'react';
import { CheckCircle2, RotateCcw, ArrowRight, ShieldCheck, Clock, Hourglass } from 'lucide-react';
import type { AdvisorAnswers } from '../../types/advisor';

interface AdvisorCompletedScreenProps {
  answers: AdvisorAnswers;
  onViewGoals: () => void;
  onStartOver: () => void;
}

export const AdvisorCompletedScreen: React.FC<AdvisorCompletedScreenProps> = ({
  answers,
  onViewGoals,
  onStartOver
}) => {
  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-6">
      {/* Header */}
      <div>
        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4 mx-auto shadow-xs">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight text-center mb-1">
          Your plan is ready.
        </h2>
        <p className="text-xs text-slate-500 text-center mb-6">
          Responses saved for today's indoor-first goals.
        </p>

        {/* Answers Summary Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4 text-left">
          {/* Activities Summary */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Activities ({answers.activities.length})
            </div>
            <div className="flex flex-col gap-2">
              {answers.activities.map((act) => {
                const details = answers.activityDetails[act];
                return (
                  <div
                    key={act}
                    className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-slate-800">{act}</span>
                    {details && (
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emerald-600" />
                          {details.when}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Hourglass className="w-3 h-3 text-emerald-600" />
                          {details.duration}
                        </span>
                        <span>•</span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          {details.flexibility}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Household & Equipment */}
          {(answers.household.length > 0 || answers.equipment.length > 0) && (
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              {answers.household.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Household
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {answers.household.map((h) => (
                      <span
                        key={h}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[11px] font-medium"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {answers.equipment.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Equipment
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {answers.equipment.map((eq) => (
                      <span
                        key={eq}
                        className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[11px] font-medium"
                      >
                        {eq}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          {answers.notes && (
            <div className="pt-2 border-t border-slate-100">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                Notes
              </div>
              <p className="text-xs text-slate-600 italic bg-slate-50 p-2.5 rounded-lg border border-slate-200/60">
                "{answers.notes}"
              </p>
            </div>
          )}
        </div>

        {/* Info notice about upcoming Module 4/5 */}
        <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>Responses ready for AI Goal Engine in Module 5.</span>
        </div>
      </div>

      {/* Actions */}
      <div className="pt-8 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onViewGoals}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Back to dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
          <span>Start over</span>
        </button>
      </div>
    </div>
  );
};
