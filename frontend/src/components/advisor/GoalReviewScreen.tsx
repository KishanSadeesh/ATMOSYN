import React, { useState, useEffect } from 'react';
import { ArrowLeft, Clock, ShieldCheck, Plus, SkipForward, Edit3, Check, RefreshCw } from 'lucide-react';
import type { GoalItem } from '../../types/advisor';

interface GoalReviewScreenProps {
  goal: GoalItem;
  currentIndex: number;
  totalGoals: number;
  availableActivities?: string[];
  decision?: 'added' | 'skipped';
  isSingleEdit?: boolean;
  onAdd: (edits?: {
    start_time?: string;
    title?: string;
    reason?: string;
    priority?: 'high' | 'medium' | 'low';
    linked_activity?: string;
  }) => void;
  onSkip: () => void;
  onBack: () => void;
  onRegenerate?: () => void;
}

const COMMON_TIME_CHIPS = [
  '06:00',
  '06:30',
  '07:00',
  '07:30',
  '08:00',
  '08:30',
  '09:00',
  '11:00',
  '14:00',
  '16:30',
  '17:30',
  '18:30',
  '19:30',
  '20:30',
];

export const GoalReviewScreen: React.FC<GoalReviewScreenProps> = ({
  goal,
  currentIndex,
  totalGoals,
  availableActivities = [],
  decision,
  isSingleEdit = false,
  onAdd,
  onSkip,
  onBack,
  onRegenerate,
}) => {
  const [showEditor, setShowEditor] = useState(false);
  const [selectedTime, setSelectedTime] = useState(goal.start_time);
  const [editedTitle, setEditedTitle] = useState(goal.title);
  const [editedReason, setEditedReason] = useState(goal.reason);
  const [editedPriority, setEditedPriority] = useState<'high' | 'medium' | 'low'>(goal.priority);
  const [editedActivity, setEditedActivity] = useState(goal.linked_activity);

  useEffect(() => {
    setSelectedTime(goal.start_time);
    setEditedTitle(goal.title);
    setEditedReason(goal.reason);
    setEditedPriority(goal.priority);
    setEditedActivity(goal.linked_activity);
    setShowEditor(false);
  }, [goal.goal_id, goal.start_time, goal.title, goal.reason, goal.priority, goal.linked_activity]);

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

  const handleConfirmAdd = () => {
    const hasEdits =
      selectedTime !== goal.start_time ||
      editedTitle.trim() !== goal.title ||
      editedReason.trim() !== goal.reason ||
      editedPriority !== goal.priority ||
      editedActivity !== goal.linked_activity;

    if (hasEdits) {
      onAdd({
        start_time: selectedTime !== goal.start_time ? selectedTime : undefined,
        title: editedTitle.trim() && editedTitle.trim() !== goal.title ? editedTitle.trim() : undefined,
        reason: editedReason.trim() && editedReason.trim() !== goal.reason ? editedReason.trim() : undefined,
        priority: editedPriority !== goal.priority ? editedPriority : undefined,
        linked_activity: editedActivity !== goal.linked_activity ? editedActivity : undefined,
      });
    } else {
      onAdd();
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center max-w-xl mx-auto w-full py-6 px-2 sm:px-4">
      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm p-5 sm:p-8 flex flex-col justify-between">
        <div>
          {/* Card Top Navigation */}
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-100">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
              aria-label={isSingleEdit ? 'Back' : 'Previous goal'}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            {!isSingleEdit && totalGoals > 1 ? (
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
              {isSingleEdit ? 'Editing' : `${currentIndex + 1} of ${totalGoals}`}
            </span>
          </div>

          {/* Goal Card Body */}
          <div className="text-center flex flex-col items-center">
            {/* Timing + Duration */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold mb-3">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {selectedTime} · {goal.duration_minutes} min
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
              <div className="flex flex-col gap-2 w-full max-w-md mb-5">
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

            {/* Edit / Replace / Regenerate Controls */}
            {!showEditor ? (
              <div className="flex items-center justify-center gap-5 mb-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(true)}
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
            ) : (
            <div className="w-full max-w-sm bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-2 text-left flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Edit goal
                </span>
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  Done
                </button>
              </div>

              {/* Edit Title */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Title / description
                </label>
                <input
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  maxLength={60}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              {/* Edit Reason */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Reason / note
                </label>
                <input
                  type="text"
                  value={editedReason}
                  onChange={(e) => setEditedReason(e.target.value)}
                  maxLength={100}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800 focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              {/* Edit Start Time */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Start time
                </label>
                <div className="flex items-center gap-2 mb-1.5">
                  <input
                    type="time"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold bg-white text-slate-800"
                  />
                </div>
                <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                  {COMMON_TIME_CHIPS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTime(t)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        selectedTime === t
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Change Priority */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Priority
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['high', 'medium', 'low'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setEditedPriority(p)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize border cursor-pointer ${
                        editedPriority === p
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Replace with another selected activity */}
              {availableActivities.length > 1 && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Linked activity
                  </label>
                  <select
                    value={editedActivity}
                    onChange={(e) => {
                      setEditedActivity(e.target.value);
                      setEditedTitle(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-slate-800"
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
          )}

          {decision && (
            <div className="mt-3 text-[11px] text-slate-400 font-medium">
              Currently: <span className="font-bold uppercase text-slate-600">{decision}</span>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons: Keep/Add & Skip/Remove */}
      <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={handleConfirmAdd}
          className={`flex-1 py-3.5 px-6 rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer ${
            decision === 'added'
              ? 'bg-emerald-700 text-white ring-2 ring-emerald-400'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          {decision === 'added' ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{isSingleEdit ? 'Save & Done' : decision === 'added' ? 'Added' : 'Add'}</span>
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
          <span>{isSingleEdit ? 'Remove' : 'Skip'}</span>
        </button>
      </div>
      </div>
    </div>
  );
};
