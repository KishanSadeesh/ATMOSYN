import { useState, useEffect } from 'react';
import type { HourlyAQIItem } from '../../types/aqi';
import { Clock, Sparkles } from 'lucide-react';

interface HourlyAqiMeterProps {
  hours: HourlyAQIItem[];
}

function findNowIndex(hours: HourlyAQIItem[], nowMs: number): number {
  const now = new Date(nowMs);
  const exactIdx = hours.findIndex((h) => {
    const d = new Date(h.time);
    return (
      !isNaN(d.getTime()) &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate() &&
      d.getHours() === now.getHours()
    );
  });
  if (exactIdx !== -1) return exactIdx;

  let closestIdx = 0;
  let smallestDiff = Infinity;
  hours.forEach((h, idx) => {
    const d = new Date(h.time);
    if (!isNaN(d.getTime())) {
      const diff = Math.abs(d.getTime() - nowMs);
      if (diff < smallestDiff) {
        smallestDiff = diff;
        closestIdx = idx;
      }
    }
  });
  return smallestDiff <= 24 * 60 * 60 * 1000 ? closestIdx : 0;
}

export function HourlyAqiMeter({ hours }: HourlyAqiMeterProps) {
  const [activeHour, setActiveHour] = useState<HourlyAQIItem | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (!hours || hours.length === 0) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
        Hourly AQI forecast unavailable.
      </div>
    );
  }

  // Find lowest AQI hour for the "Best hour" marker
  const validHours = hours.filter(h => h.aqi !== undefined && h.aqi !== null);
  const bestHour = validHours.reduce((best, curr) => (curr.aqi < best.aqi ? curr : best), validHours[0]);

  const getAqiColor = (aqi: number) => {
    if (aqi <= 50) return '#10b981'; // Good (Emerald)
    if (aqi <= 100) return '#22c55e'; // Satisfactory (Green)
    if (aqi <= 200) return '#f59e0b'; // Moderate (Amber)
    if (aqi <= 300) return '#ef4444'; // Poor (Red)
    if (aqi <= 400) return '#b91c1c'; // Very Poor (Dark Red)
    return '#7f1d1d'; // Severe (Maroon)
  };

  const formatHourLabel = (timeStr: string) => {
    try {
      const date = new Date(timeStr);
      if (isNaN(date.getTime())) return timeStr.split('T')[1]?.slice(0, 5) || timeStr;
      return date.toLocaleTimeString([], { hour: 'numeric', hour12: true });
    } catch {
      return timeStr;
    }
  };

  const nowIndex = findNowIndex(hours, nowMs);
  const nowHourItem = hours[nowIndex];
  const selectedHour = activeHour || nowHourItem || hours[0];

  return (
    <div className="flex flex-col gap-3 pt-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-500" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">24-Hour Air Quality Meter</h4>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
          Tap or hover any hour
        </span>
      </div>

      {/* Hourly Strip Component */}
      <div className="relative">
        <div 
          className="flex h-12 w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 p-0.5 gap-0.5"
          role="region"
          aria-label="24 hour air quality gradient meter"
        >
          {hours.map((item, idx) => {
            const isNow = idx === nowIndex;
            const hasData = item.aqi !== null && item.aqi !== undefined && !Number.isNaN(item.aqi);
            const isBest = hasData && bestHour && item.time === bestHour.time && item.aqi < 200;
            const isSelected = selectedHour && selectedHour.time === item.time;
            const color = hasData ? getAqiColor(item.aqi) : '#cbd5e1';

            return (
              <button
                key={item.time || idx}
                type="button"
                onClick={() => setActiveHour(item)}
                onMouseEnter={() => setActiveHour(item)}
                onFocus={() => setActiveHour(item)}
                aria-pressed={!!isSelected}
                className={`relative flex-1 h-full transition-all duration-150 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  isSelected ? 'ring-2 ring-slate-900 z-10 scale-y-110 rounded-sm' : 'hover:opacity-90'
                }`}
                style={{ backgroundColor: color }}
                title={
                  hasData
                    ? `${formatHourLabel(item.time)}: AQI ${item.aqi} (${item.band}) - Forecast`
                    : `${formatHourLabel(item.time)}: No data`
                }
                aria-label={
                  hasData
                    ? `Time: ${formatHourLabel(item.time)}, AQI: ${item.aqi}, Band: ${item.band}, Forecast`
                    : `Time: ${formatHourLabel(item.time)}, No data`
                }
              >
                {/* Now Marker */}
                {isNow && (
                  <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-slate-900 rounded-full" />
                )}
                {/* Best Hour Marker */}
                {isBest && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-white">
                    ★
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Meter Labels under the strip */}
        <div className="flex justify-between items-center text-[10px] font-semibold text-slate-500 px-1 mt-1.5">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-emerald-500"></span>
            <span>Low (0–100)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-amber-500"></span>
            <span>Moderate (101–200)</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-rose-500"></span>
            <span>High (201+)</span>
          </div>
        </div>
      </div>

      {/* Interactive Tooltip Card for Selected Hour */}
      {selectedHour && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs transition">
          <div className="flex items-center gap-2.5">
            <div 
              className="w-3.5 h-3.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: getAqiColor(selectedHour.aqi) }}
            />
            <div>
              <span className="font-bold text-slate-800 text-sm">
                {formatHourLabel(selectedHour.time)}
              </span>
              {nowHourItem && selectedHour.time === nowHourItem.time && (
                <span className="ml-2 text-[10px] bg-slate-200 text-slate-700 font-bold px-1.5 py-0.5 rounded">
                  Now
                </span>
              )}
              {bestHour && selectedHour.time === bestHour.time && (
                <span className="ml-2 text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded flex-inline items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5 inline mr-0.5" /> Best Air Window
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-sm font-extrabold text-slate-900 mr-1.5">
                AQI {selectedHour.aqi}
              </span>
              <span className="text-slate-600 font-medium">
                ({selectedHour.category})
              </span>
            </div>

            {/* Explicit Forecast Tag */}
            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-bold">
              Forecast
            </span>
          </div>

          {/* Detailed Pollutants for this hour if available */}
          {(selectedHour.pm25 !== null || selectedHour.pm10 !== null) && (
            <div className="w-full pt-1.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
              <span>Forecast Model: {selectedHour.source}</span>
              <span className="space-x-3">
                {selectedHour.pm25 !== null && (
                  <span>PM2.5: <strong className="text-slate-700">{selectedHour.pm25} {selectedHour.units}</strong></span>
                )}
                {selectedHour.pm10 !== null && (
                  <span>PM10: <strong className="text-slate-700">{selectedHour.pm10} {selectedHour.units}</strong></span>
                )}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
