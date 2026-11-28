import { useState, useEffect, useCallback } from 'react';
import { Header } from './Header';
import { AqiWidget } from './AqiWidget';
import { WeatherWidget } from './WeatherWidget';
import { GoalsWidget } from './GoalsWidget';
import { CurrentGoalBanner } from './CurrentGoalBanner';
import { AdvisorCard } from './AdvisorCard';
import { SkeletonLoader } from './SkeletonLoader';
import { AdvisorView, type AdvisorInitialMode } from '../advisor/AdvisorView';
import { locationApi, airQualityApi, weatherApi, setAuthToken } from '../../api/client';
import {
  loadSessionFromServer,
} from '../../services/advisorStorage';
import { useAuth } from '../../contexts/AuthContext';
import type { CurrentAQIResponse, HourlyAQIItem } from '../../types/aqi';
import type { CurrentWeatherResponse, HourlyWeatherItem } from '../../types/weather';
import type { AdvisorStatus, DailyGoal } from '../../types/advisor';
import { AlertCircle, RotateCw, Wind, RefreshCw, X, Loader2 } from 'lucide-react';

interface Coordinates {
  lat: number;
  lon: number;
  name: string;
}

const DEFAULT_LOCATION: Coordinates = {
  lat: 11.0168,
  lon: 76.9558,
  name: 'Coimbatore, Tamil Nadu',
};

export function Dashboard() {
  const { uid, token, loading: authLoading } = useAuth();

  const [coords, setCoords] = useState<Coordinates>(DEFAULT_LOCATION);
  const [currentAqi, setCurrentAqi] = useState<CurrentAQIResponse | null>(null);
  const [hourlyAqi, setHourlyAqi] = useState<HourlyAQIItem[]>([]);
  const [currentWeather, setCurrentWeather] = useState<CurrentWeatherResponse | null>(null);
  const [hourlyWeather, setHourlyWeather] = useState<HourlyWeatherItem[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [isAdvisorOpen, setIsAdvisorOpen] = useState<boolean>(false);
  const [advisorInitialMode, setAdvisorInitialMode] = useState<AdvisorInitialMode>('default');
  const [editingGoal, setEditingGoal] = useState<DailyGoal | null>(null);
  const [forceRegenerate, setForceRegenerate] = useState<boolean>(false);
  const [advisorStatus, setAdvisorStatus] = useState<AdvisorStatus>('not_started');
  const [refreshGoalsTrigger, setRefreshGoalsTrigger] = useState<number>(0);

  // Air changed alert state
  const [airChangedNotice, setAirChangedNotice] = useState<string | null>(null);
  const [dismissedNotice, setDismissedNotice] = useState<boolean>(false);
  const [savedAqiSnapshot, setSavedAqiSnapshot] = useState<{ aqi: number; band: string } | null>(null);

  // Set the auth token on the API client whenever it changes
  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  // Refresh advisor status from server
  const syncAdvisorStatus = useCallback(async () => {
    try {
      const session = await loadSessionFromServer();
      if (session && session.status) {
        setAdvisorStatus(session.status);
        if (session.aqiSnapshot) {
          setSavedAqiSnapshot(session.aqiSnapshot);
        }
      } else {
        setAdvisorStatus('not_started');
      }
    } catch {
      // Fall back to cache
      setAdvisorStatus('not_started');
    }
    setRefreshGoalsTrigger((prev) => prev + 1);
  }, []);

  const fetchDashboardData = useCallback(
    async (location: Coordinates, isManualRefresh: boolean = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const [aqiRes, hourlyAqiRes, weatherRes, hourlyWeatherRes] = await Promise.all([
          airQualityApi.getCurrent(location.lat, location.lon, location.name.split(',')[0]),
          airQualityApi.getHourly(location.lat, location.lon, location.name),
          weatherApi.getCurrent(location.lat, location.lon, location.name),
          weatherApi.getHourly(location.lat, location.lon, location.name),
        ]);

        setCurrentAqi(aqiRes);
        setHourlyAqi(hourlyAqiRes.hours || []);
        setCurrentWeather(weatherRes);
        setHourlyWeather(hourlyWeatherRes.hours || []);
        setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

        // Check if conditions changed significantly compared to saved snapshot
        if (
          savedAqiSnapshot &&
          (advisorStatus === 'completed' || advisorStatus === 'reviewing_goals')
        ) {
          const snapAqi = savedAqiSnapshot.aqi;
          const snapBand = savedAqiSnapshot.band;
          const currentVal = aqiRes.aqi;
          const currentBand = aqiRes.band;

          const bandShifted = snapBand && currentBand && snapBand !== currentBand;
          const deltaHigh = Math.abs(currentVal - snapAqi) >= 30;

          if ((bandShifted || deltaHigh) && !dismissedNotice) {
            setAirChangedNotice(
              `Air quality shifted from AQI ${snapAqi} (${snapBand || 'Recorded'}) to ${currentVal} (${currentBand}). Update your plan?`
            );
          } else {
            setAirChangedNotice(null);
          }
        }
      } catch (err: any) {
        setError(err?.response?.data?.detail || err.message || 'Failed to load air quality and weather data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
        await syncAdvisorStatus();
      }
    },
    [dismissedNotice, syncAdvisorStatus, savedAqiSnapshot, advisorStatus]
  );

  // Wait for auth to initialize, then load dashboard
  useEffect(() => {
    if (!authLoading && uid) {
      fetchDashboardData(coords);
    }
  }, [authLoading, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload when coords change
  useEffect(() => {
    if (!authLoading && uid && !loading) {
      fetchDashboardData(coords);
    }
  }, [coords]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle City Search
  const handleSearchCity = async (cityName: string) => {
    setLoading(true);
    setError(null);
    try {
      const resolved = await locationApi.resolve({ query: cityName });
      const newLoc: Coordinates = {
        lat: resolved.latitude,
        lon: resolved.longitude,
        name: resolved.display_name || resolved.name,
      };
      setCoords(newLoc);
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Location '${cityName}' could not be resolved.`);
      setLoading(false);
    }
  };

  // Handle GPS Location Request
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
            name: resolved.display_name || resolved.name,
          };
          setCoords(newLoc);
        } catch {
          setCoords({
            lat: latitude,
            lon: longitude,
            name: `Coordinates (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
          });
        }
      },
      (err) => {
        let msg = 'Could not access device location.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Location permission denied. Showing Coimbatore by default. You can search any city above.';
        }
        setError(msg);
      },
      { timeout: 8000 }
    );
  };

  const handleAdvisorClick = () => {
    setForceRegenerate(false);
    setEditingGoal(null);
    setAdvisorInitialMode(advisorStatus === 'completed' ? 'view_goals' : 'default');
    setIsAdvisorOpen(true);
  };

  const handleEditPlanClick = () => {
    setForceRegenerate(false);
    setEditingGoal(null);
    setAdvisorInitialMode('edit_plan');
    setIsAdvisorOpen(true);
  };

  const handleEditGoalClick = (goal: DailyGoal) => {
    setForceRegenerate(false);
    setEditingGoal(goal);
    setAdvisorInitialMode('edit_goal');
    setIsAdvisorOpen(true);
  };

  const handleAcceptUpdatePlan = () => {
    setAirChangedNotice(null);
    setEditingGoal(null);
    setAdvisorInitialMode('default');
    setForceRegenerate(true);
    setIsAdvisorOpen(true);
  };

  const handleAdvisorClose = () => {
    setIsAdvisorOpen(false);
    setForceRegenerate(false);
    setEditingGoal(null);
    setAdvisorInitialMode('default');
    syncAdvisorStatus();
  };

  // Show auth loading screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500 font-medium">Setting up...</p>
        </div>
      </div>
    );
  }

  const isWinterMode = Boolean(currentWeather?.is_winter) || currentAqi?.band === 'High';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <Header
        locationName={coords.name}
        stationName={currentAqi?.station}
        lastUpdated={lastUpdated}
        isRefreshing={refreshing}
        isWinterMode={isWinterMode}
        onSearchCity={handleSearchCity}
        onDetectLocation={handleDetectLocation}
        onRefresh={() => fetchDashboardData(coords, true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 flex flex-col gap-6">
        {/* Air Changed Prompt Banner */}
        {airChangedNotice && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-2xl text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="font-semibold">{airChangedNotice}</span>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={handleAcceptUpdatePlan}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Update plan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAirChangedNotice(null);
                  setDismissedNotice(true);
                }}
                className="p-1 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
            {/* Simple Current 1-Goal Reminder */}
            <CurrentGoalBanner
              onOpenAdvisor={handleAdvisorClick}
              refreshTrigger={refreshGoalsTrigger}
              onGoalToggled={() => setRefreshGoalsTrigger((prev) => prev + 1)}
            />

            {/* Upper Section: AQI + Weather */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <AqiWidget currentAqi={currentAqi} hourlyHours={hourlyAqi} />
              </div>
              <div>
                <WeatherWidget weather={currentWeather} hourlyHours={hourlyWeather} />
              </div>
            </div>

            {/* Lower Section: Today's Goals + Advisor Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <GoalsWidget
                onOpenAdvisor={handleAdvisorClick}
                onEditPlan={handleEditPlanClick}
                onEditGoal={handleEditGoalClick}
                refreshTrigger={refreshGoalsTrigger}
                onGoalToggled={() => setRefreshGoalsTrigger((prev) => prev + 1)}
              />
              <AdvisorCard onPlanClick={handleAdvisorClick} status={advisorStatus} />
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        ATMOSYN • Your Intelligent Air &amp; Health Advisor
      </footer>

      {/* Full-Page Personal Advisor View */}
      {isAdvisorOpen && (
        <AdvisorView
          onClose={handleAdvisorClose}
          currentAqi={currentAqi}
          hourlyAqi={hourlyAqi}
          currentWeather={currentWeather}
          hourlyWeather={hourlyWeather}
          forceRegenerate={forceRegenerate}
          initialMode={advisorInitialMode}
          initialEditGoal={editingGoal}
          onGoalsChanged={() => setRefreshGoalsTrigger((prev) => prev + 1)}
        />
      )}
    </div>
  );
}
