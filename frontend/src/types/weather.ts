export interface WeatherCurrent {
  temperature_c: number;
  feels_like_c?: number | null;
  humidity_percent: number;
  wind_speed_kmh: number;
  wind_direction_deg: number;
  precipitation_mm: number;
  weather_code: number;
  condition: string;
  timestamp: string;
  kind: 'measured' | 'forecast';
  source: string;
}

export interface HourlyWeatherItem {
  time: string;
  temperature_c: number;
  humidity_percent: number;
  wind_speed_kmh: number;
  wind_direction_deg: number;
  precipitation_probability: number;
  weather_code: number;
  condition: string;
  kind: 'forecast';
  source: string;
}

export interface CurrentWeatherResponse {
  location_name: string;
  latitude: number;
  longitude: number;
  current: WeatherCurrent;
  is_winter?: boolean;
}

export interface HourlyWeatherResponse {
  location_name: string;
  latitude: number;
  longitude: number;
  source: string;
  hours: HourlyWeatherItem[];
}

// Backward compatibility alias
export type WeatherResponse = CurrentWeatherResponse;
