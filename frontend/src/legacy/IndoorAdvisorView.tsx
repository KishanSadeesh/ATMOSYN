import React from 'react';
import { Home, CheckSquare, Wind, Fan, Flame } from 'lucide-react';

export const IndoorAdvisorView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
            <Home className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Indoor Air Quality (IAQ) Advisor</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Practical checklist to keep indoor pollution low without claims of unmeasured indoor readings.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* HEPA Filtration */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-slate-800">
            <Wind className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold">HEPA Air Purifier Optimization</h3>
          </div>
          <p className="text-xs text-slate-600">
            True HEPA filters capture 99.97% of particles down to 0.3 microns (including PM2.5, pollen, and dust).
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
            <li>Place purifiers centrally, away from walls or obstructions.</li>
            <li>Run continuously on medium or auto in occupied living rooms and bedrooms.</li>
            <li>Ensure windows and external doors remain shut while purifiers run.</li>
          </ul>
        </div>

        {/* Kitchen Chimney & Exhaust */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-slate-800">
            <Flame className="w-5 h-5 text-orange-600" />
            <h3 className="text-sm font-bold">Kitchen Exhaust & Cooking Practices</h3>
          </div>
          <p className="text-xs text-slate-600">
            Frying, roasting, and gas combustion generate sharp spikes in indoor PM2.5 and nitrogen dioxide (NO2).
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
            <li>Always switch on kitchen exhaust fans or chimneys before igniting burners.</li>
            <li>Keep the kitchen door closed to prevent smoke dispersion into living rooms.</li>
            <li>Allow exhaust fans to run for 5-10 minutes after cooking finishes.</li>
          </ul>
        </div>

        {/* Window Management */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-slate-800">
            <Fan className="w-5 h-5 text-blue-600" />
            <h3 className="text-sm font-bold">Natural Ventilation Timing</h3>
          </div>
          <p className="text-xs text-slate-600">
            Ventilation is essential to prevent CO2 buildup, but must align with cleaner outdoor forecast hours.
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
            <li>Keep windows sealed between 5 AM and 10 AM during inversion hours.</li>
            <li>Open opposite windows for 15 minutes during mid-afternoon (2-4 PM) when atmospheric mixing is highest.</li>
          </ul>
        </div>

        {/* Smoke & Dust Mitigation */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-slate-800">
            <CheckSquare className="w-5 h-5 text-purple-600" />
            <h3 className="text-sm font-bold">Zero-Combustion Policy</h3>
          </div>
          <p className="text-xs text-slate-600">
            Indoor burning directly saturates domestic breathing zones with carcinogens and fine particles.
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 list-disc list-inside">
            <li>Avoid incense sticks (agarbatti), mosquito coils, or candles indoors.</li>
            <li>Use damp mopping instead of dry sweeping to capture dust without resuspending it into the air.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
