import { useState, useRef, useEffect } from 'react';
import { 
  MapPin, 
  Search, 
  Navigation, 
  RotateCw 
} from 'lucide-react';

interface HeaderProps {
  locationName: string;
  stationName?: string;
  lastUpdated?: string;
  isRefreshing?: boolean;
  isDetectingLocation?: boolean;
  isWinterMode?: boolean;
  onSearchCity: (city: string) => void;
  onDetectLocation: () => void;
  onRefresh: () => void;
}

export function Header({
  locationName,
  stationName,
  lastUpdated,
  isRefreshing,
  isDetectingLocation = false,
  isWinterMode = false,
  onSearchCity,
  onDetectLocation,
  onRefresh
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [isLocationInfoOpen, setIsLocationInfoOpen] = useState(false);
  const locationBoxRef = useRef<HTMLDivElement>(null);
  const wasDetectingRef = useRef(false);

  useEffect(() => {
    if (wasDetectingRef.current && !isDetectingLocation) {
      setLocationNotice(null);
    }
    wasDetectingRef.current = isDetectingLocation;
  }, [isDetectingLocation]);

  useEffect(() => {
    if (!isDetectingLocation) {
      setLocationNotice(null);
    }
  }, [locationName, isDetectingLocation]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (locationBoxRef.current && !locationBoxRef.current.contains(e.target as Node)) {
        setIsLocationInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onSearchCity(searchQuery.trim());
      setSearchQuery('');
      setIsSearchOpen(false);
      setLocationNotice(null);
    }
  };

  const handleDetectClick = () => {
    setLocationNotice("Requesting device GPS to provide local air quality...");
    onDetectLocation();
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs px-4 sm:px-6 py-3.5">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <img
            src="/logo.png"
            alt="ATMOSYN logo"
            className="w-11 h-11 object-contain shrink-0"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-brand italic text-xl sm:text-2xl font-bold tracking-tight bg-gradient-to-r from-blue-700 via-teal-500 to-emerald-500 bg-clip-text text-transparent leading-tight pr-1">
                ATMOSYN
              </h1>
              {isWinterMode && (
                <span className="text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200 px-2 py-0.5 rounded-full">
                  Winter mode
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 font-medium leading-tight">
              Your Intelligent Air &amp; Health Advisor
            </p>
          </div>
        </div>

        {/* Action Controls: Search, GPS Detect, Refresh, Location (right-most) */}
        <div className="flex flex-wrap items-center gap-2">
          {/* City Search Form */}
          {isSearchOpen ? (
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                placeholder="Search city (e.g. Coimbatore, Delhi)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-500 w-44 sm:w-56 bg-slate-50"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="px-2 py-1.5 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              onClick={() => setIsSearchOpen(true)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Search city"
            >
              <Search className="w-3.5 h-3.5 text-slate-500" />
              <span>Change City</span>
            </button>
          )}

          {/* GPS Detect Location Button */}
          <button
            onClick={handleDetectClick}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
            title="Use current device location"
            aria-label="Use current location"
          >
            <Navigation className="w-4 h-4 text-slate-600" />
          </button>

          {/* Refresh Data Button */}
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer disabled:opacity-50"
            title="Refresh air quality and weather"
            aria-label="Refresh data"
          >
            <RotateCw className={`w-4 h-4 text-slate-600 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
          </button>

          {/* Location Pill (Right-most) with Hover / Click Details Popover */}
          <div
            ref={locationBoxRef}
            className="relative"
            onMouseEnter={() => setIsLocationInfoOpen(true)}
            onMouseLeave={() => setIsLocationInfoOpen(false)}
          >
            <button
              type="button"
              onClick={() => setIsLocationInfoOpen((prev) => !prev)}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              aria-expanded={isLocationInfoOpen}
              aria-label="Location and monitoring station details"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="max-w-[160px] truncate">{locationName || "Detecting..."}</span>
            </button>

            {isLocationInfoOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl border border-slate-200 shadow-lg p-3 z-50 text-left">
                <div className="text-[11px] font-bold text-slate-900 mb-1">
                  {locationName || "Current Location"}
                </div>
                {stationName ? (
                  <p className="text-xs text-slate-600 leading-snug">
                    Station: {stationName}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400">Fetching station details...</p>
                )}
                {lastUpdated && (
                  <p className="text-[11px] text-slate-400 mt-1.5 pt-1.5 border-t border-slate-100">
                    • Updated {lastUpdated}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* One-Line Location Permission or Notice Bar */}
      {locationNotice && (
        <div className="max-w-6xl mx-auto mt-2 text-[11px] text-slate-500 bg-slate-50 px-3 py-1 rounded-md border border-slate-200 flex items-center justify-between">
          <span>{locationNotice}</span>
          <button onClick={() => setLocationNotice(null)} className="text-slate-400 hover:text-slate-600">×</button>
        </div>
      )}
    </header>
  );
}
