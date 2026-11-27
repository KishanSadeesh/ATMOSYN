import React, { useState } from 'react';
import type { RoutineResponse } from '../types/routine';
import { routineApi } from '../api/client';
import { CheckCircle2, Clock, MapPin, AlertTriangle, Shield, RefreshCw } from 'lucide-react';

interface Props {
  routine: RoutineResponse;
  onRegenerateRequested: () => void;
}

export const RoutineView: React.FC<Props> = ({ routine: initialRoutine, onRegenerateRequested }) => {
  const [routine, setRoutine] = useState<RoutineResponse>(initialRoutine);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  const toggleTask = async (taskId: string, currentStatus: boolean) => {
    setUpdatingTaskId(taskId);
    try {
      const updated = await routineApi.updateTaskStatus(routine.routine_id, taskId, !currentStatus);
      setRoutine(updated);
    } catch (err) {
      console.error('Failed to update task status:', err);
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case 'high': return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'medium': return 'bg-amber-100 text-amber-800 border-amber-200';
      default: return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
  };

  const getActionColor = (action: string) => {
    switch (action.toLowerCase()) {
      case 'alternative': return 'bg-purple-100 text-purple-800';
      case 'modified': return 'bg-blue-100 text-blue-800';
      case 'precaution': return 'bg-amber-100 text-amber-800';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const completedCount = routine.tasks.filter(t => t.is_completed).length;

  return (
    <div className="space-y-6">
      {/* Routine Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Personalized Routine</span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                {routine.routine_id}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">{routine.routine_title}</h2>
            <div className="flex items-center space-x-3 text-xs text-slate-500 mt-1 font-mono">
              <span className="flex items-center space-x-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>{routine.location}</span>
              </span>
              <span>• Generated {routine.generated_at.slice(11, 16)} UTC</span>
            </div>
          </div>
          <button
            onClick={onRegenerateRequested}
            className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center space-x-1.5 self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Modify Answers</span>
          </button>
        </div>

        {/* Environmental Context Pill */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-3 bg-slate-50 rounded-lg border border-slate-100">
          <div>
            <span className="font-bold text-slate-700">Air Quality Context:</span>
            <span className="ml-1 text-slate-900 font-bold">{routine.aqi_context.value} ({routine.aqi_context.category})</span>
            <span className="text-slate-500 block text-[11px]">Station: {routine.aqi_context.station_name}</span>
          </div>
          <div>
            <span className="font-bold text-slate-700">Weather Context:</span>
            <span className="ml-1 text-slate-900 font-bold">{routine.weather_context.temperature_c}°C, {routine.weather_context.description}</span>
            <span className="text-slate-500 block text-[11px]">Humidity: {routine.weather_context.humidity_percent}% • Wind: {routine.weather_context.wind_speed_kmh} km/h</span>
          </div>
        </div>

        {/* Daily Summary */}
        <p className="text-sm text-slate-700 bg-emerald-50/50 border border-emerald-100 p-3.5 rounded-lg leading-relaxed">
          {routine.daily_summary}
        </p>

        {/* Progress Bar */}
        <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
          <span className="font-semibold">Daily Tasks: {completedCount} of {routine.tasks.length} Completed</span>
          <span className="font-bold text-emerald-600">{Math.round((completedCount / routine.tasks.length) * 100)}%</span>
        </div>
        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
          <div
            className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(completedCount / routine.tasks.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Task Cards List */}
      <div className="space-y-4">
        <h3 className="text-md font-bold text-slate-800">Recommended Timeline & Activities</h3>
        {routine.tasks.map((task, idx) => (
          <div
            key={task.task_id}
            className={`bg-white border rounded-xl p-5 shadow-sm transition ${
              task.is_completed ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-start space-x-3">
              <button
                onClick={() => toggleTask(task.task_id, task.is_completed)}
                disabled={updatingTaskId === task.task_id}
                className="mt-0.5 text-slate-400 hover:text-emerald-600 transition"
              >
                {task.is_completed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 fill-emerald-100" />
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-slate-300 hover:border-emerald-600" />
                )}
              </button>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-mono font-bold text-slate-400">#{idx + 1}</span>
                    <h4 className={`text-base font-bold ${task.is_completed ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                      {task.title}
                    </h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    <span className={`px-2 py-0.5 rounded border ${getPriorityColor(task.priority)}`}>
                      {task.priority} Priority
                    </span>
                    <span className={`px-2 py-0.5 rounded ${getActionColor(task.action_type)}`}>
                      {task.action_type}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {task.location_type}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-600">{task.description}</p>

                {/* Meta details */}
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-medium pt-1">
                  <span className="flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Time: {task.scheduled_time}</span>
                  </span>
                  <span>Est. Duration: {task.estimated_duration_minutes} mins</span>
                  <span>Category: {task.category}</span>
                </div>

                {/* Reasoning */}
                <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1 mt-2">
                  <div className="font-bold text-slate-700 flex items-center space-x-1">
                    <Shield className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Environmental Reasoning:</span>
                  </div>
                  <p className="text-slate-600">{task.reason}</p>
                </div>

                {/* Precautions */}
                {task.precautions.length > 0 && (
                  <div className="text-xs space-y-1 pt-1">
                    <span className="font-bold text-slate-700 block">Required Precautions:</span>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {task.precautions.map((prec, pIdx) => (
                        <li key={pIdx}>{prec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Alternative Suggestions & Important Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {routine.alternative_suggestions.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center space-x-1.5">
              <span>Alternative Suggestions</span>
            </h4>
            <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
              {routine.alternative_suggestions.map((alt, i) => (
                <li key={i}>{alt}</li>
              ))}
            </ul>
          </div>
        )}

        {routine.important_notes.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
            <h4 className="text-sm font-bold text-amber-800 flex items-center space-x-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Important Considerations</span>
            </h4>
            <ul className="list-disc list-inside text-xs text-slate-600 space-y-1">
              {routine.important_notes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
