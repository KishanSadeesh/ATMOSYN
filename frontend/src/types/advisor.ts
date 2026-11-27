export type AdvisorState = 'not_started' | 'asking' | 'reviewing_goals' | 'completed' | 'expired';

export interface ActivityDetails {
  when: string;       // e.g. 'Morning', 'Flexible'
  duration: string;   // e.g. '15–30 min', '30–60 min'
  flexibility: string;// e.g. 'Fixed', 'Can move'
}

export interface AdvisorAnswers {
  activities: string[];
  activityDetails: Record<string, ActivityDetails>;
  household: string[];
  equipment: string[];
  notes: string;
}

export interface AdvisorSession {
  sessionId: string;
  date: string; // YYYY-MM-DD
  state: AdvisorState;
  currentStepIndex: number; // 0: Q1, 1: Q2, 2: Q3, 3: Q4, 4: Q5
  currentActivityDetailIndex: number; // for Q2 activity indexing
  answers: AdvisorAnswers;
  updatedAt: string;
}
