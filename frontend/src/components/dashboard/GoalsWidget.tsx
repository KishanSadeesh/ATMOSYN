import { CalendarCheck, Sparkles, ArrowRight } from 'lucide-react';

interface GoalsWidgetProps {
  onOpenAdvisor?: () => void;
}

export function GoalsWidget({ onOpenAdvisor }: GoalsWidgetProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          <span className="font-bold text-slate-800 text-sm">Today's Goals</span>
        </div>
        <span className="text-[11px] font-semibold text-slate-400">Indoor-First</span>
      </div>

      {/* Empty State */}
      <div className="py-8 flex flex-col items-center justify-center text-center px-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
          <CalendarCheck className="w-6 h-6 text-slate-400" />
        </div>
        <h4 className="text-sm font-bold text-slate-800 mb-1">No goals yet</h4>
        <p className="text-xs text-slate-500 max-w-xs mb-4">
          Complete a quick check-in with your Personal Advisor to get customized indoor-first daily routines.
        </p>
        <button
          onClick={onOpenAdvisor}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition shadow-xs cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span>Plan with Advisor</span>
          <ArrowRight className="w-3.5 h-3.5 ml-1" />
        </button>
      </div>

      <div className="text-[11px] text-slate-400 text-center border-t border-slate-100 pt-2">
        Goals will automatically adapt to shifting outdoor air quality bands.
      </div>
    </div>
  );
}
