import React from 'react';
import { Loader2, Sparkles, AlertCircle, RotateCw } from 'lucide-react';

interface GoalLoadingScreenProps {
  error?: string | null;
  onRetry?: () => void;
}

export const GoalLoadingScreen: React.FC<GoalLoadingScreenProps> = ({ error, onRetry }) => {
  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-sm mx-auto py-16 animate-in fade-in duration-300">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mb-6 shadow-xs">
          <AlertCircle className="w-8 h-8" />
        </div>

        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2">
          Planning stalled
        </h2>

        <p className="text-xs text-slate-500 max-w-xs leading-relaxed mb-6">
          {error || 'Could not generate daily goals. Your answers are safely preserved.'}
        </p>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="w-full py-3.5 px-6 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold text-xs shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
            <span>Retry goal planning</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-sm mx-auto py-16 animate-in fade-in duration-300">
      <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center mb-6 shadow-sm">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>

      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mb-2 flex items-center gap-2 justify-center">
        <span>Planning your day…</span>
        <Sparkles className="w-4 h-4 text-emerald-500 animate-pulse" />
      </h2>

      <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
        Calibrating neat indoor-first goals against current hourly air quality.
      </p>
    </div>
  );
};
