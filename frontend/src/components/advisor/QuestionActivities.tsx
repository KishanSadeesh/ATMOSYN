import React, { useState } from 'react';
import {
  Footprints,
  Bike,
  Trophy,
  Smile,
  Dog,
  Flower2,
  ShoppingBag,
  GraduationCap,
  Briefcase,
  Compass,
  HeartPulse,
  ShoppingCart,
  Laptop,
  BookOpen,
  Dumbbell,
  Flame,
  Sparkles,
  Home,
  Moon,
  Plus,
  Check,
  AlertCircle,
  Pencil,
  Trash2,
  Loader2,
  Clock,
} from 'lucide-react';
import type { CustomEntryItem } from '../../types/advisor';
import { advisorApi } from '../../api/client';

interface ActivityOption {
  id: string;
  label: string; // strictly <= 3 words
  category: 'Outdoor' | 'Travel' | 'Indoor';
  icon: React.ComponentType<{ className?: string }>;
}

const ACTIVITIES: ActivityOption[] = [
  // Outdoor
  { id: 'walk_run', label: 'Walk / Run', category: 'Outdoor', icon: Footprints },
  { id: 'cycling', label: 'Cycling', category: 'Outdoor', icon: Bike },
  { id: 'outdoor_sports', label: 'Outdoor sports', category: 'Outdoor', icon: Trophy },
  { id: 'kids_park', label: "Kids' park", category: 'Outdoor', icon: Smile },
  { id: 'pet_walk', label: 'Pet walk', category: 'Outdoor', icon: Dog },
  { id: 'gardening', label: 'Gardening', category: 'Outdoor', icon: Flower2 },
  { id: 'outdoor_shopping', label: 'Outdoor shopping', category: 'Outdoor', icon: ShoppingBag },

  // Travel
  { id: 'school_college', label: 'School / College', category: 'Travel', icon: GraduationCap },
  { id: 'office', label: 'Office', category: 'Travel', icon: Briefcase },
  { id: 'errands', label: 'Errands', category: 'Travel', icon: Compass },
  { id: 'hospital_clinic', label: 'Hospital / Clinic', category: 'Travel', icon: HeartPulse },
  { id: 'groceries', label: 'Groceries', category: 'Travel', icon: ShoppingCart },

  // Indoor
  { id: 'wfh', label: 'Work from home', category: 'Indoor', icon: Laptop },
  { id: 'study', label: 'Study', category: 'Indoor', icon: BookOpen },
  { id: 'indoor_workout', label: 'Indoor workout', category: 'Indoor', icon: Dumbbell },
  { id: 'cooking', label: 'Cooking', category: 'Indoor', icon: Flame },
  { id: 'cleaning', label: 'Cleaning', category: 'Indoor', icon: Sparkles },
  { id: 'kids_at_home', label: 'Kids at home', category: 'Indoor', icon: Home },
  { id: 'rest', label: 'Rest', category: 'Indoor', icon: Moon },
];

const MAX_CUSTOM_LENGTH = 500;

interface QuestionActivitiesProps {
  selectedActivities: string[];
  customEntries?: CustomEntryItem[];
  planningConstraints?: CustomEntryItem[];
  targetGoalCount?: number;
  onChange: (activities: string[]) => void;
  onTargetGoalCountChange?: (count: number) => void;
  onAddCustomEntry?: (entry: CustomEntryItem) => void;
  onUpdateCustomEntry?: (entryId: string, updated: CustomEntryItem) => void;
  onRemoveCustomEntry?: (entryId: string) => void;
  onNext: () => void;
}

export const QuestionActivities: React.FC<QuestionActivitiesProps> = ({
  selectedActivities,
  customEntries = [],
  planningConstraints = [],
  targetGoalCount,
  onChange,
  onTargetGoalCountChange,
  onAddCustomEntry,
  onUpdateCustomEntry,
  onRemoveCustomEntry,
  onNext,
}) => {
  const [customText, setCustomText] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [capNotice, setCapNotice] = useState<string | null>(null);

  const toggleActivity = (label: string) => {
    setCapNotice(null);
    if (selectedActivities.includes(label)) {
      onChange(selectedActivities.filter((a) => a !== label));
    } else {
      if (selectedActivities.length >= 6) {
        setCapNotice('Choose your 6 most important.');
        return;
      }
      onChange([...selectedActivities, label]);
    }
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    setCapNotice(null);

    const trimmed = customText.trim();
    if (!trimmed) {
      setCustomError('Please describe your activity or planning note.');
      return;
    }
    if (trimmed.length > MAX_CUSTOM_LENGTH) {
      setCustomError(`Please keep it under ${MAX_CUSTOM_LENGTH} characters.`);
      return;
    }

    setIsParsing(true);
    try {
      const parsedEntry = await advisorApi.parseCustomEntry({
        text: trimmed,
        selected_activities: selectedActivities,
        existing_custom_entries: customEntries,
        planning_constraints: planningConstraints,
      });

      if (parsedEntry.parsed.entry_type === 'activity' && selectedActivities.length >= 6) {
        setCapNotice('Choose your 6 most important activities.');
        setIsParsing(false);
        return;
      }

      if (onAddCustomEntry) {
        onAddCustomEntry(parsedEntry);
      } else if (parsedEntry.parsed.entry_type === 'activity' && !selectedActivities.includes(trimmed)) {
        onChange([...selectedActivities, trimmed]);
      }
      setCustomText('');
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setCustomError(typeof detail === 'string' ? detail : 'Could not add entry. Please try again.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleStartEdit = (item: CustomEntryItem) => {
    setEditingId(item.entry_id);
    setEditingText(item.original_text);
    setCustomError(null);
  };

  const handleSaveEdit = async (item: CustomEntryItem) => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setCustomError('Entry cannot be empty.');
      return;
    }
    if (trimmed.length > MAX_CUSTOM_LENGTH) {
      setCustomError(`Please keep it under ${MAX_CUSTOM_LENGTH} characters.`);
      return;
    }

    setIsParsing(true);
    try {
      const updated = await advisorApi.parseCustomEntry({
        text: trimmed,
        selected_activities: selectedActivities,
        existing_custom_entries: customEntries.filter((c) => c.entry_id !== item.entry_id),
        planning_constraints: planningConstraints.filter((c) => c.entry_id !== item.entry_id),
      });
      if (onUpdateCustomEntry) {
        onUpdateCustomEntry(item.entry_id, { ...updated, entry_id: item.entry_id });
      }
      setEditingId(null);
      setEditingText('');
    } catch {
      setCustomError('Could not update entry. Please try again.');
    } finally {
      setIsParsing(false);
    }
  };

  const allCustomItems = [...customEntries, ...planningConstraints];
  const hasAnySelection = selectedActivities.length > 0 || customEntries.length > 0;
  const categories: Array<'Outdoor' | 'Travel' | 'Indoor'> = ['Outdoor', 'Travel', 'Indoor'];

  return (
    <div className="flex-1 flex flex-col justify-between max-w-xl mx-auto w-full py-4">
      {/* Top Question Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Step 1
          </span>
          <span className="text-xs font-semibold text-slate-400">
            {selectedActivities.length}/6 selected
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          What's on your schedule today?
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Choose up to 6 activities or add your own below.
        </p>

        {capNotice && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{capNotice}</span>
          </div>
        )}

        {/* Grouped Tappable Chips */}
        <div className="flex flex-col gap-5">
          {categories.map((cat) => (
            <div key={cat}>
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                {cat}
              </div>
              <div className="flex flex-wrap gap-2">
                {ACTIVITIES.filter((a) => a.category === cat).map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedActivities.includes(item.label);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleActivity(item.label)}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer border ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-500'}`} />
                      <span>{item.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-200" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Add your own (Custom Activity / Goal / Constraint Input) */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Add your own
              </div>
              <span className="text-[11px] text-slate-400">
                {customText.length}/{MAX_CUSTOM_LENGTH}
              </span>
            </div>

            <form onSubmit={handleAddCustom} className="flex flex-col gap-2">
              <textarea
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  if (customError) setCustomError(null);
                }}
                placeholder="Describe what you need to do today..."
                rows={2}
                maxLength={MAX_CUSTOM_LENGTH + 20}
                disabled={isParsing}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 bg-white resize-none"
              />

              {customError && (
                <p className="text-xs text-rose-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{customError}</span>
                </p>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  e.g. "Visit hospital at 11 AM" or "Only free after 5 PM"
                </span>
                <button
                  type="submit"
                  disabled={isParsing || !customText.trim()}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                >
                  {isParsing ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Added Custom Entries List (Editable & Removable) */}
            {allCustomItems.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {allCustomItems.map((item) => {
                  const isEditing = editingId === item.entry_id;
                  const isConstraint = item.parsed.entry_type === 'constraint';
                  return (
                    <div
                      key={item.entry_id}
                      className={`p-3 rounded-xl border text-xs ${
                        isConstraint
                          ? 'bg-sky-50/60 border-sky-200'
                          : 'bg-emerald-50/50 border-emerald-200'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={2}
                            maxLength={MAX_CUSTOM_LENGTH}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white resize-none focus:outline-hidden focus:border-emerald-500"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(item)}
                              disabled={isParsing}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-800 break-words">
                              {item.original_text}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isConstraint
                                    ? 'bg-sky-100 text-sky-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {isConstraint ? 'Constraint' : 'Custom activity'}
                              </span>
                              {item.parsed.environment !== 'unknown' && !isConstraint && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 capitalize">
                                  {item.parsed.environment}
                                </span>
                              )}
                              {item.parsed.explicit_start_time && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 flex items-center gap-1">
                                  <Clock className="w-2.5 h-2.5" />
                                  {item.parsed.explicit_start_time}
                                  {item.parsed.explicit_end_time ? `–${item.parsed.explicit_end_time}` : ''}
                                </span>
                              )}
                              {item.parsed.explicit_duration_minutes && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-600">
                                  {item.parsed.explicit_duration_minutes} min
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              aria-label="Edit custom entry"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {onRemoveCustomEntry && (
                              <button
                                type="button"
                                onClick={() => onRemoveCustomEntry(item.entry_id)}
                                aria-label="Remove custom entry"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Target Goal Count Selection (Part 8.A) */}
      {onTargetGoalCountChange && (
        <div className="pt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
              How many goals today?
            </span>
            <span className="text-[11px] text-slate-400">
              Your choice (1–10)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5].map((num) => {
              const active = (targetGoalCount ?? Math.max(1, selectedActivities.length || 3)) === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onTargetGoalCountChange(num)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {num} {num === 1 ? 'goal' : 'goals'}
                </button>
              );
            })}
            <input
              type="number"
              min={1}
              max={10}
              value={targetGoalCount ?? ''}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v) && v >= 1 && v <= 10) {
                  onTargetGoalCountChange(v);
                }
              }}
              placeholder="Custom"
              aria-label="Custom goal count"
              className="w-20 px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Bottom Sticky Action */}
      <div className="pt-6">
        <button
          type="button"
          onClick={onNext}
          disabled={!hasAnySelection}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
};
