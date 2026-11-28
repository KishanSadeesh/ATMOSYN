import React, { useState } from 'react';
import { Sparkles, ArrowRight, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { AdvisorStatus } from '../../types/advisor';

interface AdvisorEntryScreenProps {
  status: AdvisorStatus;
  onStart: () => void;
  onContinue: () => void;
  onStartOver: () => void;
  onViewGoals: () => void;
}

export const AdvisorEntryScreen: React.FC<AdvisorEntryScreenProps> = ({
  status,
  onStart,
  onContinue,
  onStartOver,
  onViewGoals
}) => {
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const isInProgress = status === 'asking' || status === 'reviewing_goals';
  const isCompleted = status === 'completed';

  let title = "Let's plan your day.";
  let subtitle = "A few quick taps for indoor-first advice.";

  if (isInProgress) {
    title = "Welcome back.";
    subtitle = "Resume your daily plan right where you stopped.";
  } else if (isCompleted) {
    title = "Your plan is ready.";
    subtitle = "Review your choices or start fresh anytime.";
  }

  // Confirmation modal dialog for Start Over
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

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-md mx-auto py-12">
      {/* Icon Graphic */}
      <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-6 shadow-sm">
        {isCompleted ? (
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        ) : (
          <Sparkles className="w-8 h-8 text-emerald-600" />
        )}
      </div>

      {/* Title & Subtitle */}
      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
        {title}
      </h2>
      <p className="text-sm text-slate-500 mb-8 max-w-xs leading-relaxed">
        {subtitle}
      </p>

      {/* Primary and Secondary Actions */}
      <div className="w-full flex flex-col gap-3">
        {isInProgress ? (
          <>
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowConfirmReset(true)}
              className="w-full py-2.5 px-4 text-xs font-semibold text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start over</span>
            </button>
          </>
        ) : isCompleted ? (
          <>
            <button
              type="button"
              onClick={onViewGoals}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
            >
              <span>View my goals</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowConfirmReset(true)}
              className="w-full py-2.5 px-4 text-xs font-semibold text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start over</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onStart}
            className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
          >
            <span>Start</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
