import { useState } from 'react';
import type { CurrentAQIResponse, HourlyAQIItem } from '../../types/aqi';
import { HourlyAqiMeter } from './HourlyAqiMeter';

interface AqiWidgetProps {
  currentAqi: CurrentAQIResponse | null;
  hourlyHours: HourlyAQIItem[];
}

interface PollutantMeta {
  code: string;
  label: string;
  safeMax: number;
  moderateMax: number;
  unit: string;
  source: string;
}

// Indian NAQI (CPCB) Good + Satisfactory combined acceptable ranges
const POLLUTANT_META: Record<string, PollutantMeta> = {
  pm25: {
    code: 'PM2.5',
    label: 'Fine Dust',
    safeMax: 60,
    moderateMax: 90,
    unit: 'µg/m³',
    source: 'Smoke, vehicles, winter smog',
  },
  pm10: {
    code: 'PM10',
    label: 'Coarse Dust',
    safeMax: 100,
    moderateMax: 250,
    unit: 'µg/m³',
    source: 'Road dust, construction',
  },
  o3: {
    code: 'O₃',
    label: 'Ozone',
    safeMax: 100,
    moderateMax: 168,
    unit: 'µg/m³',
    source: 'Sunlight + traffic fumes',
  },
  no2: {
    code: 'NO₂',
    label: 'Traffic Gas',
    safeMax: 80,
    moderateMax: 180,
    unit: 'µg/m³',
    source: 'Vehicle exhaust, power plants',
  },
  so2: {
    code: 'SO₂',
    label: 'Sulfur Gas',
    safeMax: 80,
    moderateMax: 380,
    unit: 'µg/m³',
    source: 'Fuel burning, industry',
  },
  co: {
    code: 'CO',
    label: 'Carbon Monoxide',
    safeMax: 2.0,
    moderateMax: 10.0,
    unit: 'mg/m³',
    source: 'Incomplete fuel combustion',
  },
};

const AQI_SCALE_SEGMENTS = [
  { label: 'Good', range: '0–50', widthPct: 10, colorClass: 'bg-emerald-500' },
  { label: 'Satisfactory', range: '51–100', widthPct: 10, colorClass: 'bg-green-500' },
  { label: 'Moderate', range: '101–200', widthPct: 20, colorClass: 'bg-amber-400' },
  { label: 'Poor', range: '201–300', widthPct: 20, colorClass: 'bg-orange-500' },
  { label: 'Very Poor', range: '301–400', widthPct: 20, colorClass: 'bg-rose-500' },
  { label: 'Severe', range: '401–500', widthPct: 20, colorClass: 'bg-red-800' },
];

function formatDominantPollutant(dominant: string | null | undefined): string {
  if (!dominant) return 'Indian NAQI Scale';
  const normalized = dominant.toLowerCase().replace(/[^a-z0-9]/g, '');
  const meta = POLLUTANT_META[normalized];
  return meta ? `Main pollutant: ${meta.label} (${meta.code})` : `Main pollutant: ${dominant}`;
}

export function AqiWidget({ currentAqi, hourlyHours }: AqiWidgetProps) {
  const [mountTime] = useState(() => Date.now());

  if (!currentAqi) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-center text-slate-500">
        Air quality data unavailable for this location.
      </div>
    );
  }

  const getBandBadgeClass = (band: string) => {
    switch (band) {
      case 'Low':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Moderate':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'High':
      default:
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  const getCategoryTheme = (category: string) => {
    switch (category) {
      case 'Good':
      case 'Satisfactory':
        return {
          colorClass: 'text-emerald-600',
          advice: 'Air quality is acceptable. Safe for regular outdoor and indoor activities.',
        };
      case 'Moderate':
        return {
          colorClass: 'text-amber-600',
          advice: 'May cause mild breathing discomfort for sensitive people with lung or heart conditions.',
        };
      case 'Poor':
      case 'Very Poor':
      case 'Severe':
      default:
        return {
          colorClass: 'text-rose-600',
          advice: 'Air pollution is high. Shift workouts indoors and minimize prolonged outdoor exposure.',
        };
    }
  };

  const theme = getCategoryTheme(currentAqi.category);
  const markerPct = Math.min(99, Math.max(1, (currentAqi.aqi / 500) * 100));

  const isStale = (() => {
    if (!currentAqi.timestamp) return false;
    const parsed = new Date(currentAqi.timestamp).getTime();
    if (Number.isNaN(parsed)) return false;
    return mountTime - parsed > 2 * 60 * 60 * 1000;
  })();

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col gap-5">
      {/* Top Meta Line: Title + Measured & Risk Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800 text-sm">Real-Time Air Quality</span>
          <span className="text-[11px] text-slate-500 font-medium">({currentAqi.standard})</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
            Measured
          </span>

          {isStale && (
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
              title="Last reading is over 2 hours old"
            >
              Stale data
            </span>
          )}

          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getBandBadgeClass(currentAqi.band)}`}
            title="Pollution exposure risk level based on Indian NAQI"
          >
            {currentAqi.band} Pollution Risk
          </span>
        </div>
      </div>

      {/* Main Metric Section — Focused AQI, Plain Category & Dominant Pollutant */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-4">
          <span className={`text-5xl sm:text-6xl font-black tracking-tight leading-none ${theme.colorClass}`}>
            {currentAqi.aqi}
          </span>
          <div className="flex flex-col gap-1">
            <span className={`text-xl sm:text-2xl font-bold leading-tight ${theme.colorClass}`}>
              {currentAqi.category} Air
            </span>
            <span className="inline-flex items-center w-fit text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200/80">
              {formatDominantPollutant(currentAqi.dominant_pollutant)}
            </span>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 font-medium">
          {theme.advice}
        </p>
      </div>

      {/* Visual Metered Scale (0–500) */}
      <div className="bg-slate-50/80 border border-slate-100 rounded-xl p-3.5 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-700">AQI Scale (0–500)</span>
          <span className="text-slate-500 font-medium">Lower is cleaner · Safe zone: 0–100</span>
        </div>

        <div className="relative pt-2 pb-1">
          {/* Position Marker */}
          <div
            className="absolute top-0 -translate-x-1/2 flex flex-col items-center z-10"
            style={{ left: `${markerPct}%` }}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-slate-900 ring-2 ring-white shadow-sm" />
          </div>

          {/* Color Segments */}
          <div className="h-2.5 w-full rounded-full overflow-hidden flex gap-0.5 bg-slate-200">
            {AQI_SCALE_SEGMENTS.map((seg) => (
              <div
                key={seg.label}
                style={{ width: `${seg.widthPct}%` }}
                className={`${seg.colorClass} h-full`}
                title={`${seg.label}: ${seg.range}`}
              />
            ))}
          </div>
        </div>

        <div className="flex justify-between text-[10px] text-slate-500 font-medium">
          <span>0 (Clean)</span>
          <span className="text-emerald-700 font-semibold">100 (Safe limit)</span>
          <span>200</span>
          <span>300</span>
          <span>400</span>
          <span>500 (Severe)</span>
        </div>
      </div>

      {/* Air Parameters Grid with Plain Labels & Acceptable Ranges */}
      {currentAqi.pollutants && Object.keys(currentAqi.pollutants).length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Air Parameters &amp; Safe Ranges
            </span>
            <span className="text-[11px] text-slate-400">Hover a card for source info</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Object.entries(currentAqi.pollutants).map(([key, val]) => {
              const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
              const meta = POLLUTANT_META[normalized];
              const hasValue = val !== null && val !== undefined;

              let statusLabel = 'Unknown';
              let statusClass = 'bg-slate-100 text-slate-600';
              let barClass = 'bg-slate-300';
              let fillPct = 0;

              if (hasValue && meta) {
                fillPct = Math.min(100, Math.max(4, Math.round((val / meta.safeMax) * 100)));
                if (val <= meta.safeMax) {
                  statusLabel = 'Safe';
                  statusClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  barClass = 'bg-emerald-500';
                } else if (val <= meta.moderateMax) {
                  statusLabel = 'Elevated';
                  statusClass = 'bg-amber-50 text-amber-700 border-amber-200';
                  barClass = 'bg-amber-500';
                } else {
                  statusLabel = 'High';
                  statusClass = 'bg-rose-50 text-rose-700 border-rose-200';
                  barClass = 'bg-rose-500';
                }
              }

              return (
                <div
                  key={key}
                  title={meta ? `${meta.label} (${meta.code}) — Common sources: ${meta.source}` : key}
                  className="bg-slate-50/90 border border-slate-200/70 rounded-xl p-3 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 block truncate">
                        {meta ? meta.label : key.toUpperCase()}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {meta ? meta.code : key.toUpperCase()}
                      </span>
                    </div>
                    {hasValue && meta && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${statusClass}`}>
                        {statusLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-base font-extrabold text-slate-900">
                      {hasValue ? val : '—'}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {meta ? meta.unit : currentAqi.units}
                    </span>
                  </div>

                  {meta && (
                    <>
                      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barClass}`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">
                        Safe: 0–{meta.safeMax} {meta.unit}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Embedded 24h Hourly AQI Meter */}
      <HourlyAqiMeter hours={hourlyHours} />
    </div>
  );
}
