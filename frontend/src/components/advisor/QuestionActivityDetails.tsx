import React from 'react';
import { Clock, Hourglass, Sliders, Check } from 'lucide-react';
import type { ActivityDetails } from '../../types/advisor';

interface QuestionActivityDetailsProps {
  activityName: string;
  activityIndex: number;
  totalActivities: number;
  details?: ActivityDetails;
  onChange: (details: ActivityDetails) => void;
  onNext: () => void;
}

const WHEN_OPTIONS = [
  'Early morning',
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
  'Flexible'
];

const DURATION_OPTIONS = [
  '<15 min',
  '15–30 min',
  '30–60 min',
  '1–2 h',
  '2 h+'
];

const FLEXIBILITY_OPTIONS = [
  'Fixed',
  'Can move'
];

export const QuestionActivityDetails: React.FC<QuestionActivityDetailsProps> = ({
  activityName,
  activityIndex,
  totalActivities,
  details = { when: 'Morning', duration: '30–60 min', flexibility: 'Can move' },
  onChange,
  onNext
}) => {
  const handleWhenSelect = (when: string) => {
    onChange({ ...details, when });
  };

  const handleDurationSelect = (duration: string) => {
    onChange({ ...details, duration });
  };

  const handleFlexibilitySelect = (flexibility: string) => {
    onChange({ ...details, flexibility });
  };

  const isComplete = details.when && details.duration && details.flexibility;

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      {/* Question Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Activity {activityIndex + 1} of {totalActivities}
          </span>
          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-extrabold truncate max-w-[200px]">
            {activityName}
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          When and how long?
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Set time, duration and flexibility.
        </p>

        {/* Compact Card with 3 Tap Rows */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-5">
          {/* Row 1: When? */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>When?</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {WHEN_OPTIONS.map((opt) => {
                const isSelected = details.when === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleWhenSelect(opt)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold text-center transition cursor-pointer border ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: How long? */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
              <Hourglass className="w-3.5 h-3.5 text-emerald-600" />
              <span>How long?</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {DURATION_OPTIONS.map((opt) => {
                const isSelected = details.duration === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleDurationSelect(opt)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold text-center transition cursor-pointer border ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Fixed or flexible? */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-600" />
              <span>Fixed or flexible?</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {FLEXIBILITY_OPTIONS.map((opt) => {
                const isSelected = details.flexibility === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleFlexibilitySelect(opt)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{opt}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-200" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action */}
      <div className="pt-8">
        <button
          type="button"
          onClick={onNext}
          disabled={!isComplete}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          {activityIndex + 1 < totalActivities ? 'Next activity' : 'Next'}
        </button>
      </div>
    </div>
  );
};
