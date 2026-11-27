import { useState, useEffect } from 'react';
import { Activity, ShieldCheck, Wind, Sparkles, CheckCircle2 } from 'lucide-react';

interface BackendHealth {
  status: string;
  project: string;
  environment: string;
  timestamp: string;
}

export function App() {
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then(res => {
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        return res.json();
      })
      .then(data => {
        setHealth(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-sm">
            <Wind className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Urban Air Guardian</h1>
            <p className="text-xs text-slate-500 font-medium">Phase 2 Foundation Verification</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
            Phase 2: Ready
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 space-y-6">
        {/* Banner */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-start space-x-4">
            <div className="p-3 bg-emerald-50 rounded-lg text-emerald-600">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-slate-900">Project Foundation Initialized</h2>
              <p className="text-sm text-slate-600 mt-1">
                React 18/TypeScript with Tailwind CSS, Vite Proxy, and FastAPI backend foundation are established.
              </p>
            </div>
          </div>
        </div>

        {/* System Health Check Status */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <h3 className="text-md font-semibold text-slate-800 flex items-center space-x-2 mb-4">
            <Activity className="w-5 h-5 text-indigo-600" />
            <span>FastAPI Backend Health Probe</span>
          </h3>

          {loading && (
            <div className="flex items-center space-x-2 text-sm text-slate-500 py-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-400 border-t-transparent" />
              <span>Connecting to backend proxy (/api/health)...</span>
            </div>
          )}

          {health && (
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm space-y-2">
              <div className="flex items-center space-x-2 text-emerald-800 font-semibold">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Backend Connected Successfully!</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 pt-2 font-mono">
                <div><strong>Status:</strong> {health.status}</div>
                <div><strong>Project:</strong> {health.project}</div>
                <div><strong>Environment:</strong> {health.environment}</div>
                <div><strong>Timestamp:</strong> {health.timestamp}</div>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              <p className="font-semibold">Backend server not yet running on port 8000.</p>
              <p className="text-xs text-amber-700 mt-1 font-mono">Notice: {error}</p>
              <p className="text-xs text-slate-600 mt-2">
                Start the backend using: <code>uvicorn app.main:app --reload --port 8000</code> in the backend directory.
              </p>
            </div>
          )}
        </div>

        {/* Phase 2 Checklist */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <h3 className="text-md font-semibold text-slate-800 mb-3 flex items-center space-x-2">
            <Sparkles className="w-5 h-5 text-emerald-600" />
            <span>Phase 2 Checklist Completed</span>
          </h3>
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>React + TypeScript + Vite initialized</span>
            </li>
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Tailwind CSS, PostCSS & Autoprefixer configured</span>
            </li>
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>UI and visualization dependencies installed (Lucide, Recharts, Leaflet, Axios)</span>
            </li>
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>FastAPI backend application structure, CORS, and health endpoints configured</span>
            </li>
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Vite reverse proxy configured for <code>/api</code> to FastAPI</span>
            </li>
            <li className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Environment variables templates and Git ignore configured</span>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}

export default App;
