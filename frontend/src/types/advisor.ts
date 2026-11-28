export type AdvisorStatus = 'not_started' | 'asking' | 'reviewing_goals' | 'completed' | 'expired';

export type GoalDecision = 'added' | 'skipped';

export interface AdvisorQuestionOption {
  id: string;
  label: string; // strictly <= 3 words
  icon?: string;
}

export interface AdvisorQuestion {
  question_id: string;
  semantic_key?: string;
  text: string; // strictly <= 8 words
  type: 'single' | 'multi';
  options: AdvisorQuestionOption[];
  allow_skip: boolean;
  source: 'core' | 'ai';
  target_field?: string;
  activity_id?: string;
}

export interface ParsedCustomEntry {
  entry_type: 'activity' | 'constraint';
  description: string;
  environment: 'indoor' | 'outdoor' | 'both' | 'unknown';
  involves_travel: boolean;
  schedule_type: 'fixed' | 'flexible' | 'unknown';
  explicit_date?: string | null;
  explicit_start_time?: string | null;
  explicit_end_time?: string | null;
  explicit_time_window?: string | null;
  explicit_duration_minutes?: number | null;
  missing_fields: string[];
  ambiguities: string[];
  needs_clarification: boolean;
}

export interface CustomEntryItem {
  entry_id: string;
  original_text: string;
  parsed: ParsedCustomEntry;
  source?: 'nvidia_ai' | 'fallback';
}

export interface ActivityDetail {
  when: string;       // Early morning | Morning | Afternoon | Evening | Night | Flexible | Custom
  duration: string;   // Under 15 min | 15–30 min | 30–60 min | 1–2 hours | 2+ hours | Custom
  can_move: string;   // Fixed | Flexible
  schedule_type?: 'fixed' | 'flexible';
  start_time?: string;
  end_time?: string;
  commute_duration_minutes?: number;
  is_all_day?: boolean;
  repeat_weekdays?: boolean;
  not_sure_timing?: boolean;
  preferred_window?: { start: string; end: string };
  duration_minutes?: number;
  indoor_alternative_accepted?: boolean;
}

export type AdvisorScreenType =
  | 'activities'
  | 'activity_details'
  | 'adaptive_question'
  | 'goal_loading'
  | 'goal_review'
  | 'completed';

export interface GoalItem {
  goal_id: string;
  title: string;
  start_time: string; // "HH:MM"
  end_time?: string;
  duration_minutes: number;
  schedule_type?: 'fixed' | 'flexible';
  schedule_basis?: string;
  place_type: 'indoor' | 'outdoor_essential' | 'outdoor_best_hour';
  linked_activity: string;
  linked_activity_ids?: string[];
  reason: string;
  tips: string[];
  priority: 'high' | 'medium' | 'low';
}

export interface DailyGoal extends GoalItem {
  completed: boolean;
  date?: string;
  created_at?: string;
  completed_at?: string;
  decision?: GoalDecision;
}

export interface GoalGenerateResponse {
  status?: 'ok' | 'insufficient_activities' | 'needs_prioritization';
  goals: GoalItem[];
  total_goals: number;
  target_goal_count?: number;
  available_activity_count?: number;
  message?: string;
  total_duration_minutes: number;
  indoor_count: number;
  outdoor_count: number;
  is_hourly_available: boolean;
}

export interface AdvisorSession {
  sessionId: string;
  date: string; // YYYY-MM-DD
  status: AdvisorStatus;
  currentScreen: AdvisorScreenType;
  currentQuestionId?: string;
  currentActivityIndex: number;
  currentGoalIndex?: number;
  targetGoalCount?: number;
  prioritizedActivities?: string[];
  goalDecisions?: Record<string, GoalDecision>;
  aqiSnapshot?: { aqi: number; band: string };
  selectedActivities: string[];
  customEntries?: CustomEntryItem[];
  planningConstraints?: CustomEntryItem[];
  activityDetails: Record<string, ActivityDetail>;
  questionAnswers: Record<string, string | string[]>; // dynamic answers keyed by question_id
  followupCount: number; // 0, 1, or 2
  askedQuestionIds?: string[];
  skippedQuestionIds?: string[];
  askedQuestionKeys?: string[];
  sessionVersion?: number;
  generatedQuestions?: AdvisorQuestion[];
  generatedGoals?: GoalItem[];
  updatedAt: string;
}
