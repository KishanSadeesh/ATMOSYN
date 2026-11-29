import axios from 'axios';
import type { CurrentAQIResponse, HourlyAQIResponse } from '../types/aqi';
import type { CurrentWeatherResponse, HourlyWeatherResponse } from '../types/weather';
import type { LocationResolveResponse } from '../types/location';
import { getIdToken } from '../services/firebase';

// Module 7: token is set dynamically after Firebase auth
let _authToken = '';

export function setAuthToken(token: string) {
  _authToken = token;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Firebase ID token to every request (auto-refreshes via Firebase SDK if near expiry)
api.interceptors.request.use(async (config) => {
  const token = (await getIdToken()) || _authToken;
  if (token) {
    _authToken = token;
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Retry once with a force-refreshed Firebase ID token on 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const freshToken = await getIdToken(true);
      if (freshToken) {
        _authToken = freshToken;
        originalRequest.headers.Authorization = `Bearer ${freshToken}`;
        return api(originalRequest);
      }
    }
    return Promise.reject(error);
  }
);

export const healthApi = {
  check: async (): Promise<{ status: string; project: string; environment: string; timestamp: string }> => {
    const res = await axios.get(`${API_BASE}/health`);
    return res.data;
  },
};

export const locationApi = {
  resolve: async (params: { query?: string; lat?: number; lon?: number }): Promise<LocationResolveResponse> => {
    const res = await api.get<LocationResolveResponse>('/location/resolve', { params });
    return res.data;
  },
};

export const airQualityApi = {
  getCurrent: async (lat: number = 11.0168, lon: number = 76.9558, city?: string): Promise<CurrentAQIResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (city) params.city = city;
    const res = await api.get<CurrentAQIResponse>('/air-quality/current', { params });
    return res.data;
  },

  getHourly: async (lat: number = 11.0168, lon: number = 76.9558, location_name?: string): Promise<HourlyAQIResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (location_name) params.location_name = location_name;
    const res = await api.get<HourlyAQIResponse>('/air-quality/hourly', { params });
    return res.data;
  },
};

export const weatherApi = {
  getCurrent: async (lat: number = 11.0168, lon: number = 76.9558, location_name?: string): Promise<CurrentWeatherResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (location_name) params.location_name = location_name;
    const res = await api.get<CurrentWeatherResponse>('/weather/current', { params });
    return res.data;
  },

  getHourly: async (lat: number = 11.0168, lon: number = 76.9558, location_name?: string): Promise<HourlyWeatherResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (location_name) params.location_name = location_name;
    const res = await api.get<HourlyWeatherResponse>('/weather/hourly', { params });
    return res.data;
  },
};

// ─── Module 7: Session-backed advisor API ───

export const sessionApi = {
  /** Get today's advisor session state */
  getSession: async () => {
    const res = await api.get('/advisor/session');
    return res.data;
  },

  /** Start a new session (or Start Over) */
  startSession: async (date?: string) => {
    const res = await api.post('/advisor/start', { date });
    return res.data;
  },

  /** Save answer and optionally get next AI follow-up question */
  saveAnswer: async (payload: {
    currentStep: string;
    currentActivityIndex?: number;
    selectedActivities?: string[];
    customEntries?: any[];
    planningConstraints?: any[];
    activityDetails?: Record<string, any>;
    questionAnswers?: Record<string, any>;
    followupCount?: number;
    askedQuestionIds?: string[];
    skippedQuestionIds?: string[];
    askedQuestionKeys?: string[];
    currentQuestionId?: string;
    sessionVersion?: number;
    answer_event_id?: string;
    generatedQuestions?: any[];
    environmental_context?: Record<string, any>;
  }) => {
    const res = await api.post('/advisor/answer', payload);
    return res.data;
  },

  /** Save generated goals to session */
  saveGoals: async (payload: {
    goals: any[];
    aqiSnapshot?: Record<string, any>;
    weatherSnapshot?: Record<string, any>;
  }) => {
    const res = await api.post('/advisor/goals/save', payload);
    return res.data;
  },

  /** Record Add or Skip for a goal */
  goalDecision: async (
    goalId: string,
    payload: {
      decision: 'added' | 'skipped';
      modified_start_time?: string;
      modified_title?: string;
      modified_reason?: string;
      modified_priority?: 'high' | 'medium' | 'low';
      modified_linked_activity?: string;
      current_goal_index: number;
      total_goals: number;
    }
  ) => {
    const res = await api.post(`/advisor/goals/${goalId}/decision`, payload);
    return res.data;
  },
};

export const goalsApi = {
  /** Get today's added goals */
  getToday: async () => {
    const res = await api.get('/goals/today');
    return res.data;
  },

  /** Get upcoming added goals (after today) */
  getUpcoming: async () => {
    const res = await api.get('/goals/upcoming');
    return res.data;
  },

  /** Create a custom goal for today or an upcoming date */
  createGoal: async (payload: {
    title: string;
    start_time: string;
    duration_minutes: number;
    place_type?: 'indoor' | 'outdoor_best_hour' | 'essential_precaution';
    linked_activity?: string;
    reason?: string;
    tips?: string[];
    priority?: 'high' | 'medium' | 'low';
    date?: string;
  }) => {
    const res = await api.post('/goals', payload);
    return res.data;
  },

  /** Mark a goal done/undo or update goal fields */
  updateGoal: async (
    goalId: string,
    payload:
      | 'added'
      | 'done'
      | {
          status?: 'added' | 'done' | 'skipped';
          title?: string;
          start_time?: string;
          duration_minutes?: number;
          place_type?: 'indoor' | 'outdoor_best_hour' | 'essential_precaution';
          linked_activity?: string;
          reason?: string;
          priority?: 'high' | 'medium' | 'low';
          date?: string;
        }
  ) => {
    const body = typeof payload === 'string' ? { status: payload } : payload;
    const res = await api.put(`/goals/${goalId}`, body);
    return res.data;
  },
};

export const profileApi = {
  /** Get saved profile (household, equipment) */
  get: async () => {
    const res = await api.get('/profile');
    return res.data;
  },

  /** Update profile */
  update: async (data: { household?: string[]; equipment?: string[]; preferredLocation?: string }) => {
    const res = await api.put('/profile', data);
    return res.data;
  },
};

export const advisorApi = {
  parseCustomEntry: async (payload: {
    text: string;
    selected_activities?: string[];
    existing_custom_entries?: any[];
    planning_constraints?: any[];
    activity_details?: Record<string, any>;
    answers?: Record<string, any>;
  }): Promise<import('../types/advisor').CustomEntryItem> => {
    const res = await api.post('/advisor/custom-entry/parse', payload);
    return res.data;
  },

  answer: async (payload: {
    answers: Record<string, any>;
    followup_count: number;
    environmental_context?: Record<string, any>;
    asked_question_ids?: string[];
    skipped_question_ids?: string[];
    asked_question_keys?: string[];
    custom_entries?: any[];
    planning_constraints?: any[];
    profile?: Record<string, any>;
    answer_event_id?: string;
    session_version?: number;
  }): Promise<{
    status: 'next_question' | 'ready_for_goals';
    question?: any;
    followup_count: number;
  }> => {
    const res = await api.post('/advisor/answer', payload);
    return res.data;
  },

  generateGoals: async (payload: {
    answers: Record<string, any>;
    current_aqi?: Record<string, any>;
    hourly_aqi?: Record<string, any>[];
    current_weather?: Record<string, any>;
    hourly_weather?: Record<string, any>[];
    is_winter?: boolean;
    past_goal_history?: Record<string, any>[];
    target_goal_count?: number;
    allow_fewer_goals?: boolean;
    prioritized_activities?: string[];
    custom_entries?: any[];
    planning_constraints?: any[];
  }): Promise<import('../types/advisor').GoalGenerateResponse> => {
    const res = await api.post('/advisor/goals/generate', payload);
    return res.data;
  },

  checkGoalTime: async (payload: {
    title: string;
    start_time: string;
    duration_minutes?: number;
    place_type?: string;
    hourly_aqi?: Record<string, any>[];
  }): Promise<{
    message: string;
    has_better_time: boolean;
    suggested_time?: string | null;
    ai_powered: boolean;
  }> => {
    const res = await api.post('/advisor/check-goal-time', payload);
    return res.data;
  },
};

// Aliases for compatibility
export const environmentalApi = {
  getAirQuality: airQualityApi.getCurrent,
  getWeather: weatherApi.getCurrent,
};
