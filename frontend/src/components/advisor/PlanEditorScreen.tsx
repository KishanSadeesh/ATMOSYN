import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, Loader2 } from 'lucide-react';
import type { GoalItem } from '../../types/advisor';
import type { HourlyAQIItem } from '../../types/aqi';
import { advisorApi } from '../../api/client';
import {
  createCustomGoalOnServer,
  getTodayDateString,
} from '../../services/advisorStorage';
import { GoalReviewScreen } from './GoalReviewScreen';

interface PlanEditorScreenProps {
  hourlyAqi?: HourlyAQIItem[];
  onBack: () => void;
  onEditGoal?: (goal: any) => void;
  onRunAdvisor: () => void;
  onGoalsChanged: () => void;
}

function getTomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function inferTimeFromWindow(win?: string | null): string {
  if (!win) return '09:00';
  const lower = win.toLowerCase();
  if (lower.includes('early')) return '06:00';
  if (lower.includes('morning')) return '08:30';
  if (lower.includes('afternoon')) return '14:00';
  if (lower.includes('evening')) return '17:30';
  if (lower.includes('night')) return '20:00';
  return '09:00';
}

export const PlanEditorScreen: React.FC<PlanEditorScreenProps> = ({
  hourlyAqi = [],
  onBack,
  onRunAdvisor,
  onGoalsChanged,
}) => {
  const todayStr = getTodayDateString();
  const tomorrowStr = getTomorrowDateString();

  const [rawGoalText, setRawGoalText] = useState('');
  const [dayChoice, setDayChoice] = useState<'today' | 'tomorrow' | 'custom'>('today');
  const [customDate, setCustomDate] = useState(tomorrowStr);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 2: AI-refined goal ready for the "Change this goal" card
  const [refinedGoal, setRefinedGoal] = useState<{
    goal: GoalItem;
    targetDate: string;
  } | null>(null);

  const handleAnalyzeAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = rawGoalText.trim();
    if (!text) {
      setErrorMsg('Please type a goal first.');
      return;
    }

    setAnalyzing(true);
    setErrorMsg(null);

    const chosenDate =
      dayChoice === 'today' ? todayStr : dayChoice === 'tomorrow' ? tomorrowStr : customDate;

    let refinedTitle = text;
    let detectedTime = '09:00';
    let detectedDuration = 30;
    let placeType: 'indoor' | 'outdoor_best_hour' | 'essential_precaution' = 'indoor';
    let targetDate = chosenDate;

    try {
      const parsedEntry = await advisorApi.parseCustomEntry({ text });
      const parsed = parsedEntry?.parsed;
      if (parsed) {
        if (parsed.description) {
          refinedTitle = parsed.description;
        }
        if (parsed.explicit_start_time) {
          detectedTime = parsed.explicit_start_time;
        } else if (parsed.explicit_time_window) {
          detectedTime = inferTimeFromWindow(parsed.explicit_time_window);
        }
        if (parsed.explicit_duration_minutes && parsed.explicit_duration_minutes > 0) {
          detectedDuration = parsed.explicit_duration_minutes;
        }
        if (parsed.environment === 'outdoor') {
          placeType = 'outdoor_best_hour';
        }
        if (parsed.explicit_date) {
          targetDate = parsed.explicit_date;
        }
      }
    } catch {
      // Fallback gracefully if AI parser fails
    } finally {
      setAnalyzing(false);
    }

    setRefinedGoal({
      targetDate,
      goal: {
        goal_id: `draft_${Date.now()}`,
        title: refinedTitle,
        start_time: detectedTime,
        duration_minutes: detectedDuration,
        place_type: placeType,
        linked_activity: refinedTitle,
        reason: targetDate === todayStr ? "Added to today's plan." : `Scheduled for ${targetDate}.`,
        tips: ['Check local air quality before heading out.'],
        priority: 'medium',
      },
    });
  };

  // Step 2: Reuse the exact same "Change this goal" card!
  if (refinedGoal) {
    return (
      <GoalReviewScreen
        goal={refinedGoal.goal}
        currentIndex={0}
        totalGoals={1}
        hourlyAqi={hourlyAqi}
        isSingleEdit={true}
        onBack={() => setRefinedGoal(null)}
        onSkip={() => setRefinedGoal(null)}
        onAdd={async (edits) => {
          const finalTitle = edits?.title || refinedGoal.goal.title;
          const finalTime = edits?.start_time || refinedGoal.goal.start_time;
          const finalDuration = edits?.duration_minutes || refinedGoal.goal.duration_minutes;
          const finalPriority = edits?.priority || refinedGoal.goal.priority;

          await createCustomGoalOnServer({
            title: finalTitle,
            start_time: finalTime,
            duration_minutes: finalDuration,
            place_type:
              refinedGoal.goal.place_type === 'outdoor_essential'
                ? 'essential_precaution'
                : refinedGoal.goal.place_type,
            priority: finalPriority,
            reason: refinedGoal.goal.reason,
            date: refinedGoal.targetDate,
          });
          onGoalsChanged();
          onBack();
        }}
      />
    );
  }

  // Step 1: Simple "Add Goal" prompt
  return (
    <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full py-6 px-3">
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 sm:p-7 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={onRunAdvisor}
            className="text-xs font-semibold text-slate-400 hover:text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Full AI Plan</span>
          </button>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mb-1">
            Add a goal
          </h2>
          <p className="text-xs text-slate-500">
            Type what you want to do — AI will auto-detect the title, time, and duration.
          </p>
        </div>

        <form onSubmit={handleAnalyzeAndNext} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              What&apos;s your goal?
            </label>
            <input
              type="text"
              autoFocus
              value={rawGoalText}
              onChange={(e) => setRawGoalText(e.target.value)}
              placeholder="e.g., Gym session at 7 am for 1 hour"
              maxLength={120}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          {/* When (Today / Tomorrow / Pick Date) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              For which day?
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {([
                { key: 'today', label: 'Today' },
                { key: 'tomorrow', label: 'Tomorrow' },
                { key: 'custom', label: 'Pick date' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDayChoice(opt.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    dayChoice === opt.key
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}

              {dayChoice === 'custom' && (
                <input
                  type="date"
                  min={todayStr}
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white"
                />
              )}
            </div>
          </div>

          {errorMsg && <p className="text-xs text-rose-600 font-semibold">{errorMsg}</p>}

          <button
            type="submit"
            disabled={analyzing}
            className="w-full py-3 px-5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl font-bold text-sm transition shadow-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing with AI...</span>
              </>
            ) : (
              <>
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
