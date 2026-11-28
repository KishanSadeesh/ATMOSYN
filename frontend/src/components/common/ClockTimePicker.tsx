import React, { useState, useRef, useEffect } from 'react';
import { Clock } from 'lucide-react';
import { formatTime12h, parse12hParts, to24hString } from '../../utils/timeFormat';

interface ClockTimePickerProps {
  value: string; // "HH:MM" 24h internal
  onChange: (new24h: string) => void;
}

const CLOCK_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const CLOCK_MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const ClockTimePicker: React.FC<ClockTimePickerProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const containerRef = useRef<HTMLDivElement>(null);

  const { hour12, minute, period } = parse12hParts(value);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const activeIndex =
    mode === 'hour'
      ? CLOCK_HOURS.indexOf(hour12)
      : Math.max(0, CLOCK_MINUTES.indexOf(minute));

  const handAngle = activeIndex * 30; // 360 / 12 = 30 deg per step

  return (
    <div ref={containerRef} className="relative flex-1 flex justify-center">
      <button
        type="button"
        onClick={() => {
          setMode('hour');
          setOpen((prev) => !prev);
        }}
        title="Click to open time clock"
        className="px-3 py-1.5 rounded-xl hover:bg-emerald-50 text-xl font-extrabold text-slate-900 tracking-tight inline-flex items-center gap-2 transition cursor-pointer"
      >
        <span>{formatTime12h(value)}</span>
        <Clock className="w-4 h-4 text-emerald-600" />
      </button>

      {open && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-40 w-68 bg-white border border-slate-200 rounded-2xl shadow-xl p-4">
          {/* Header: Hour : Minute AM/PM */}
          <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMode('hour')}
                className={`px-2.5 py-1 rounded-lg text-base font-extrabold cursor-pointer ${
                  mode === 'hour'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {hour12}
              </button>
              <span className="text-base font-bold text-slate-400">:</span>
              <button
                type="button"
                onClick={() => setMode('minute')}
                className={`px-2.5 py-1 rounded-lg text-base font-extrabold cursor-pointer ${
                  mode === 'minute'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {minute}
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
              {(['AM', 'PM'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChange(to24hString(hour12, minute, p))}
                  className={`px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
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

          {/* Circular Analog Clock Face */}
          <div className="relative w-52 h-52 mx-auto rounded-full bg-slate-100 border border-slate-200/80">
            {/* Center dot */}
            <div className="absolute left-1/2 top-1/2 w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600 z-20" />

            {/* Clock Hand */}
            <div
              className="absolute left-1/2 bottom-1/2 w-0.5 h-19 -translate-x-1/2 origin-bottom bg-emerald-600 z-10 transition-transform duration-150"
              style={{ transform: `translateX(-50%) rotate(${handAngle}deg)` }}
            />

            {/* 12 Dial Numbers */}
            {(mode === 'hour' ? CLOCK_HOURS : CLOCK_MINUTES).map((item, idx) => {
              const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
              const radius = 82; // px from center (104px half-width)
              const x = 104 + radius * Math.cos(angleRad);
              const y = 104 + radius * Math.sin(angleRad);
              const isSelected =
                mode === 'hour' ? item === hour12 : item === minute;

              return (
                <button
                  key={String(item)}
                  type="button"
                  onClick={() => {
                    if (mode === 'hour') {
                      onChange(to24hString(Number(item), minute, period));
                      setMode('minute');
                    } else {
                      onChange(to24hString(hour12, String(item), period));
                      setOpen(false);
                    }
                  }}
                  style={{ left: `${x}px`, top: `${y}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition z-20 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-emerald-100'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">
              {mode === 'hour' ? 'Select hour' : 'Select minutes'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
