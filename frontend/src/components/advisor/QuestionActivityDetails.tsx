import React from 'react';
import { Clock, Hourglass, Sliders, Check, Car, Calendar } from 'lucide-react';
import type { ActivityDetail } from '../../types/advisor';

interface QuestionActivityDetailsProps {
  activityName: string;
  activityIndex: number;
  totalActivities: number;
  details?: ActivityDetail;
  onChange: (details: ActivityDetail) => void;
  onNext: () => void;
}

const WHEN_WINDOWS: Array<{ label: string; start: string; end: string }> = [
  { label: 'Early morning', start: '05:30', end: '08:30' },
  { label: 'Morning', start: '06:00', end: '11:00' },
  { label: 'Afternoon', start: '12:00', end: '16:00' },
  { label: 'Evening', start: '16:30', end: '20:00' },
  { label: 'Night', start: '20:00', end: '22:00' },
  { label: 'Flexible', start: '06:00', end: '21:00' },
];

const FLEXIBLE_DURATIONS: Array<{ label: string; minutes: number }> = [
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '60 min', minutes: 60 },
  { label: '90 min', minutes: 90 },
  { label: '2 hours', minutes: 120 },
];

const COMMUTE_OPTIONS: Array<{ label: string; minutes: number }> = [
  { label: 'None', minutes: 0 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '60 min', minutes: 60 },
];

function isDefaultFixedActivity(name: string): boolean {
  const lower = name.toLowerCase();
  return ['school', 'college', 'office', 'hospital', 'clinic', 'appointment'].some((k) =>
    lower.includes(k)
  );
}

function isSchoolOrCollege(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.includes('school') || lower.includes('college');
}

function computeMinutesBetween(start?: string, end?: string): number | undefined {
  if (!start || !end) return undefined;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return undefined;
  const startMin = sh * 60 + sm;
  let endMin = eh * 60 + em;
  if (endMin <= startMin) {
    endMin += 24 * 60; // overnight support
  }
  return endMin - startMin;
}

function formatDurationLabel(mins?: number): string {
  if (!mins) return 'Unknown';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h} hour${h > 1 ? 's' : ''}`;
  return `${m} min`;
}

function getActivitySuggestions(name: string): { windows: string[]; durations: number[] } {
  const lower = name.toLowerCase();
  if (['garden', 'walk', 'run', 'cycl', 'outdoor', 'sport', 'park', 'pet'].some((k) => lower.includes(k))) {
    return { windows: ['Early morning', 'Evening'], durations: [30, 45] };
  }
  if (['cook', 'clean'].some((k) => lower.includes(k))) {
    return { windows: ['Morning', 'Evening'], durations: [30, 60] };
  }
  if (['work', 'study', 'read', 'project'].some((k) => lower.includes(k))) {
    return { windows: ['Morning', 'Afternoon'], durations: [60, 120] };
  }
  if (['yoga', 'meditat', 'workout', 'exercise'].some((k) => lower.includes(k))) {
    return { windows: ['Early morning', 'Evening'], durations: [30, 45] };
  }
  return { windows: ['Morning'], durations: [30] };
}

export const QuestionActivityDetails: React.FC<QuestionActivityDetailsProps> = ({
  activityName,
  activityIndex,
  totalActivities,
  details,
  onChange,
  onNext,
}) => {
  const defaultFixed = isDefaultFixedActivity(activityName);
  const effectiveScheduleType: 'fixed' | 'flexible' =
    details?.schedule_type ||
    (details?.can_move === 'Fixed' ? 'fixed' : details?.can_move === 'Flexible' ? 'flexible' : defaultFixed ? 'fixed' : 'flexible');

  const isFixed = effectiveScheduleType === 'fixed';
  const showSchoolCollegeOptions = isSchoolOrCollege(activityName);

  const currentDetails: ActivityDetail = {
    when: details?.when || (isFixed ? 'Custom' : ''),
    duration: details?.duration || '',
    can_move: isFixed ? 'Fixed' : 'Flexible',
    schedule_type: effectiveScheduleType,
    start_time: details?.start_time,
    end_time: details?.end_time,
    commute_duration_minutes: details?.commute_duration_minutes ?? 0,
    is_all_day: details?.is_all_day ?? false,
    repeat_weekdays: details?.repeat_weekdays ?? false,
    not_sure_timing: details?.not_sure_timing ?? false,
    preferred_window: details?.preferred_window,
    duration_minutes: details?.duration_minutes,
    indoor_alternative_accepted: details?.indoor_alternative_accepted,
  };

  const handleScheduleTypeChange = (type: 'fixed' | 'flexible') => {
    onChange({
      ...currentDetails,
      schedule_type: type,
      can_move: type === 'fixed' ? 'Fixed' : 'Flexible',
      not_sure_timing: false,
    });
  };

  const handleFixedTimeChange = (field: 'start_time' | 'end_time', val: string) => {
    const nextStart = field === 'start_time' ? val : currentDetails.start_time;
    const nextEnd = field === 'end_time' ? val : currentDetails.end_time;
    const mins = computeMinutesBetween(nextStart, nextEnd);
    onChange({
      ...currentDetails,
      schedule_type: 'fixed',
      can_move: 'Fixed',
      is_all_day: false,
      not_sure_timing: false,
      [field]: val,
      when: nextStart ? `${nextStart}${nextEnd ? `–${nextEnd}` : ''}` : 'Custom',
      duration_minutes: mins,
      duration: mins ? formatDurationLabel(mins) : 'Unknown',
    });
  };

  const handleToggleAllDay = () => {
    const nextAllDay = !currentDetails.is_all_day;
    onChange({
      ...currentDetails,
      schedule_type: 'fixed',
      can_move: 'Fixed',
      is_all_day: nextAllDay,
      not_sure_timing: false,
      start_time: nextAllDay ? '00:00' : currentDetails.start_time,
      end_time: nextAllDay ? '23:59' : currentDetails.end_time,
      when: nextAllDay ? 'All day' : 'Custom',
      duration_minutes: nextAllDay ? 1439 : currentDetails.duration_minutes,
      duration: nextAllDay ? 'All day' : currentDetails.duration,
    });
  };

  const handleToggleNotSure = () => {
    const nextNotSure = !currentDetails.not_sure_timing;
    onChange({
      ...currentDetails,
      schedule_type: 'fixed',
      can_move: 'Fixed',
      not_sure_timing: nextNotSure,
      is_all_day: false,
      start_time: nextNotSure ? undefined : currentDetails.start_time,
      end_time: nextNotSure ? undefined : currentDetails.end_time,
      when: nextNotSure ? 'Not sure' : 'Custom',
      duration: nextNotSure ? 'Unknown' : currentDetails.duration,
      duration_minutes: nextNotSure ? undefined : currentDetails.duration_minutes,
    });
  };

  const handleFlexibleWhenSelect = (opt: { label: string; start: string; end: string }) => {
    onChange({
      ...currentDetails,
      schedule_type: 'flexible',
      can_move: 'Flexible',
      when: opt.label,
      preferred_window: { start: opt.start, end: opt.end },
    });
  };

  const handleFlexibleDurationSelect = (opt: { label: string; minutes: number }) => {
    onChange({
      ...currentDetails,
      schedule_type: 'flexible',
      can_move: 'Flexible',
      duration: opt.label,
      duration_minutes: opt.minutes,
    });
  };

  const isComplete = isFixed
    ? Boolean(
        currentDetails.is_all_day ||
          currentDetails.not_sure_timing ||
          currentDetails.start_time
      )
    : Boolean(currentDetails.when && (currentDetails.duration || currentDetails.duration_minutes));

  const fixedDurationMins = computeMinutesBetween(currentDetails.start_time, currentDetails.end_time);
  const suggestions = getActivitySuggestions(activityName);

  return (
    <div className="flex-1 flex flex-col justify-between max-w-lg mx-auto w-full py-4">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-700 tracking-wider uppercase">
            Activity {activityIndex + 1} of {totalActivities}
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-1">
          {isFixed ? (
            <>
              Set your schedule for <span className="text-emerald-700">{activityName}</span>
            </>
          ) : (
            <>
              When and how long for <span className="text-emerald-700">{activityName}</span>?
            </>
          )}
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          {isFixed
            ? `Enter your actual start and finish times for ${activityName}.`
            : `Choose your preferred window and duration for ${activityName} (suggested options are highlighted).`}
        </p>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-5">
          {/* Schedule Type Toggle */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-600" />
              <span>Schedule type</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['fixed', 'flexible'] as const).map((type) => {
                const active = effectiveScheduleType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleScheduleTypeChange(type)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border capitalize ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span>{type === 'fixed' ? 'Fixed commitment' : 'Flexible'}</span>
                    {active && <Check className="w-3.5 h-3.5 text-emerald-200" />}
                  </button>
                );
              })}
            </div>
          </div>

          {isFixed ? (
            <>
              {/* Fixed Start & End Time */}
              {!currentDetails.is_all_day && !currentDetails.not_sure_timing && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Start time
                    </label>
                    <input
                      type="time"
                      value={currentDetails.start_time || ''}
                      onChange={(e) => handleFixedTimeChange('start_time', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      End time
                    </label>
                    <input
                      type="time"
                      value={currentDetails.end_time || ''}
                      onChange={(e) => handleFixedTimeChange('end_time', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-slate-50 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {fixedDurationMins !== undefined && !currentDetails.is_all_day && !currentDetails.not_sure_timing && (
                <div className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-2 rounded-xl">
                  Duration preserved: {formatDurationLabel(fixedDurationMins)}
                </div>
              )}

              {/* Quick Fixed Options: All-day & Not sure */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleToggleAllDay}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    currentDetails.is_all_day
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  All day
                </button>
                <button
                  type="button"
                  onClick={handleToggleNotSure}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    currentDetails.not_sure_timing
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  Not sure
                </button>
                {showSchoolCollegeOptions && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...currentDetails,
                        repeat_weekdays: !currentDetails.repeat_weekdays,
                      })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                      currentDetails.repeat_weekdays
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Repeat weekdays</span>
                  </button>
                )}
              </div>

              {/* Optional Commute Duration */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
                  <Car className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Travel / commute time (one way)</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {COMMUTE_OPTIONS.map((opt) => {
                    const isSelected = (currentDetails.commute_duration_minutes ?? 0) === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...currentDetails,
                            commute_duration_minutes: opt.minutes,
                          })
                        }
                        className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold text-center transition cursor-pointer border ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Flexible Preferred Window */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Preferred time window</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {WHEN_WINDOWS.map((opt) => {
                    const isSelected = currentDetails.when === opt.label;
                    const isSuggested = suggestions.windows.includes(opt.label);
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleFlexibleWhenSelect(opt)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-semibold text-center transition cursor-pointer border flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : isSuggested
                            ? 'bg-emerald-50/60 text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSuggested && !isSelected && (
                          <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                            Suggested
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Flexible Duration */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
                  <Hourglass className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Desired duration</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {FLEXIBLE_DURATIONS.map((opt) => {
                    const isSelected =
                      currentDetails.duration_minutes === opt.minutes ||
                      currentDetails.duration === opt.label;
                    const isSuggested = suggestions.durations.includes(opt.minutes);
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => handleFlexibleDurationSelect(opt)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-semibold text-center transition cursor-pointer border flex flex-col items-center justify-center gap-0.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : isSuggested
                            ? 'bg-emerald-50/60 text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {isSuggested && !isSelected && (
                          <span className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                            Suggested
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Sticky Action */}
      <div className="pt-8">
        <button
          type="button"
          onClick={onNext}
          disabled={!isComplete}
          className="w-full py-3.5 px-6 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl font-bold text-sm shadow-sm transition active:scale-[0.99] cursor-pointer"
        >
          {activityIndex + 1 < totalActivities ? 'Next activity' : 'Next'}
        </button>
      </div>
    </div>
  );
};
