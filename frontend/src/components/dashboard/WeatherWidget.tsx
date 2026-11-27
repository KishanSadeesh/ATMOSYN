import type { CurrentWeatherResponse, HourlyWeatherItem } from '../../types/weather';
import { 
  CloudSun, 
  Sun, 
  CloudRain, 
  Cloud, 
  Droplets, 
  Wind, 
  Compass, 
  Info 
} from 'lucide-react';

interface WeatherWidgetProps {
  weather: CurrentWeatherResponse | null;
  hourlyHours: HourlyWeatherItem[];
}

export function WeatherWidget({ weather, hourlyHours }: WeatherWidgetProps) {
  if (!weather) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs text-center text-slate-500">
        Weather data unavailable.
      </div>
    );
  }

  const { current } = weather;

  const getWeatherIcon = (code: number, className: string = "w-6 h-6 text-amber-500") => {
    if (code === 0 || code === 1) return <Sun className={className} />;
    if (code >= 51 && code <= 99) return <CloudRain className={className} />;
    if (code >= 2 && code <= 3) return <CloudSun className={className} />;
    return <Cloud className={className} />;
  };

  const formatHour = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString([], { hour: 'numeric', hour12: true });
    } catch {
      return isoStr.split('T')[1]?.slice(0, 5) || isoStr;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between gap-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800 text-sm">Local Weather</span>
          <span className="text-[11px] text-slate-500 font-medium">(Atmospheric Context)</span>
        </div>
        <span className="px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200">
          Measured
        </span>
      </div>

      {/* Main Temp & Condition */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black text-slate-900 tracking-tight">
              {Math.round(current.temperature_c)}°C
            </span>
            {current.feels_like_c !== null && current.feels_like_c !== undefined && (
              <span className="text-xs font-medium text-slate-500">
                Feels {Math.round(current.feels_like_c)}°C
              </span>
            )}
          </div>
          <span className="text-sm font-bold text-slate-700 block mt-1">
            {current.condition}
          </span>
        </div>

        <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
          {getWeatherIcon(current.weather_code, "w-8 h-8 text-amber-500")}
        </div>
      </div>

      {/* Atmospheric Context Grid */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-2.5">
          <Droplets className="w-4 h-4 text-blue-500 shrink-0" />
          <div>
            <span className="text-[10px] text-slate-400 font-semibold block">HUMIDITY</span>
            <span className="font-bold text-slate-800">{current.humidity_percent}%</span>
          </div>
        </div>

        <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-2.5">
          <Wind className="w-4 h-4 text-emerald-500 shrink-0" />
          <div>
            <span className="text-[10px] text-slate-400 font-semibold block">WIND SPEED</span>
            <span className="font-bold text-slate-800">{current.wind_speed_kmh} km/h</span>
          </div>
        </div>

        <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-2.5">
          <Compass className="w-4 h-4 text-indigo-500 shrink-0" />
          <div>
            <span className="text-[10px] text-slate-400 font-semibold block">DIRECTION</span>
            <span className="font-bold text-slate-800">{Math.round(current.wind_direction_deg)}°</span>
          </div>
        </div>

        <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-2.5">
          <CloudRain className="w-4 h-4 text-blue-600 shrink-0" />
          <div>
            <span className="text-[10px] text-slate-400 font-semibold block">PRECIPITATION</span>
            <span className="font-bold text-slate-800">{current.precipitation_mm} mm</span>
          </div>
        </div>
      </div>

      {/* 24-Hour Weather Strip */}
      {hourlyHours && hourlyHours.length > 0 && (
        <div className="pt-2">
          <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Next 24 Hours</span>
            <span className="text-[10px] text-blue-600 font-semibold">Forecast</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
            {hourlyHours.slice(0, 12).map((item, idx) => (
              <div 
                key={item.time || idx}
                className="flex-shrink-0 flex flex-col items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 min-w-[58px] text-center"
              >
                <span className="text-[10px] font-bold text-slate-600">
                  {formatHour(item.time)}
                </span>
                <div className="my-1">
                  {getWeatherIcon(item.weather_code, "w-4 h-4 text-slate-600")}
                </div>
                <span className="text-xs font-bold text-slate-800">
                  {Math.round(item.temperature_c)}°
                </span>
                {item.precipitation_probability > 0 && (
                  <span className="text-[9px] font-semibold text-blue-600">
                    {item.precipitation_probability}%
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Context note */}
      <div className="flex items-start gap-1.5 text-[11px] text-slate-400 bg-slate-50/60 p-2 rounded-lg">
        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span>Weather data is context only. Wind or rain is never treated as proof of clean air.</span>
      </div>
    </div>
  );
}
