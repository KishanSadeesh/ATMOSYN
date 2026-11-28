import React from 'react';
import {
  Wind,
  AirVent,
  Fan,
  AppWindow,
  Shield,
  Baby,
  User,
  Users,
  Heart,
  Sparkles,
  Check,
  Circle
} from 'lucide-react';
import type { AdvisorQuestion } from '../../types/advisor';

interface AdaptiveQuestionProps {
  question: AdvisorQuestion;
  value?: string | string[];
  stepLabel?: string;
  isSubmitting?: boolean;
  onChange: (value: string | string[]) => void;
  onNext: () => void;
  onSkip?: () => void;
}

// Icon resolver supporting strings from dynamic API
function renderQuestionIcon(iconName?: string, className: string = 'w-4 h-4') {
  if (!iconName) return <Circle className={className} />;
  const normalized = iconName.toLowerCase().replace(/[-_\s]/g, '');

  switch (normalized) {
    case 'wind':
    case 'purifier':
    case 'airpurifier':
      return <Wind className={className} />;
    case 'airvent':
    case 'ac':
      return <AirVent className={className} />;
    case 'fan':
    case 'exhaust':
    case 'chimney':
      return <Fan className={className} />;
    case 'window':
    case 'openwindow':
    case 'appwindow':
      return <AppWindow className={className} />;
    case 'baby':
    case 'child':
    case 'kids':
      return <Baby className={className} />;
    case 'user':
    case 'justme':
      return <User className={className} />;
    case 'users':
    case 'family':
    case 'teens':
    case 'adults':
      return <Users className={className} />;
    case 'heart':
    case 'pregnant':
    case 'health':
      return <Heart className={className} />;
    case 'shield':
    case 'sensitive':
    case 'breathing':
      return <Shield className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export const AdaptiveQuestion: React.FC<AdaptiveQuestionProps> = ({
  question,
  value,
  stepLabel,
  isSubmitting = false,
  onChange,
  onNext,
  onSkip
}) => {
  const isMulti = question.type === 'multi';

  // Normalize selected array
  const selectedValues: string[] = Array.isArray(value)
    ? value
    : typeof value === 'string' && value.length > 0
    ? [value]
    : [];

  const handleSelectOption = (optionId: string) => {
    if (isMulti) {
      if (selectedValues.includes(optionId)) {
        onChange(selectedValues.filter((id) => id !== optionId));
      } else {
        onChange([...selectedValues, optionId]);
      }
    } else {
      // Single select
      onChange(optionId);
    }
  };

  const hasSelection = selectedValues.length > 0;

  const getContextLabel = (): string | null => {
    if (question.activity_id) return question.activity_id;
    switch (question.target_field) {
      case 'equipment':
        return 'Home Equipment';
      case 'household':
        return 'Household';
      case 'indoor_alternative':
        return 'Outdoor Exercise';
      case 'cooking_exhaust':
        return 'Cooking';
      case 'commute_mask':
        return 'Commute';
      case 'indoor_play_area':
        return 'Indoor Play';
      case 'purifier_bedroom':
        return 'Bedroom Air';
      default:
        return question.source === 'ai' ? 'Your Goal' : null;
    }
  };

  const contextLabel = getContextLabel();

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      {/* Top Question Header */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
              {stepLabel || (question.source === 'ai' ? 'Follow-up' : 'Check-in')}
            </span>
            {contextLabel && (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                For: {contextLabel}
              </span>
            )}
          </div>
          {question.allow_skip && (
            <span className="text-xs font-semibold text-slate-400">
              Optional
            </span>
          )}
        </div>

        {/* Question Text strictly <= 8 words */}
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          {question.text}
        </h2>

        {isMulti && (
          <p className="text-xs text-slate-500 mb-6">
            Select all that apply.
          </p>
        )}
        {!isMulti && (
          <p className="text-xs text-slate-500 mb-6">
            Tap to choose one option.
          </p>
        )}

        {/* Large Tappable Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {question.options.map((opt) => {
            const isSelected = selectedValues.includes(opt.id) || selectedValues.includes(opt.label);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectOption(opt.id)}
                className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between transition cursor-pointer border min-h-[56px] text-left ${
                  isSelected
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  {renderQuestionIcon(opt.icon, `w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-500'}`)}
                  <span className="leading-snug">{opt.label}</span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-emerald-200 shrink-0 ml-2" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky Action Area */}
      <div className="pt-8 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onNext}
          disabled={isSubmitting || (!hasSelection && !question.allow_skip)}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          {isSubmitting ? 'Checking...' : 'Next'}
        </button>

        {question.allow_skip && onSkip && (
          <button
            type="button"
            onClick={onSkip}
            disabled={isSubmitting}
            className="w-full py-2.5 px-6 bg-transparent hover:bg-slate-100 disabled:opacity-40 text-slate-500 hover:text-slate-700 rounded-2xl font-semibold text-xs transition cursor-pointer"
          >
            Skip
          </button>
        )}
      </div>
    </div>
  );
};
