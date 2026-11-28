import { Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import type { AdvisorStatus } from '../../types/advisor';

interface AdvisorCardProps {
  onPlanClick?: () => void;
  status?: AdvisorStatus;
}

export function AdvisorCard({ onPlanClick, status = 'not_started' }: AdvisorCardProps) {
  let buttonText = 'Plan my day';
  let badgeText = 'Winter Smog Protection';
  let subtitle =
    'One question at a time. Answers turn into neat, indoor-first daily goals calibrated to your local hourly air quality.';

  if (status === 'asking' || status === 'reviewing_goals') {
    buttonText = 'Continue';
    badgeText = 'Session in progress';
    subtitle = 'Your previous check-in is saved. Continue right where you left off.';
  } else if (status === 'completed') {
    buttonText = 'View my goals';
    badgeText = 'Plan Ready';
    subtitle = "Today's daily routine is active and calibrated to current air quality.";
  }

  return (
    <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-2xl p-6 shadow-md flex flex-col justify-between relative overflow-hidden">
      {/* Background Accent Glow */}
      <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-emerald-100 text-[11px] font-semibold mb-3 border border-white/10 backdrop-blur-xs">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
          <span>{badgeText}</span>
        </div>

        <h3 className="text-xl font-bold tracking-tight text-white mb-1.5 leading-snug">
          Personal Air Advisor
        </h3>

        <p className="text-xs text-emerald-100/90 leading-relaxed max-w-sm mb-5">
          {subtitle}
        </p>
      </div>

      <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between">
        <span className="text-[11px] text-emerald-200/80 font-medium">
          Takes under 1 minute
        </span>

        <button
          type="button"
          onClick={onPlanClick}
          className="px-4 py-2.5 bg-white text-emerald-900 hover:bg-emerald-50 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition shadow-sm cursor-pointer active:scale-95"
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
          <span>{buttonText}</span>
          <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
        </button>
      </div>
    </div>
  );
}
