import React from 'react';
import {
  User,
  Baby,
  Smile,
  Users,
  UserCheck,
  ShieldAlert,
  Heart,
  Lock,
  Check
} from 'lucide-react';

interface HouseholdOption {
  id: string;
  label: string; // <= 3 words
  icon: React.ComponentType<{ className?: string }>;
}

const HOUSEHOLD_OPTIONS: HouseholdOption[] = [
  { id: 'just_me', label: 'Just me', icon: User },
  { id: 'kids_under_5', label: 'Kids under 5', icon: Baby },
  { id: 'kids_5_12', label: 'Kids 5–12', icon: Smile },
  { id: 'teens', label: 'Teens', icon: Users },
  { id: 'older_adults', label: 'Older adults', icon: UserCheck },
  { id: 'breathing_issues', label: 'Breathing issues', icon: ShieldAlert },
  { id: 'pregnant', label: 'Pregnant', icon: Heart },
];

interface QuestionHouseholdProps {
  selected: string[];
  onChange: (selected: string[]) => void;
  onNext: () => void;
}

export const QuestionHousehold: React.FC<QuestionHouseholdProps> = ({
  selected,
  onChange,
  onNext
}) => {
  const toggleOption = (label: string) => {
    if (label === 'Just me') {
      onChange(selected.includes('Just me') ? [] : ['Just me']);
      return;
    }

    const withoutJustMe = selected.filter((item) => item !== 'Just me');
    if (withoutJustMe.includes(label)) {
      onChange(withoutJustMe.filter((item) => item !== label));
    } else {
      onChange([...withoutJustMe, label]);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      {/* Question Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Step 3
          </span>
          <span className="text-xs font-semibold text-slate-400">
            Optional
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          Who's at home?
        </h2>
        
        {/* Sensitive one-line privacy note: strictly <= 8 words */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-6">
          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Used only for advice. Stored privately.</span>
        </div>

        {/* Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {HOUSEHOLD_OPTIONS.map((item) => {
            const Icon = item.icon;
            const isSelected = selected.includes(item.label);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleOption(item.label)}
                className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between transition cursor-pointer border ${
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-emerald-200" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky Action */}
      <div className="pt-8">
        <button
          type="button"
          onClick={onNext}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          {selected.length > 0 ? 'Next' : 'Skip'}
        </button>
      </div>
    </div>
  );
};
