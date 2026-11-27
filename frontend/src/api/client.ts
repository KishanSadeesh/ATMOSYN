import axios from 'axios';
import type { CurrentAQIResponse, HourlyAQIResponse } from '../types/aqi';
import type { CurrentWeatherResponse, HourlyWeatherResponse } from '../types/weather';
import type { LocationResolveResponse } from '../types/location';

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json'
  }
});

export const healthApi = {
  check: async (): Promise<{ status: string; project: string; environment: string; timestamp: string }> => {
    const res = await axios.get('/health');
    return res.data;
  }
};

export const locationApi = {
  resolve: async (params: { query?: string; lat?: number; lon?: number }): Promise<LocationResolveResponse> => {
    const res = await api.get<LocationResolveResponse>('/location/resolve', { params });
    return res.data;
  }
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
  }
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
  }
};

// Aliases for compatibility
export const environmentalApi = {
  getAirQuality: airQualityApi.getCurrent,
  getWeather: weatherApi.getCurrent
};
