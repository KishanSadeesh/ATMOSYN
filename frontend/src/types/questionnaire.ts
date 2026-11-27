export type ActivityCategory = 'Outdoor' | 'Indoor' | 'Travel';

export type TimeSlot =
  | 'Early Morning (5-8 AM)'
  | 'Morning (8-11 AM)'
  | 'Afternoon (11 AM-3 PM)'
  | 'Evening (3-6 PM)'
  | 'Night (6 PM onwards)'
  | 'Flexible';

export interface ActivityItem {
  id: string;
  name: string;
  category: ActivityCategory;
  preferred_time_slot: TimeSlot;
  duration_minutes: number;
  is_flexible: boolean;
  custom_notes?: string;
}

export interface HouseholdProfile {
  members: string[];
  has_children_under_5: boolean;
  has_children_5_to_12: boolean;
  has_teenagers: boolean;
  has_adults: boolean;
  has_elderly: boolean;
  has_asthma: boolean;
  has_respiratory_condition: boolean;
  has_pollution_sensitivity: boolean;
  is_pregnant: boolean;
}

export interface IndoorFacilities {
  has_hepa_purifier: boolean;
  has_ac: boolean;
  has_exhaust_fan: boolean;
  has_kitchen_chimney: boolean;
  has_ventilation: boolean;
  can_open_windows: boolean;
  has_plants: boolean;
  none_of_above: boolean;
  not_sure: boolean;
}

export interface LocationSelection {
  location_name: string;
  latitude: number;
  longitude: number;
  station_id?: string;
  station_name?: string;
}

export interface QuestionnaireSubmission {
  activities: ActivityItem[];
  household: HouseholdProfile;
  indoor_facilities: IndoorFacilities;
  location: LocationSelection;
  additional_preferences?: string;
}
