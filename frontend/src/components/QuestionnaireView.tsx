import React, { useState } from 'react';
import type { QuestionnaireSubmission, ActivityItem, TimeSlot, ActivityCategory } from '../types/questionnaire';
import type { RoutineResponse } from '../types/routine';
import { agentApi } from '../api/client';
import { ArrowRight, ArrowLeft, CheckCircle2, Sparkles, Plus, Trash2, AlertCircle } from 'lucide-react';

interface Props {
  onRoutineGenerated: (routine: RoutineResponse) => void;
}

const PRESET_ACTIVITIES = [
  { name: 'Morning Walking', category: 'Outdoor' as ActivityCategory, duration: 30, slot: 'Early Morning (5-8 AM)' as TimeSlot },
  { name: 'Running or Jogging', category: 'Outdoor' as ActivityCategory, duration: 45, slot: 'Early Morning (5-8 AM)' as TimeSlot },
  { name: 'Cycling', category: 'Outdoor' as ActivityCategory, duration: 60, slot: 'Morning (8-11 AM)' as TimeSlot },
  { name: 'Commute to Work / Office', category: 'Travel' as ActivityCategory, duration: 45, slot: 'Morning (8-11 AM)' as TimeSlot },
  { name: 'School / College Transit', category: 'Travel' as ActivityCategory, duration: 30, slot: 'Early Morning (5-8 AM)' as TimeSlot },
  { name: 'Working from Home', category: 'Indoor' as ActivityCategory, duration: 240, slot: 'Morning (8-11 AM)' as TimeSlot },
  { name: 'Indoor Yoga / Exercise', category: 'Indoor' as ActivityCategory, duration: 45, slot: 'Evening (3-6 PM)' as TimeSlot },
  { name: 'Taking Children to Park', category: 'Outdoor' as ActivityCategory, duration: 60, slot: 'Evening (3-6 PM)' as TimeSlot },
  { name: 'Walking Pets', category: 'Outdoor' as ActivityCategory, duration: 20, slot: 'Night (6 PM onwards)' as TimeSlot },
];

export const QuestionnaireView: React.FC<Props> = ({ onRoutineGenerated }) => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [activities, setActivities] = useState<ActivityItem[]>([
    {
      id: 'act_1',
      name: 'Morning Walking',
      category: 'Outdoor',
      preferred_time_slot: 'Early Morning (5-8 AM)',
      duration_minutes: 30,
      is_flexible: true
    },
    {
      id: 'act_2',
      name: 'Commute to Work / Office',
      category: 'Travel',
      preferred_time_slot: 'Morning (8-11 AM)',
      duration_minutes: 45,
      is_flexible: false
    }
  ]);

  const [customActName, setCustomActName] = useState('');
  const [customActCategory, setCustomActCategory] = useState<ActivityCategory>('Outdoor');

  // Household
  const [household, setHousehold] = useState({
    members: ['Myself'],
    has_children_under_5: false,
    has_children_5_to_12: false,
    has_teenagers: false,
    has_adults: true,
    has_elderly: false,
    has_asthma: false,
    has_respiratory_condition: false,
    has_pollution_sensitivity: false,
    is_pregnant: false
  });

  // Indoor Facilities
  const [facilities, setFacilities] = useState({
    has_hepa_purifier: true,
    has_ac: true,
    has_exhaust_fan: true,
    has_kitchen_chimney: false,
    has_ventilation: true,
    can_open_windows: true,
    has_plants: true,
    none_of_above: false,
    not_sure: false
  });

  // Location
  const [location, setLocation] = useState({
    location_name: 'Anand Vihar, Delhi',
    latitude: 28.6508,
    longitude: 77.3153,
    station_id: 'DEL001',
    station_name: 'Anand Vihar, Delhi'
  });

  // Preferences
  const [preferences, setPreferences] = useState('Need to travel for work without delay. Prefer indoor workouts if outdoor AQI is unhealthy.');

  const togglePresetActivity = (preset: typeof PRESET_ACTIVITIES[0]) => {
    const existing = activities.find(a => a.name === preset.name);
    if (existing) {
      setActivities(activities.filter(a => a.name !== preset.name));
    } else {
      setActivities([
        ...activities,
        {
          id: `act_${Date.now()}`,
          name: preset.name,
          category: preset.category,
          preferred_time_slot: preset.slot,
          duration_minutes: preset.duration,
          is_flexible: true
        }
      ]);
    }
  };

  const addCustomActivity = () => {
    if (!customActName.trim()) return;
    setActivities([
      ...activities,
      {
        id: `act_${Date.now()}`,
        name: customActName.trim(),
        category: customActCategory,
        preferred_time_slot: 'Morning (8-11 AM)',
        duration_minutes: 30,
        is_flexible: true
      }
    ]);
    setCustomActName('');
  };

  const removeActivity = (id: string) => {
    setActivities(activities.filter(a => a.id !== id));
  };

  const updateActivity = (id: string, updates: Partial<ActivityItem>) => {
    setActivities(activities.map(a => (a.id === id ? { ...a, ...updates } : a)));
  };

  const handleSubmit = async () => {
    if (activities.length === 0) {
      setError('Please select or add at least one planned activity.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload: QuestionnaireSubmission = {
        activities,
        household,
        indoor_facilities: facilities,
        location,
        additional_preferences: preferences
      };
      const routine = await agentApi.generateRoutine(payload);
      onRoutineGenerated(routine);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Routine generation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
      {/* Questionnaire Header & Progress */}
      <div className="border-b border-slate-200 pb-4 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Step {step} of 7</span>
          <h2 className="text-lg font-bold text-slate-800">
            {step === 1 && 'What activities are you planning today?'}
            {step === 2 && 'When do you plan to do each activity?'}
            {step === 3 && 'Estimated duration for each activity'}
            {step === 4 && 'Who is part of your household?'}
            {step === 5 && 'What is your indoor environment like?'}
            {step === 6 && 'Confirm your location'}
            {step === 7 && 'Any additional preferences or fixed timings?'}
          </h2>
        </div>
        <div className="flex space-x-1">
          {[1, 2, 3, 4, 5, 6, 7].map(s => (
            <div
              key={s}
              className={`w-2.5 h-2.5 rounded-full ${s === step ? 'bg-emerald-600' : s < step ? 'bg-emerald-200' : 'bg-slate-200'}`}
            />
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-700 rounded-lg flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Select Activities */}
      {step === 1 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Select from common daily activities or add custom routines. Each activity is categorized as Outdoor, Travel, or Indoor.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PRESET_ACTIVITIES.map(preset => {
              const selected = activities.some(a => a.name === preset.name);
              return (
                <button
                  key={preset.name}
                  onClick={() => togglePresetActivity(preset)}
                  className={`p-3 rounded-lg border text-left flex items-center justify-between transition ${
                    selected ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <span className="text-sm font-semibold block">{preset.name}</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {preset.category} • ~{preset.duration}m
                    </span>
                  </div>
                  {selected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </button>
              );
            })}
          </div>

          {/* Custom activity input */}
          <div className="pt-2 border-t border-slate-100 flex gap-2 items-center">
            <input
              type="text"
              placeholder="Add custom activity..."
              value={customActName}
              onChange={(e) => setCustomActName(e.target.value)}
              className="flex-1 text-xs border border-slate-300 rounded-lg px-3 py-2"
            />
            <select
              value={customActCategory}
              onChange={(e) => setCustomActCategory(e.target.value as ActivityCategory)}
              className="text-xs border border-slate-300 rounded-lg px-2 py-2 bg-white"
            >
              <option value="Outdoor">Outdoor</option>
              <option value="Travel">Travel</option>
              <option value="Indoor">Indoor</option>
            </select>
            <button
              onClick={addCustomActivity}
              className="px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Timings */}
      {step === 2 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Specify the preferred time slot for each selected activity. The AI will compare this with the hourly pollution forecast.
          </p>
          <div className="space-y-3">
            {activities.map(act => (
              <div key={act.id} className="p-3 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-slate-800">{act.name}</span>
                  <span className="text-xs text-slate-500 block font-mono">Type: {act.category}</span>
                </div>
                <select
                  value={act.preferred_time_slot}
                  onChange={(e) => updateActivity(act.id, { preferred_time_slot: e.target.value as TimeSlot })}
                  className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white font-medium text-slate-700"
                >
                  <option value="Early Morning (5-8 AM)">Early Morning (5-8 AM)</option>
                  <option value="Morning (8-11 AM)">Morning (8-11 AM)</option>
                  <option value="Afternoon (11 AM-3 PM)">Afternoon (11 AM-3 PM)</option>
                  <option value="Evening (3-6 PM)">Evening (3-6 PM)</option>
                  <option value="Night (6 PM onwards)">Night (6 PM onwards)</option>
                  <option value="Flexible">Flexible</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: Duration & Flexibility */}
      {step === 3 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Configure how long each activity takes and whether your schedule can be rescheduled if AQI is high.
          </p>
          <div className="space-y-3">
            {activities.map(act => (
              <div key={act.id} className="p-3 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-800">{act.name}</span>
                  <button onClick={() => removeActivity(act.id)} className="text-slate-400 hover:text-rose-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="text-slate-600">Duration:</span>
                    <input
                      type="number"
                      min="5"
                      max="480"
                      value={act.duration_minutes}
                      onChange={(e) => updateActivity(act.id, { duration_minutes: parseInt(e.target.value) || 30 })}
                      className="w-16 border border-slate-300 rounded px-2 py-1 text-center font-bold"
                    />
                    <span className="text-slate-500">minutes</span>
                  </div>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={act.is_flexible}
                      onChange={(e) => updateActivity(act.id, { is_flexible: e.target.checked })}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-slate-700 font-medium">Flexible timing (can reschedule)</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STEP 4: Household Composition */}
      {step === 4 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Tell us about household members and environmental sensitivities. The AI adjusts health advisories accordingly.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { key: 'has_children_under_5', label: 'Children below 5 years' },
              { key: 'has_children_5_to_12', label: 'Children 5–12 years' },
              { key: 'has_teenagers', label: 'Teenagers' },
              { key: 'has_adults', label: 'Adults' },
              { key: 'has_elderly', label: 'Older Adults (60+ years)' },
              { key: 'has_asthma', label: 'Members with Asthma' },
              { key: 'has_respiratory_condition', label: 'Respiratory or Cardiovascular conditions' },
              { key: 'has_pollution_sensitivity', label: 'Individuals particularly sensitive to smog' },
              { key: 'is_pregnant', label: 'Pregnant household member' },
            ].map(item => (
              <label key={item.key} className="flex items-center space-x-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={(household as any)[item.key]}
                  onChange={(e) => setHousehold({ ...household, [item.key]: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span className="font-medium text-slate-800">{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* STEP 5: Indoor Facilities */}
      {step === 5 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Which equipment or facilities are available in your home? Recommendations will reflect actual available filters.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { key: 'has_hepa_purifier', label: 'HEPA Air Purifier' },
              { key: 'has_ac', label: 'Air Conditioner' },
              { key: 'has_exhaust_fan', label: 'Exhaust Fan (Kitchen/Bathroom)' },
              { key: 'has_kitchen_chimney', label: 'Kitchen Chimney' },
              { key: 'has_ventilation', label: 'Indoor Ventilation System' },
              { key: 'can_open_windows', label: 'Windows that can be opened safely' },
              { key: 'has_plants', label: 'Indoor Plants' },
            ].map(item => (
              <label key={item.key} className="flex items-center space-x-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={(facilities as any)[item.key]}
                  onChange={(e) => setFacilities({ ...facilities, [item.key]: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span className="font-medium text-slate-800">{item.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* STEP 6: Location */}
      {step === 6 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Confirm your monitoring location to retrieve actual local station measurements.
          </p>
          <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Location Name</label>
              <input
                type="text"
                value={location.location_name}
                onChange={(e) => setLocation({ ...location, location_name: e.target.value })}
                className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={location.latitude}
                  onChange={(e) => setLocation({ ...location, latitude: parseFloat(e.target.value) || 28.6 })}
                  className="w-full border border-slate-300 rounded p-2 bg-white"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={location.longitude}
                  onChange={(e) => setLocation({ ...location, longitude: parseFloat(e.target.value) || 77.2 })}
                  className="w-full border border-slate-300 rounded p-2 bg-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 7: Preferences & Submission */}
      {step === 7 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Any non-negotiable timings, pet requirements, or specific routines to consider?
          </p>
          <textarea
            rows={4}
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            placeholder="e.g. Cannot change office timings; dog walking required before 8 AM; prefer indoor workouts if AQI > 200..."
            className="w-full text-xs border border-slate-300 rounded-lg p-3"
          />
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 space-y-1">
            <span className="font-bold block">Ready to Generate Routine:</span>
            <span>• {activities.length} planned activities</span>
            <span>• Context: {location.location_name}</span>
            <span>• Real-time AQI and Open-Meteo weather will be supplied to the AI engine.</span>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
        {step > 1 ? (
          <button
            onClick={() => setStep(step - 1)}
            disabled={loading}
            className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center space-x-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        ) : <div />}

        {step < 7 ? (
          <button
            onClick={() => {
              if (step === 1 && activities.length === 0) {
                setError('Please select or add at least one planned activity.');
                return;
              }
              setError(null);
              setStep(step + 1);
            }}
            className="px-5 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 flex items-center space-x-1"
          >
            <span>Continue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 flex items-center space-x-2 shadow-sm transition disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Synthesizing Routine with AI...' : 'Generate My Daily Routine'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
