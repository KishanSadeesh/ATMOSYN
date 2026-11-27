export interface CurrentAQIResponse {
  aqi: number;
  category: string;
  band: 'Low' | 'Moderate' | 'High';
  standard: string;
  station: string;
  city?: string | null;
  latitude: number;
  longitude: number;
  timestamp: string;
  kind: 'measured' | 'forecast';
  source: string;
  units: string;
  dominant_pollutant?: string | null;
  pollutants: Record<string, number | null>;
}

export interface HourlyAQIItem {
  time: string;
  aqi: number;
  standard: string;
  category: string;
  band: 'Low' | 'Moderate' | 'High';
  pm25?: number | null;
  pm10?: number | null;
  units: string;
  kind: 'forecast';
  source: string;
}

export interface HourlyAQIResponse {
  location_name: string;
  latitude: number;
  longitude: number;
  standard: string;
  kind: 'forecast';
  source: string;
  hours: HourlyAQIItem[];
}

// Backward compatibility alias
export type AQIResponse = CurrentAQIResponse;
