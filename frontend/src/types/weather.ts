export interface WeatherCurrent {
  temperature_c: number;
  humidity_percent: number;
  wind_speed_kmh: number;
  wind_direction_deg: number;
  precipitation_mm: number;
  weather_code: number;
  description: string;
  timestamp: string;
}

export interface HourlyWeatherItem {
  time: string;
  temperature_c: number;
  humidity_percent: number;
  wind_speed_kmh: number;
  precipitation_probability: number;
  weather_code: number;
  description: string;
}

export interface WeatherResponse {
  current: WeatherCurrent;
  hourly: HourlyWeatherItem[];
  location_name: string;
  latitude: number;
  longitude: number;
}
