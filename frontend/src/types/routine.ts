export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type LocationType = 'Indoor' | 'Outdoor' | 'Transit';
export type ActionType = 'As Planned' | 'Rescheduled' | 'Modified' | 'Alternative' | 'Precaution';

export interface TaskItem {
  task_id: string;
  title: string;
  description: string;
  category: string;
  scheduled_time: string;
  estimated_duration_minutes: number;
  priority: PriorityLevel;
  location_type: LocationType;
  action_type: ActionType;
  reason: string;
  precautions: string[];
  is_completed: boolean;
}

export interface AQIContext {
  value: number;
  category: string;
  standard: string;
  source: string;
  station_name: string;
  timestamp: string;
}

export interface WeatherContext {
  temperature_c: number;
  humidity_percent: number;
  wind_speed_kmh: number;
  description: string;
}

export interface RoutineResponse {
  routine_id: string;
  routine_title: string;
  location: string;
  generated_at: string;
  aqi_context: AQIContext;
  weather_context: WeatherContext;
  daily_summary: string;
  tasks: TaskItem[];
  alternative_suggestions: string[];
  important_notes: string[];
}
