import axios from 'axios';
import type { AQIResponse } from '../types/aqi';
import type { WeatherResponse } from '../types/weather';
import type { QuestionnaireSubmission } from '../types/questionnaire';
import type { RoutineResponse } from '../types/routine';

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json'
  }
});

export const environmentalApi = {
  getAirQuality: async (lat: number = 28.6139, lon: number = 77.2090, station_id?: string): Promise<AQIResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (station_id) params.station_id = station_id;
    const res = await api.get<AQIResponse>('/air-quality/current', { params });
    return res.data;
  },

  getStations: async (): Promise<any[]> => {
    const res = await api.get<any[]>('/air-quality/stations');
    return res.data;
  },

  getWeather: async (lat: number = 28.6139, lon: number = 77.2090, location_name?: string): Promise<WeatherResponse> => {
    const params: Record<string, any> = { lat, lon };
    if (location_name) params.location_name = location_name;
    const res = await api.get<WeatherResponse>('/weather/current', { params });
    return res.data;
  }
};

export const agentApi = {
  generateRoutine: async (submission: QuestionnaireSubmission): Promise<RoutineResponse> => {
    const res = await api.post<RoutineResponse>('/agent/generate-routine', submission);
    return res.data;
  },

  chat: async (query: string, context?: any): Promise<{ answer: string }> => {
    const res = await api.post<{ answer: string }>('/agent/chat', { query, context });
    return res.data;
  }
};

export const routineApi = {
  listRoutines: async (): Promise<RoutineResponse[]> => {
    const res = await api.get<RoutineResponse[]>('/routines');
    return res.data;
  },

  getRoutine: async (routineId: string): Promise<RoutineResponse> => {
    const res = await api.get<RoutineResponse>(`/routines/${routineId}`);
    return res.data;
  },

  updateTaskStatus: async (routineId: string, taskId: string, isCompleted: boolean): Promise<RoutineResponse> => {
    const res = await api.put<RoutineResponse>(`/routines/${routineId}/tasks/${taskId}`, { is_completed: isCompleted });
    return res.data;
  }
};
