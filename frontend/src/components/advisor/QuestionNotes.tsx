import React, { useState } from 'react';
import { FileText } from 'lucide-react';

interface QuestionNotesProps {
  notes: string;
  onChange: (notes: string) => void;
  onFinish: () => void;
  onSkip: () => void;
}

export const QuestionNotes: React.FC<QuestionNotesProps> = ({
  notes,
  onChange,
  onFinish,
  onSkip
}) => {
  const [localNotes, setLocalNotes] = useState(notes);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange(localNotes);
    onFinish();
  };

  const handleSkip = () => {
    onSkip();
  };

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      {/* Question Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Step 5
          </span>
          <span className="text-xs font-semibold text-slate-400">
            Optional
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          Anything else?
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Optional notes for today.
        </p>

        {/* Text Area Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
            <FileText className="w-3.5 h-3.5 text-emerald-600" />
            <span>Additional details</span>
          </div>

          <textarea
            value={localNotes}
            onChange={(e) => {
              setLocalNotes(e.target.value);
              onChange(e.target.value);
            }}
            placeholder="e.g. morning dust sensitivity, travel by metro"
            rows={4}
            maxLength={200}
            className="w-full text-xs text-slate-800 placeholder-slate-400 border border-slate-200 rounded-xl p-3 focus:outline-hidden focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 bg-slate-50/50 resize-none"
          />
          <div className="text-right text-[11px] text-slate-400 mt-1">
            {localNotes.length}/200
          </div>
        </div>
      </div>

      {/* Bottom Sticky Actions */}
      <div className="pt-8 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={handleSubmit}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          Done
        </button>
        <button
          type="button"
          onClick={handleSkip}
          className="w-full py-2.5 px-6 bg-transparent hover:bg-slate-100 text-slate-500 hover:text-slate-700 rounded-2xl font-semibold text-xs transition cursor-pointer"
        >
          Skip
        </button>
      </div>
    </div>
  );
};
