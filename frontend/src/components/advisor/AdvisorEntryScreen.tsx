import React from 'react';
import { Sparkles, ArrowRight, RotateCcw, CheckCircle2 } from 'lucide-react';
import type { AdvisorState } from '../../types/advisor';

interface AdvisorEntryScreenProps {
  state: AdvisorState;
  onStart: () => void;
  onContinue: () => void;
  onStartOver: () => void;
  onViewGoals: () => void;
}

export const AdvisorEntryScreen: React.FC<AdvisorEntryScreenProps> = ({
  state,
  onStart,
  onContinue,
  onStartOver,
  onViewGoals
}) => {
  const isInProgress = state === 'asking';
  const isCompleted = state === 'completed';

  let title = "Let's plan your day.";
  let subtitle = "A few quick taps for indoor-first advice.";

  if (isInProgress) {
    title = "Welcome back.";
    subtitle = "Resume your daily plan right where you stopped.";
  } else if (isCompleted) {
    title = "Your plan is ready.";
    subtitle = "Review your choices or start fresh anytime.";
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

      {/* Title & Subtitle (strictly <= 8 words) */}
      <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
        {title}
      </h2>
      <p className="text-sm text-slate-500 mb-8 max-w-xs leading-relaxed">
        {subtitle}
      </p>

      {/* Buttons */}
      <div className="w-full flex flex-col gap-3">
        {isInProgress ? (
          <>
            <button
              onClick={onContinue}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onStartOver}
              className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" />
              <span>Start over</span>
            </button>
          </>
        ) : isCompleted ? (
          <>
            <button
              onClick={onViewGoals}
              className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.99] cursor-pointer"
            >
              <span>View goals</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onStartOver}
              className="w-full py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" />
              <span>Start over</span>
            </button>
          </>
        ) : (
          <button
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
