import React, { useState, useEffect } from 'react';
import { environmentalApi } from '../api/client';
import type { AQIResponse } from '../types/aqi';
import type { WeatherResponse } from '../types/weather';
import { Wind, Thermometer, Droplets, Gauge, MapPin, RefreshCw, AlertCircle } from 'lucide-react';

export const DashboardView: React.FC = () => {
  const [aqiData, setAqiData] = useState<AQIResponse | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherResponse | null>(null);
  const [stations, setStations] = useState<any[]>([]);
  const [selectedStationId, setSelectedStationId] = useState<string>('DEL001');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async (stationId: string) => {
    setLoading(true);
    setError(null);
    try {
      const stationList = await environmentalApi.getStations();
      setStations(stationList);

      const targetStation = stationList.find(s => s.station_id === stationId) || stationList[0];
      const [aqi, weather] = await Promise.all([
        environmentalApi.getAirQuality(targetStation.lat, targetStation.lon, targetStation.station_id),
        environmentalApi.getWeather(targetStation.lat, targetStation.lon, targetStation.station_name)
      ]);

      setAqiData(aqi);
      setWeatherData(weather);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch environmental data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(selectedStationId);
  }, [selectedStationId]);

  const getAQIColorClass = (cat: string) => {
    switch (cat.toLowerCase()) {
      case 'good': return 'bg-emerald-500 text-white';
      case 'satisfactory': return 'bg-lime-500 text-white';
      case 'moderate': return 'bg-amber-500 text-white';
      case 'poor': return 'bg-orange-500 text-white';
      case 'very poor': return 'bg-rose-500 text-white';
      case 'severe': return 'bg-purple-900 text-white';
      default: return 'bg-slate-500 text-white';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-800">Environmental Dashboard</h2>
          <p className="text-xs text-slate-500">Live Indian National AQI and Open-Meteo Weather</p>
        </div>
        <div className="flex items-center space-x-3">
          <label className="text-xs font-semibold text-slate-600">Station:</label>
          <select
            value={selectedStationId}
            onChange={(e) => setSelectedStationId(e.target.value)}
            className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {stations.map(st => (
              <option key={st.station_id} value={st.station_id}>
                {st.station_name} ({st.city})
              </option>
            ))}
          </select>
          <button
            onClick={() => fetchData(selectedStationId)}
            className="p-1.5 text-slate-600 hover:text-emerald-600 hover:bg-slate-100 rounded-lg transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>Notice: {error}. Backend is using calibrated regional station data.</span>
        </div>
      )}

      {loading && !aqiData ? (
        <div className="text-center py-12 text-slate-500 text-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-600 border-t-transparent mx-auto mb-3" />
          Loading station telemetry...
        </div>
      ) : aqiData && weatherData ? (
        <>
          {/* Main Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* AQI Overview Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Air Quality Index</span>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                  {aqiData.standard}
                </span>
              </div>
              <div className="my-6 text-center">
                <div className="text-6xl font-black text-slate-900 tracking-tight">
                  {aqiData.station.aqi}
                </div>
                <div className="mt-3">
                  <span className={`inline-block px-4 py-1 rounded-full text-sm font-bold shadow-sm ${getAQIColorClass(aqiData.station.category)}`}>
                    {aqiData.station.category}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-2 font-mono">
                  Dominant: {aqiData.station.dominant_pollutant}
                </p>
              </div>
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 flex items-center justify-between">
                <span className="flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate max-w-[140px]">{aqiData.station.station_name}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400">{aqiData.station.timestamp.slice(11, 16)} UTC</span>
              </div>
            </div>

            {/* Weather Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Current Weather</span>
                <span className="text-xs bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-medium">
                  {weatherData.current.description}
                </span>
              </div>
              <div className="my-4 space-y-3">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                  <div className="flex items-center space-x-2 text-slate-600 text-sm">
                    <Thermometer className="w-4 h-4 text-orange-500" />
                    <span>Temperature</span>
                  </div>
                  <span className="font-bold text-slate-900">{weatherData.current.temperature_c}°C</span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                  <div className="flex items-center space-x-2 text-slate-600 text-sm">
                    <Droplets className="w-4 h-4 text-blue-500" />
                    <span>Relative Humidity</span>
                  </div>
                  <span className="font-bold text-slate-900">{weatherData.current.humidity_percent}%</span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                  <div className="flex items-center space-x-2 text-slate-600 text-sm">
                    <Wind className="w-4 h-4 text-emerald-500" />
                    <span>Wind Speed</span>
                  </div>
                  <span className="font-bold text-slate-900">{weatherData.current.wind_speed_kmh} km/h</span>
                </div>
              </div>
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-500 flex items-center justify-between font-mono">
                <span>Precip: {weatherData.current.precipitation_mm} mm</span>
                <span>Open-Meteo</span>
              </div>
            </div>

            {/* Pollutants Breakdown Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Pollutants</span>
                <span className="text-xs text-slate-400 font-mono">µg/m³</span>
              </div>
              <div className="grid grid-cols-2 gap-2 my-2">
                {Object.entries(aqiData.pollutants).map(([key, val]) => (
                  <div key={key} className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                    <span className="text-xs font-bold text-slate-500 block">{key}</span>
                    <span className="text-lg font-bold text-slate-800">
                      {val !== null && val !== undefined ? val : 'N/A'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-100 pt-3 text-xs text-slate-400 font-mono">
                Source: {aqiData.station.source}
              </div>
            </div>
          </div>

          {/* Diurnal Hourly AQI Projections */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center space-x-2">
              <Gauge className="w-4 h-4 text-emerald-600" />
              <span>Diurnal Hourly AQI Projections</span>
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
              {aqiData.hourly_forecast.map((h, i) => (
                <div key={i} className="p-2 rounded-lg border border-slate-200 text-center bg-slate-50">
                  <span className="text-xs font-mono text-slate-500 block">{h.hour}</span>
                  <span className="text-sm font-bold text-slate-900 my-1 block">{h.aqi}</span>
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded block ${getAQIColorClass(h.category)}`}>
                    {h.category}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
