import React, { useState, useEffect } from 'react';
import {
  Plus,
  Calendar,
  Clock,
  Pencil,
  Sparkles,
  CheckCircle2,
  CalendarDays,
  ArrowLeft,
} from 'lucide-react';
import type { DailyGoal } from '../../types/advisor';
import {
  createCustomGoalOnServer,
  loadTodayGoalsFromServer,
  loadUpcomingGoalsFromServer,
  getTodayDateString,
} from '../../services/advisorStorage';

interface PlanEditorScreenProps {
  onBack: () => void;
  onEditGoal: (goal: DailyGoal) => void;
  onRunAdvisor: () => void;
  onGoalsChanged: () => void;
}

function getTomorrowDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const PlanEditorScreen: React.FC<PlanEditorScreenProps> = ({
  onBack,
  onEditGoal,
  onRunAdvisor,
  onGoalsChanged,
}) => {
  const todayStr = getTodayDateString();
  const tomorrowStr = getTomorrowDateString();

  const [todayGoals, setTodayGoals] = useState<DailyGoal[]>([]);
  const [upcomingGoals, setUpcomingGoals] = useState<DailyGoal[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Goal Form state
  const [dayChoice, setDayChoice] = useState<'today' | 'tomorrow' | 'custom'>('today');
  const [customDate, setCustomDate] = useState(tomorrowStr);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [placeType, setPlaceType] = useState<'indoor' | 'outdoor_best_hour' | 'essential_precaution'>('indoor');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [tGoals, uGoals] = await Promise.all([
        loadTodayGoalsFromServer(),
        loadUpcomingGoalsFromServer(),
      ]);
      setTodayGoals(tGoals);
      setUpcomingGoals(uGoals);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a goal title.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const targetDate =
      dayChoice === 'today' ? todayStr : dayChoice === 'tomorrow' ? tomorrowStr : customDate;

    const created = await createCustomGoalOnServer({
      title: title.trim(),
      start_time: startTime,
      duration_minutes: durationMinutes,
      place_type: placeType,
      priority,
      reason: reason.trim() || (dayChoice === 'today' ? 'Added to today’s plan.' : 'Scheduled for upcoming day.'),
      date: targetDate,
    });

    setSaving(false);

    if (created) {
      setTitle('');
      setReason('');
      setSuccessMsg(
        dayChoice === 'today' ? 'Added to Today’s Goals!' : `Scheduled for ${targetDate}!`
      );
      await fetchAll();
      onGoalsChanged();
    } else {
      setErrorMsg('Could not save goal. Please try again.');
    }
  };

  return (
    <div className="flex-1 flex flex-col max-w-2xl mx-auto w-full py-6 px-2 sm:px-4 gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </button>

        <button
          type="button"
          onClick={onRunAdvisor}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span>Re-plan with AI Advisor</span>
        </button>
      </div>

      {/* Add Goal Card (Same Day or Upcoming) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Add a New Goal</h2>
            <p className="text-xs text-slate-500">Add an activity for today or schedule an upcoming day.</p>
          </div>
        </div>

        <form onSubmit={handleAddGoal} className="flex flex-col gap-4">
          {/* Day Selector: Today / Tomorrow / Pick Date */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1.5">When</label>
            <div className="flex flex-wrap items-center gap-2">
              {([
                { key: 'today', label: 'Today' },
                { key: 'tomorrow', label: 'Tomorrow' },
                { key: 'custom', label: 'Pick a date' },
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

          {/* Goal Title */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">
              Goal Title
            </label>
            <input
              type="text"
              placeholder="e.g., Evening indoor yoga, Grocery trip, Morning walk..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Time, Duration, Environment */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Duration (minutes)
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-800"
              >
                {[15, 30, 45, 60, 90, 120, 180].map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} hr`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Setting
              </label>
              <select
                value={placeType}
                onChange={(e) =>
                  setPlaceType(e.target.value as 'indoor' | 'outdoor_best_hour' | 'essential_precaution')
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-800"
              >
                <option value="indoor">Indoor</option>
                <option value="outdoor_best_hour">Outdoor (Best hour)</option>
                <option value="essential_precaution">Essential travel</option>
              </select>
            </div>
          </div>

          {/* Priority & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Priority</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['high', 'medium', 'low'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 rounded-xl text-[11px] font-bold capitalize border cursor-pointer ${
                      priority === p
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                placeholder="Why or any reminder..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={100}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 focus:outline-hidden focus:border-emerald-500"
              />
            </div>
          </div>

          {errorMsg && <p className="text-xs text-rose-600 font-semibold">{errorMsg}</p>}
          {successMsg && (
            <p className="text-xs text-emerald-700 font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successMsg}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-bold text-xs shadow-xs transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Adding...' : 'Add Goal'}</span>
          </button>
        </form>
      </div>

      {/* Existing Today & Upcoming Goals */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Today&apos;s Goals ({todayGoals.length})
          </h3>
        </div>

        {loading ? (
          <div className="py-4 text-xs text-slate-400 text-center">Loading goals...</div>
        ) : todayGoals.length === 0 ? (
          <div className="py-4 text-xs text-slate-400 text-center">No goals for today yet.</div>
        ) : (
          <div className="flex flex-col gap-2">
            {todayGoals.map((g) => (
              <div
                key={g.goal_id}
                className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-800 truncate">{g.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{g.reason}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    {g.start_time}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditGoal(g)}
                    title="Edit goal"
                    aria-label={`Edit ${g.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {upcomingGoals.length > 0 && (
          <div className="border-t border-slate-100 pt-4 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-teal-600" />
              <h3 className="text-sm font-extrabold text-slate-900">
                Upcoming Goals ({upcomingGoals.length})
              </h3>
            </div>
            {upcomingGoals.map((g) => (
              <div
                key={g.goal_id}
                className="p-3 bg-teal-50/40 border border-teal-100 rounded-xl flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-800 truncate">{g.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {g.date} · {g.reason}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                    {g.start_time}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditGoal(g)}
                    title="Edit goal"
                    aria-label={`Edit ${g.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
