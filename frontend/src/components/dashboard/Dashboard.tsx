import { useState, useEffect, useCallback } from 'react';
import { Header } from './Header';
import { AqiWidget } from './AqiWidget';
import { WeatherWidget } from './WeatherWidget';
import { GoalsWidget } from './GoalsWidget';
import { AdvisorCard } from './AdvisorCard';
import { SkeletonLoader } from './SkeletonLoader';
import { AdvisorView } from '../advisor/AdvisorView';
import { locationApi, airQualityApi, weatherApi } from '../../api/client';
import type { CurrentAQIResponse, HourlyAQIItem } from '../../types/aqi';
import type { CurrentWeatherResponse, HourlyWeatherItem } from '../../types/weather';
import { AlertCircle, RotateCw } from 'lucide-react';

interface Coordinates {
  lat: number;
  lon: number;
  name: string;
}

const DEFAULT_LOCATION: Coordinates = {
  lat: 11.0168,
  lon: 76.9558,
  name: 'Coimbatore, Tamil Nadu'
};

export function Dashboard() {
  const [coords, setCoords] = useState<Coordinates>(DEFAULT_LOCATION);
  const [currentAqi, setCurrentAqi] = useState<CurrentAQIResponse | null>(null);
  const [hourlyAqi, setHourlyAqi] = useState<HourlyAQIItem[]>([]);
  const [currentWeather, setCurrentWeather] = useState<CurrentWeatherResponse | null>(null);
  const [hourlyWeather, setHourlyWeather] = useState<HourlyWeatherItem[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [advisorNotice, setAdvisorNotice] = useState<string | null>(null);
  const [isAdvisorOpen, setIsAdvisorOpen] = useState<boolean>(false);

  const fetchDashboardData = useCallback(async (location: Coordinates, isManualRefresh: boolean = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [aqiRes, hourlyAqiRes, weatherRes, hourlyWeatherRes] = await Promise.all([
        airQualityApi.getCurrent(location.lat, location.lon, location.name.split(',')[0]),
        airQualityApi.getHourly(location.lat, location.lon, location.name),
        weatherApi.getCurrent(location.lat, location.lon, location.name),
        weatherApi.getHourly(location.lat, location.lon, location.name)
      ]);

      setCurrentAqi(aqiRes);
      setHourlyAqi(hourlyAqiRes.hours || []);
      setCurrentWeather(weatherRes);
      setHourlyWeather(hourlyWeatherRes.hours || []);
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err: any) {
      setError(err?.response?.data?.detail || err.message || 'Failed to load air quality and weather data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchDashboardData(coords);
  }, [fetchDashboardData, coords]);

  // Handle City Search
  const handleSearchCity = async (cityName: string) => {
    setLoading(true);
    setError(null);
    try {
      const resolved = await locationApi.resolve({ query: cityName });
      const newLoc: Coordinates = {
        lat: resolved.latitude,
        lon: resolved.longitude,
        name: resolved.display_name || resolved.name
      };
      setCoords(newLoc);
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Location '${cityName}' could not be resolved.`);
      setLoading(false);
    }
  };

  // Handle GPS Location Request with clear user reason
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Please search for your city above.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const resolved = await locationApi.resolve({ lat: latitude, lon: longitude });
          const newLoc: Coordinates = {
            lat: latitude,
            lon: longitude,
            name: resolved.display_name || resolved.name
          };
          setCoords(newLoc);
        } catch {
          // If reverse geocode fails, use coordinates directly
          setCoords({
            lat: latitude,
            lon: longitude,
            name: `Coordinates (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`
          });
        }
      },
      (err) => {
        let msg = "Could not access device location.";
        if (err.code === err.PERMISSION_DENIED) {
          msg = "Location permission denied. Showing Coimbatore by default. You can search any city above.";
        }
        setError(msg);
      },
      { timeout: 8000 }
    );
  };

  const handleAdvisorClick = () => {
    setIsAdvisorOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        locationName={coords.name}
        stationName={currentAqi?.station}
        lastUpdated={lastUpdated}
        isRefreshing={refreshing}
        onSearchCity={handleSearchCity}
        onDetectLocation={handleDetectLocation}
        onRefresh={() => fetchDashboardData(coords, true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 flex flex-col gap-6">
        {/* Advisor Module Notice */}
        {advisorNotice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs flex items-center justify-between shadow-xs">
            <span>{advisorNotice}</span>
            <button onClick={() => setAdvisorNotice(null)} className="text-emerald-700 font-bold">✕</button>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-center justify-between gap-3 text-xs shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => fetchDashboardData(coords, true)}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <SkeletonLoader />
        ) : (
          <div className="flex flex-col gap-6">
            {/* Upper Section: AQI (2 cols on lg) + Weather (1 col on lg) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <AqiWidget
                  currentAqi={currentAqi}
                  hourlyHours={hourlyAqi}
                />
              </div>

              <div>
                <WeatherWidget
                  weather={currentWeather}
                  hourlyHours={hourlyWeather}
                />
              </div>
            </div>

            {/* Lower Section: Today's Goals (1 col) + Personal Advisor Card (1 col) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <GoalsWidget onOpenAdvisor={handleAdvisorClick} />
              <AdvisorCard onPlanClick={handleAdvisorClick} />
            </div>
          </div>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        Urban Air Guardian • Real Environmental Intelligence for Winter Smog & Daily Routines
      </footer>

      {/* Full-Page Personal Advisor View */}
      {isAdvisorOpen && (
        <AdvisorView onClose={() => setIsAdvisorOpen(false)} />
      )}
    </div>
  );
}
