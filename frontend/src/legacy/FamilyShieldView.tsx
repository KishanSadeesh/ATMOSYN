import React from 'react';
import { Shield, AlertCircle, HeartHandshake, Baby, UserCheck } from 'lucide-react';

export const FamilyShieldView: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">AI Family Air Shield</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Household vulnerability profiles and protective guidance calibrated for sensitive age groups.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Children Profile Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2">
            <Baby className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Infants & Young Children (&lt;5 years)</h3>
          </div>
          <p className="text-xs text-slate-600">
            Children breathe faster than adults and have developing lung alveolar structures, inhaling more air per kilogram of body weight.
          </p>
          <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg text-xs space-y-1 text-indigo-900">
            <span className="font-bold block">Guidance during Moderate or Poor AQI:</span>
            <span>• Avoid morning playground visits before 10 AM when temperature inversions trap surface particles.</span>
            <span>• Ensure daytime naps occur in rooms with active HEPA air filtration.</span>
          </div>
        </div>

        {/* Older Adults Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2">
            <UserCheck className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Older Adults (60+ years)</h3>
          </div>
          <p className="text-xs text-slate-600">
            Older adults face heightened cardiovascular sensitivity to fine PM2.5, which can trigger arterial inflammation.
          </p>
          <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-lg text-xs space-y-1 text-emerald-900">
            <span className="font-bold block">Guidance:</span>
            <span>• Replace outdoor brisk morning walks with light indoor mobility exercises when AQI exceeds 150.</span>
            <span>• Keep windows closed during early morning peak smog hours.</span>
          </div>
        </div>

        {/* Asthma & Respiratory Conditions */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2">
            <HeartHandshake className="w-5 h-5 text-rose-600" />
            <h3 className="text-sm font-bold text-slate-900">Asthma & Respiratory Sensitivities</h3>
          </div>
          <p className="text-xs text-slate-600">
            Elevated PM2.5 and Ozone (O3) provoke bronchial constriction and hyperresponsiveness.
          </p>
          <div className="p-3 bg-rose-50 border border-rose-100 rounded-lg text-xs space-y-1 text-rose-900">
            <span className="font-bold block">Actionable Precautions:</span>
            <span>• Keep prescribed inhalers within easy reach at all times.</span>
            <span>• Wear a certified N95 respirator if traveling outdoors on two-wheelers or foot.</span>
          </div>
        </div>

        {/* Pregnant Members */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-bold text-slate-900">Expectant Mothers</h3>
          </div>
          <p className="text-xs text-slate-600">
            Maternal exposure to fine particulate pollution can influence fetal oxygenation and blood pressure.
          </p>
          <div className="p-3 bg-amber-50 border border-amber-100 rounded-lg text-xs space-y-1 text-amber-900">
            <span className="font-bold block">Guidance:</span>
            <span>• Minimize transit through heavy traffic corridors during peak traffic rush hours.</span>
            <span>• Maintain consistent indoor filtration in sleeping quarters.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
