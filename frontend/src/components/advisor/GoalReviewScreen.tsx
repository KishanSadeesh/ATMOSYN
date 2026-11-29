import React, { useState, useEffect } from 'react';
import { ArrowLeft, Clock, ShieldCheck, Plus, SkipForward, Edit3, Check, RefreshCw, Minus, X, Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { formatTime12h, stepTimeMinutes } from '../../utils/timeFormat';
import { analyzeGoalAgainstHourlyAqi } from '../../utils/aqiGoalAdvisor';
import { advisorApi } from '../../api/client';
import { ClockTimePicker } from '../common/ClockTimePicker';
import type { GoalItem } from '../../types/advisor';
import type { HourlyAQIItem } from '../../types/aqi';

interface GoalReviewScreenProps {
  goal: GoalItem;
  currentIndex: number;
  totalGoals: number;
  availableActivities?: string[];
  hourlyAqi?: HourlyAQIItem[];
  decision?: 'added' | 'skipped';
  isSingleEdit?: boolean;
  onAdd: (edits?: {
    start_time?: string;
    duration_minutes?: number;
    title?: string;
    reason?: string;
    priority?: 'high' | 'medium' | 'low';
    linked_activity?: string;
  }) => void;
  onSkip: () => void;
  onBack: () => void;
  onRegenerate?: () => void;
}

export const GoalReviewScreen: React.FC<GoalReviewScreenProps> = ({
  goal,
  currentIndex,
  totalGoals,
  availableActivities = [],
  hourlyAqi = [],
  decision,
  isSingleEdit = false,
  onAdd,
  onSkip,
  onBack,
  onRegenerate,
}) => {
  const [showEditor, setShowEditor] = useState(false);
  const [selectedTime, setSelectedTime] = useState(goal.start_time);
  const [dismissedAqiSuggestion, setDismissedAqiSuggestion] = useState(false);
  const [aiPopupOpen, setAiPopupOpen] = useState(false);
  const [aiPopupLoading, setAiPopupLoading] = useState(false);
  const [aiPopupData, setAiPopupData] = useState<{
    message: string;
    hasBetterTime: boolean;
    suggestedTime?: string | null;
  } | null>(null);
  const [editedDuration, setEditedDuration] = useState(goal.duration_minutes);
  const [editedTitle, setEditedTitle] = useState(goal.title);
  const [editedReason, setEditedReason] = useState(goal.reason);
  const [editedPriority, setEditedPriority] = useState<'high' | 'medium' | 'low'>(goal.priority);
  const [editedActivity, setEditedActivity] = useState(goal.linked_activity);

  useEffect(() => {
    setSelectedTime(goal.start_time);
    setEditedDuration(goal.duration_minutes);
    setEditedTitle(goal.title);
    setEditedReason(goal.reason);
    setEditedPriority(goal.priority);
    setEditedActivity(goal.linked_activity);
    setShowEditor(false);
    setDismissedAqiSuggestion(false);
  }, [goal.goal_id, goal.start_time, goal.duration_minutes, goal.title, goal.reason, goal.priority, goal.linked_activity]);

  const aqiAnalysis = analyzeGoalAgainstHourlyAqi(selectedTime, goal.place_type, hourlyAqi);

  const renderAqiSuggestionBanner = (allowOpenEditor: boolean) => {
    if (aqiAnalysis.status === 'unavailable') return null;

    if (aqiAnalysis.status === 'suggest_change' && aqiAnalysis.suggestedTime24 && !dismissedAqiSuggestion) {
      return (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex flex-col gap-2 text-left w-full">
          <div className="flex items-start gap-2 text-xs text-rose-900 leading-snug">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{aqiAnalysis.statement}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedTime(aqiAnalysis.suggestedTime24!);
                setDismissedAqiSuggestion(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs inline-flex items-center gap-1 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Okay, use {formatTime12h(aqiAnalysis.suggestedTime24)}</span>
            </button>
            {allowOpenEditor && (
              <button
                type="button"
                onClick={openEditor}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs transition cursor-pointer"
              >
                Not okay, change
              </button>
            )}
            <button
              type="button"
              onClick={() => setDismissedAqiSuggestion(true)}
              className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-700 transition cursor-pointer"
            >
              Keep {formatTime12h(selectedTime)}
            </button>
          </div>
        </div>
      );
    }

    if (aqiAnalysis.status === 'good') {
      return (
        <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/70 flex items-center gap-2 text-xs text-emerald-900 text-left w-full">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{aqiAnalysis.statement}</span>
        </div>
      );
    }

    return null;
  };

  const renderAiPopupModal = () => {
    if (!aiPopupOpen) return null;
    const isWarning = Boolean(aiPopupData?.hasBetterTime);

    return (
      <div
        className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="AI Air Assistant"
      >
        <div className={`bg-white border rounded-3xl shadow-xl max-w-sm w-full p-6 flex flex-col gap-4 ${isWarning ? 'border-rose-200' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isWarning ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-700'
              }`}>
                {isWarning ? <AlertTriangle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-extrabold text-slate-900">
                  AI Air Assistant
                </span>
                {isWarning && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                    Air Quality Warning
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiPopupOpen(false)}
              aria-label="Close"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {aiPopupLoading ? (
            <div className="py-6 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
              <p className="text-xs font-medium text-slate-500">
                Checking the air quality around {formatTime12h(selectedTime)}...
              </p>
            </div>
          ) : aiPopupData ? (
            <>
              <div className={`p-3.5 rounded-2xl text-sm leading-relaxed border ${
                isWarning
                  ? 'bg-rose-50 border-rose-200 text-rose-900 font-medium'
                  : 'bg-emerald-50/70 border-emerald-200/80 text-slate-800'
              }`}>
                {aiPopupData.message}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {aiPopupData.hasBetterTime && aiPopupData.suggestedTime ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const nextTime = aiPopupData.suggestedTime!;
                        setSelectedTime(nextTime);
                        setAiPopupOpen(false);
                        handleConfirmAdd(nextTime);
                      }}
                      className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Okay, change to {formatTime12h(aiPopupData.suggestedTime)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiPopupOpen(false);
                        handleConfirmAdd();
                      }}
                      className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition cursor-pointer"
                    >
                      Keep {formatTime12h(selectedTime)}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAiPopupOpen(false);
                        handleConfirmAdd();
                      }}
                      className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      <span>Okay, save for {formatTime12h(selectedTime)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAiPopupOpen(false)}
                      className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-xs transition cursor-pointer"
                    >
                      Change time
                    </button>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    );
  };

  const placeBadge =
    goal.place_type === 'indoor' ? (
      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
        Indoor
      </span>
    ) : goal.place_type === 'outdoor_best_hour' ? (
      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200/80">
        Outdoor • Best hour
      </span>
    ) : (
      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
        Essential precaution
      </span>
    );

  const handleConfirmAdd = (overrideTime?: string) => {
    const finalTime = overrideTime ?? selectedTime;
    const hasEdits =
      finalTime !== goal.start_time ||
      editedDuration !== goal.duration_minutes ||
      editedTitle.trim() !== goal.title ||
      editedReason.trim() !== goal.reason ||
      editedPriority !== goal.priority ||
      editedActivity !== goal.linked_activity;

    if (hasEdits) {
      onAdd({
        start_time: finalTime !== goal.start_time ? finalTime : undefined,
        duration_minutes: editedDuration !== goal.duration_minutes ? editedDuration : undefined,
        title: editedTitle.trim() && editedTitle.trim() !== goal.title ? editedTitle.trim() : undefined,
        reason: editedReason.trim() && editedReason.trim() !== goal.reason ? editedReason.trim() : undefined,
        priority: editedPriority !== goal.priority ? editedPriority : undefined,
        linked_activity: editedActivity !== goal.linked_activity ? editedActivity : undefined,
      });
    } else {
      onAdd();
    }
  };

  const handleOpenAiCheckPopup = async () => {
    setAiPopupOpen(true);
    setAiPopupLoading(true);
    setAiPopupData(null);

    try {
      const res = await advisorApi.checkGoalTime({
        title: editedTitle.trim() || goal.title,
        start_time: selectedTime,
        duration_minutes: editedDuration,
        place_type: goal.place_type,
        hourly_aqi: hourlyAqi,
      });
      setAiPopupData({
        message: res.message,
        hasBetterTime: res.has_better_time,
        suggestedTime: res.suggested_time,
      });
    } catch {
      const local = analyzeGoalAgainstHourlyAqi(selectedTime, goal.place_type, hourlyAqi);
      const chosen12 = formatTime12h(selectedTime);
      const suggested12 = local.suggestedTime24 ? formatTime12h(local.suggestedTime24) : null;
      if (local.status === 'suggest_change' && suggested12) {
        setAiPopupData({
          message: `Air pollution is higher at ${chosen12} for "${editedTitle.trim() || goal.title}". ${suggested12} has cleaner air — would you like to move it to ${suggested12}?`,
          hasBetterTime: true,
          suggestedTime: local.suggestedTime24,
        });
      } else {
        setAiPopupData({
          message: `Air pollution is low at ${chosen12} for "${editedTitle.trim() || goal.title}". Would you like to save it for ${chosen12}?`,
          hasBetterTime: false,
          suggestedTime: null,
        });
      }
    } finally {
      setAiPopupLoading(false);
    }
  };

  // Simple, layman-friendly "Change this goal" card when editing a single goal
  if (isSingleEdit) {
    const durationOptions = [
      { label: '15 min', value: 15 },
      { label: '30 min', value: 30 },
      { label: '1 hour', value: 60 },
      { label: '2 hours', value: 120 },
    ];
    const customHoursDisplay =
      editedDuration >= 60 ? String(Number((editedDuration / 60).toFixed(2))) : '';

    return (
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full py-6 px-3">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-6 sm:p-7 flex flex-col gap-5">
          {/* Card Top Bar */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <span className="text-xs font-medium text-slate-400">Edit goal</span>
          </div>

          {/* Heading */}
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Change this goal
          </h2>

          {/* What's the plan? */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              What&apos;s the plan?
            </label>
            <input
              type="text"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              maxLength={60}
              placeholder="e.g., Indoor workout"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          {/* What time? (clickable clock + 15-min +/- steppers) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              What time?
            </label>
            <div className="flex items-center justify-between px-2 py-2 rounded-xl border border-slate-200 bg-white">
              <button
                type="button"
                aria-label="Earlier by 15 minutes"
                onClick={() => setSelectedTime((prev) => stepTimeMinutes(prev, -15))}
                className="w-10 h-10 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>

              <ClockTimePicker value={selectedTime} onChange={setSelectedTime} />

              <button
                type="button"
                aria-label="Later by 15 minutes"
                onClick={() => setSelectedTime((prev) => stepTimeMinutes(prev, 15))}
                className="w-10 h-10 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Tap the time to open the clock, or use − / + to move by 15 minutes.
            </p>
          </div>

          {/* How long? (quick pills + custom hours box) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              How long?
            </label>
            <div className="grid grid-cols-4 gap-2 mb-2.5">
              {durationOptions.map((opt) => {
                const selected = editedDuration === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEditedDuration(opt.value)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${selected
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500 shrink-0">Custom:</span>
              <input
                type="number"
                min={0.25}
                max={24}
                step={0.25}
                value={customHoursDisplay}
                placeholder="e.g. 2.5"
                onChange={(e) => {
                  const hrs = parseFloat(e.target.value);
                  if (!Number.isNaN(hrs) && hrs > 0) {
                    setEditedDuration(Math.max(5, Math.round(hrs * 60)));
                  }
                }}
                className="w-24 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 bg-white focus:outline-hidden focus:border-emerald-600"
              />
              <span className="text-xs font-semibold text-slate-600">hours</span>
              <span className="text-[11px] text-slate-400 ml-auto">
                ({editedDuration} min)
              </span>
            </div>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Priority
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['high', 'medium', 'low'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setEditedPriority(p)}
                  className={`py-2 rounded-xl text-xs font-bold capitalize border transition cursor-pointer ${
                    editedPriority === p
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Save & Remove */}
          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleOpenAiCheckPopup}
              className="flex-1 py-3 px-5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-sm transition shadow-xs cursor-pointer active:scale-[0.99]"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="py-3 px-4 bg-slate-100 hover:bg-rose-50 text-rose-600 rounded-xl font-bold text-xs transition cursor-pointer"
            >
              Remove
            </button>
          </div>
        </div>

        {renderAiPopupModal()}
      </div>
    );
  }

  const [draftSnapshot, setDraftSnapshot] = useState<{
    time: string;
    title: string;
    reason: string;
    priority: 'high' | 'medium' | 'low';
    activity: string;
  } | null>(null);

  const openEditor = () => {
    setDraftSnapshot({
      time: selectedTime,
      title: editedTitle,
      reason: editedReason,
      priority: editedPriority,
      activity: editedActivity,
    });
    setShowEditor(true);
  };

  const cancelEditor = () => {
    if (draftSnapshot) {
      setSelectedTime(draftSnapshot.time);
      setEditedTitle(draftSnapshot.title);
      setEditedReason(draftSnapshot.reason);
      setEditedPriority(draftSnapshot.priority);
      setEditedActivity(draftSnapshot.activity);
    }
    setShowEditor(false);
  };

  return (
    <div
      className={`flex-1 flex flex-col justify-center mx-auto w-full py-6 px-2 sm:px-4 transition-all duration-300 ease-out ${
        showEditor ? 'max-w-4xl' : 'max-w-xl'
      }`}
    >
      <div className="flex flex-col md:flex-row items-stretch justify-center gap-5 transition-all duration-300 ease-out">
        {/* Left Card: Simple Goal Review Card */}
        <div
          className={`bg-white border border-slate-200 rounded-3xl shadow-sm p-5 sm:p-8 flex flex-col justify-between transition-all duration-300 ease-out ${
            showEditor ? 'w-full md:w-1/2' : 'w-full'
          }`}
        >
          <div>
            {/* Card Top Navigation */}
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-100">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Previous goal"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              {totalGoals > 1 ? (
                <div className="flex items-center gap-1.5" aria-label={`Goal ${currentIndex + 1} of ${totalGoals}`}>
                  {Array.from({ length: totalGoals }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        idx === currentIndex
                          ? 'w-6 bg-emerald-600'
                          : idx < currentIndex
                          ? 'w-2 bg-emerald-300'
                          : 'w-2 bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Goal Details
                </span>
              )}

              <span className="text-[11px] font-bold text-slate-400">
                {currentIndex + 1} of {totalGoals}
              </span>
            </div>

            {/* Goal Card Body */}
            <div className="text-center flex flex-col items-center">
              {/* Timing + Duration */}
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold mb-3">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {formatTime12h(selectedTime)} · {goal.duration_minutes} min
                </span>
              </div>

              {/* Title */}
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2 max-w-md">
                {editedTitle}
              </h2>

              {/* Reason */}
              <p className="text-sm text-slate-500 mb-4 max-w-md leading-relaxed">
                {editedReason}
              </p>

              {/* Place & Priority Tags */}
              <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
                {placeBadge}
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 capitalize">
                  {editedPriority} priority
                </span>
              </div>

              {/* Tips */}
              {goal.tips && goal.tips.length > 0 && (
                <div className="flex flex-col gap-2 w-full max-w-md mb-4">
                  {goal.tips.map((tip, i) => (
                    <div
                      key={i}
                      className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-left"
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Pre-add AI AQI Meter Check */}
              <div className="w-full max-w-md mb-5">
                {renderAqiSuggestionBanner(!showEditor)}
              </div>

              {/* Edit / Regenerate Controls */}
              {!showEditor && (
                <div className="flex items-center justify-center gap-5 mb-2">
                  <button
                    type="button"
                    onClick={openEditor}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit goal</span>
                  </button>
                  {onRegenerate && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                  )}
                </div>
              )}

              {decision && (
                <div className="mt-2 text-[11px] text-slate-400 font-medium">
                  Currently: <span className="font-bold uppercase text-slate-600">{decision}</span>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons: Keep/Add & Skip/Remove */}
          <div className="pt-5 mt-5 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleOpenAiCheckPopup}
              className={`flex-1 py-3.5 px-6 rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer ${
                decision === 'added'
                  ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {decision === 'added' ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{decision === 'added' ? 'Added' : 'Add'}</span>
            </button>

            <button
              type="button"
              onClick={onSkip}
              className={`sm:w-32 py-3.5 px-6 rounded-2xl font-bold text-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer ${
                decision === 'skipped'
                  ? 'bg-slate-200 text-slate-800 ring-2 ring-slate-400'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <SkipForward className="w-4 h-4 text-slate-500" />
              <span>Skip</span>
            </button>
          </div>
        </div>

        {/* Right Card: Animated Slide-In Edit Panel */}
        {showEditor && (
          <div className="w-full md:w-1/2 bg-white border border-slate-200 rounded-3xl shadow-sm p-5 sm:p-7 flex flex-col justify-between animate-in fade-in slide-in-from-right-6 duration-300">
            <div className="flex flex-col gap-4">
              {/* Top Bar with Cancel Icon */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  Edit Goal
                </span>
                <button
                  type="button"
                  onClick={cancelEditor}
                  aria-label="Cancel editing"
                  title="Cancel"
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  maxLength={60}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-900 focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              {/* Reason / Note */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Note
                </label>
                <input
                  type="text"
                  value={editedReason}
                  onChange={(e) => setEditedReason(e.target.value)}
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 focus:outline-hidden focus:border-emerald-600"
                />
              </div>

              {/* Start Time with Visual Clock */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start time
                </label>
                <div className="flex items-center justify-between px-2 py-1.5 rounded-xl border border-slate-200 bg-white">
                  <button
                    type="button"
                    aria-label="Earlier by 15 minutes"
                    onClick={() => setSelectedTime((prev) => stepTimeMinutes(prev, -15))}
                    className="w-9 h-9 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <ClockTimePicker value={selectedTime} onChange={setSelectedTime} />

                  <button
                    type="button"
                    aria-label="Later by 15 minutes"
                    onClick={() => setSelectedTime((prev) => stepTimeMinutes(prev, 15))}
                    className="w-9 h-9 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Priority */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Priority
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'medium', 'low'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setEditedPriority(p)}
                      className={`py-2 rounded-xl text-xs font-bold capitalize border transition cursor-pointer ${
                        editedPriority === p
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Linked Activity (if multiple) */}
              {availableActivities.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Linked activity
                  </label>
                  <select
                    value={editedActivity}
                    onChange={(e) => {
                      setEditedActivity(e.target.value);
                      setEditedTitle(e.target.value);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white text-slate-800"
                  >
                    {availableActivities.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Bottom Done Button */}
            <div className="pt-5 mt-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="w-full py-3 px-5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-bold text-sm transition shadow-xs cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>

      {renderAiPopupModal()}
    </div>
  );
};
