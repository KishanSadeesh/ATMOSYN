import React from 'react';
import {
  Wind,
  AirVent,
  Fan,
  AppWindow,
  CircleSlash,
  HelpCircle,
  Check
} from 'lucide-react';

interface EquipmentOption {
  id: string;
  label: string; // <= 3 words
  icon: React.ComponentType<{ className?: string }>;
}

const EQUIPMENT_OPTIONS: EquipmentOption[] = [
  { id: 'air_purifier', label: 'Air purifier', icon: Wind },
  { id: 'ac', label: 'AC', icon: AirVent },
  { id: 'exhaust_fan', label: 'Exhaust fan', icon: Fan },
  { id: 'windows_open', label: 'Openable windows', icon: AppWindow },
  { id: 'none', label: 'None', icon: CircleSlash },
  { id: 'not_sure', label: 'Not sure', icon: HelpCircle },
];

interface QuestionEquipmentProps {
  selected: string[];
  onChange: (selected: string[]) => void;
  onNext: () => void;
}

export const QuestionEquipment: React.FC<QuestionEquipmentProps> = ({
  selected,
  onChange,
  onNext
}) => {
  const toggleOption = (label: string) => {
    if (label === 'None' || label === 'Not sure') {
      onChange(selected.includes(label) ? [] : [label]);
      return;
    }

    const withoutExclusive = selected.filter((item) => item !== 'None' && item !== 'Not sure');
    if (withoutExclusive.includes(label)) {
      onChange(withoutExclusive.filter((item) => item !== label));
    } else {
      onChange([...withoutExclusive, label]);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      {/* Question Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Step 4
          </span>
          <span className="text-xs font-semibold text-slate-400">
            {selected.length} selected
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          What do you have?
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Helps calibrate ventilation and purifier goals.
        </p>

        {/* Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EQUIPMENT_OPTIONS.map((item) => {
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
          disabled={selected.length === 0}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
};
