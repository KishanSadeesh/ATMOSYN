export interface LocationResolveResponse {
  name: string;
  state?: string | null;
  country: string;
  latitude: number;
  longitude: number;
  resolved_from: 'query' | 'coordinates';
  display_name?: string | null;
}
