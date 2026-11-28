import React from 'react';
import { parse12hParts, to24hString } from '../../utils/timeFormat';

interface TimePicker12hProps {
  value: string; // "HH:MM" 24h internal value
  onChange: (new24hValue: string) => void;
  className?: string;
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_5 = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const TimePicker12h: React.FC<TimePicker12hProps> = ({
  value,
  onChange,
  className = '',
}) => {
  const { hour12, minute, period } = parse12hParts(value);
  const minuteOptions = MINUTES_5.includes(minute) ? MINUTES_5 : [minute, ...MINUTES_5].sort();

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <select
        aria-label="Hour"
        value={hour12}
        onChange={(e) => onChange(to24hString(Number(e.target.value), minute, period))}
        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-800 cursor-pointer"
      >
        {HOURS_12.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>

      <span className="text-xs font-bold text-slate-400">:</span>

      <select
        aria-label="Minute"
        value={minute}
        onChange={(e) => onChange(to24hString(hour12, e.target.value, period))}
        className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-800 cursor-pointer"
      >
        {minuteOptions.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>

      <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
        {(['AM', 'PM'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(to24hString(hour12, minute, p))}
            className={`px-2.5 py-2 text-[11px] font-bold transition cursor-pointer ${
              period === p
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
};
