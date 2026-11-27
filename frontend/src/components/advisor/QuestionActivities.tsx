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
  AlertCircle
} from 'lucide-react';

interface ActivityOption {
  id: string;
  label: string; // <= 3 words
  category: 'Outdoor' | 'Travel' | 'Indoor';
  icon: React.ComponentType<{ className?: string }>;
}

const ACTIVITIES: ActivityOption[] = [
  // Outdoor
  { id: 'walk_run', label: 'Walk / Run', category: 'Outdoor', icon: Footprints },
  { id: 'cycling', label: 'Cycling', category: 'Outdoor', icon: Bike },
  { id: 'outdoor_sports', label: 'Outdoor sports', category: 'Outdoor', icon: Trophy },
  { id: 'kids_park', label: 'Kids\' park', category: 'Outdoor', icon: Smile },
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

interface QuestionActivitiesProps {
  selectedActivities: string[];
  onChange: (activities: string[]) => void;
  onNext: () => void;
}

export const QuestionActivities: React.FC<QuestionActivitiesProps> = ({
  selectedActivities,
  onChange,
  onNext
}) => {
  const [customText, setCustomText] = useState('');
  const [capNotice, setCapNotice] = useState<string | null>(null);

  const toggleActivity = (label: string) => {
    setCapNotice(null);
    if (selectedActivities.includes(label)) {
      onChange(selectedActivities.filter((a) => a !== label));
    } else {
      if (selectedActivities.length >= 6) {
        setCapNotice('Keep top 6 activities.');
        return;
      }
      onChange([...selectedActivities, label]);
    }
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;

    if (selectedActivities.length >= 6) {
      setCapNotice('Keep top 6 activities.');
      return;
    }

    if (!selectedActivities.includes(trimmed)) {
      onChange([...selectedActivities, trimmed]);
    }
    setCustomText('');
  };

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
          What are you doing today?
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Choose up to 6 activities.
        </p>

        {capNotice && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{capNotice}</span>
          </div>
        )}

        {/* Grouped Chips */}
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

          {/* Custom activity row */}
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Other
            </div>
            <form onSubmit={handleAddCustom} className="flex gap-2">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Custom activity"
                maxLength={30}
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 bg-white"
              />
              <button
                type="submit"
                disabled={!customText.trim()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action */}
      <div className="pt-8">
        <button
          type="button"
          onClick={onNext}
          disabled={selectedActivities.length === 0}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
};
