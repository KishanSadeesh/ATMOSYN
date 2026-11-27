export interface AQIStation {
  station_id: string;
  station_name: string;
  city: string;
  state: string;
  latitude: float;
  longitude: float;
  aqi: number;
  category: string;
  standard: string;
  dominant_pollutant: string;
  timestamp: string;
  source: string;
}

export type float = number;

export interface HourlyAQIItem {
  hour: string;
  aqi: number;
  category: string;
  pm25?: number;
  pm10?: number;
}

export interface AQIResponse {
  station: AQIStation;
  pollutants: Record<string, number | null>;
  hourly_forecast: HourlyAQIItem[];
  standard: string;
  is_forecast: boolean;
  data_freshness_seconds: number;
}
