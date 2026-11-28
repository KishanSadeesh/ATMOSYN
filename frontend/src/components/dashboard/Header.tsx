import { useState } from 'react';
import { 
  Wind, 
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
  isWinterMode = false,
  onSearchCity,
  onDetectLocation,
  onRefresh
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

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
        {/* Brand & Active Location */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-xs shrink-0">
            <Wind className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 leading-tight">
                Urban Air Guardian
              </h1>
              {isWinterMode && (
                <span className="text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200 px-2 py-0.5 rounded-full">
                  Winter mode
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-bold text-slate-800">{locationName || "Detecting location..."}</span>
              {stationName && (
                <span className="text-slate-400 text-[11px] hidden md:inline">
                  • Station: {stationName}
                </span>
              )}
              {lastUpdated && (
                <span className="text-slate-400 text-[11px]">
                  • Updated {lastUpdated}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls: Search, GPS Detect, Refresh */}
        <div className="flex items-center gap-2">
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
