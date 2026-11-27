import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';

interface AdvisorCardProps {
  onPlanClick?: () => void;
}

export function AdvisorCard({ onPlanClick }: AdvisorCardProps) {
  return (
    <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-2xl p-6 shadow-md flex flex-col justify-between relative overflow-hidden">
      {/* Background Accent Glow */}
      <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 text-[11px] font-semibold mb-3 border border-white/10 backdrop-blur-xs">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
          <span>Winter Smog Protection</span>
        </div>

        <h3 className="text-xl font-bold tracking-tight text-white mb-1.5 leading-snug">
          Personal Air Advisor
        </h3>

        <p className="text-xs text-emerald-100/90 leading-relaxed max-w-sm mb-5">
          One question at a time. Answers turn into neat, indoor-first daily goals calibrated to your local hourly air quality.
        </p>
      </div>

      <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between">
        <span className="text-[11px] text-emerald-200/80 font-medium">
          Takes under 1 minute
        </span>

        <button
          onClick={onPlanClick}
          className="px-4 py-2.5 bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition shadow-sm cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>Plan my day</span>
          <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
        </button>
      </div>
    </div>
  );
}
