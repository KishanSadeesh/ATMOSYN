import { useState } from 'react';
import type { CurrentAQIResponse, HourlyAQIItem } from '../../types/aqi';
import { HourlyAqiMeter } from './HourlyAqiMeter';
import { Info, MapPin } from 'lucide-react';

interface AqiWidgetProps {
  currentAqi: CurrentAQIResponse | null;
  hourlyHours: HourlyAQIItem[];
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
          bgClass: 'bg-emerald-500',
          advice: 'Air quality is acceptable. Favorable for regular daily activities.'
        };
      case 'Moderate':
        return {
          colorClass: 'text-amber-600',
          bgClass: 'bg-amber-500',
          advice: 'May cause breathing discomfort to sensitive people with lung or heart conditions.'
        };
      case 'Poor':
      case 'Very Poor':
      case 'Severe':
      default:
        return {
          colorClass: 'text-rose-600',
          bgClass: 'bg-rose-600',
          advice: 'Air pollution is high. Shift flexible workouts indoors and minimize prolonged outdoor exposure.'
        };
    }
  };

  const theme = getCategoryTheme(currentAqi.category);

  const isStale = (() => {
    if (!currentAqi.timestamp) return false;
    const parsed = new Date(currentAqi.timestamp).getTime();
    if (Number.isNaN(parsed)) return false;
    return mountTime - parsed > 2 * 60 * 60 * 1000;
  })();

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col gap-5">
      {/* Top Meta Line: Title + Measured Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800 text-sm">Real-Time Air Quality</span>
          <span className="text-[11px] text-slate-500 font-medium">({currentAqi.standard})</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Measured Tag */}
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
            Measured
          </span>

          {isStale && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200"
              title="Reading is over 2 hours old"
            >
              Stale data
            </span>
          )}

          {/* Meter Band Badge */}
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getBandBadgeClass(currentAqi.band)}`}>
            {currentAqi.band}
          </span>
        </div>
      </div>

      {/* Main Metric Section */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-3">
            <span className={`text-5xl sm:text-6xl font-black tracking-tight ${theme.colorClass}`}>
              {currentAqi.aqi}
            </span>
            <div className="flex flex-col">
              <span className={`text-lg sm:text-xl font-bold leading-tight ${theme.colorClass}`}>
                {currentAqi.category}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {currentAqi.dominant_pollutant ? `Dominant: ${currentAqi.dominant_pollutant}` : 'Indian NAQI Scale'}
              </span>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-600 max-w-md font-medium">
            {theme.advice}
          </p>
        </div>

        {/* Station & Source Disclaimer Box */}
        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs text-slate-600 flex flex-col gap-1 min-w-[240px]">
          <div className="flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
            <div>
              <span className="font-bold text-slate-800 block text-[11px]">Monitoring Station:</span>
              <span className="text-[11px] text-slate-600 block">{currentAqi.station}</span>
            </div>
          </div>
          <div className="pt-1 text-[10px] text-slate-400 border-t border-slate-200/60 flex justify-between items-center">
            <span>Source: {currentAqi.source}</span>
            <span>{currentAqi.timestamp ? new Date(currentAqi.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
          </div>
        </div>
      </div>

      {/* Pollutants Breakdown Grid */}
      {currentAqi.pollutants && Object.keys(currentAqi.pollutants).length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {Object.entries(currentAqi.pollutants).map(([key, val]) => (
            <div key={key} className="bg-slate-50 border border-slate-100 rounded-lg p-2 text-center">
              <span className="block text-[10px] font-bold uppercase text-slate-500">{key}</span>
              <span className="block text-xs font-extrabold text-slate-800">
                {val !== null && val !== undefined ? val : '—'}
              </span>
              <span className="block text-[9px] text-slate-400">{currentAqi.units}</span>
            </div>
          ))}
        </div>
      )}

      {/* Station vs Location Disclaimer Note */}
      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-50/50 p-2 rounded-lg">
        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span>Station reading for <strong>{currentAqi.station}</strong>. Atmospheric concentrations may vary across micro-neighborhoods.</span>
      </div>

      {/* Embedded 24h Hourly AQI Meter */}
      <HourlyAqiMeter hours={hourlyHours} />
    </div>
  );
}
