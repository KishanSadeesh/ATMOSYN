import type { AdvisorSession } from '../types/advisor';

const STORAGE_KEY = 'urban_air_advisor_session';

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getAdvisorSession(): AdvisorSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const session: AdvisorSession = JSON.parse(raw);
    const today = getTodayDateString();

    // If session is from a previous day, mark as expired
    if (session.date !== today) {
      session.state = 'expired';
    }

    return session;
  } catch (err) {
    console.error('Failed to load advisor session from localStorage:', err);
    return null;
  }
}

export function createInitialSession(): AdvisorSession {
  const session: AdvisorSession = {
    sessionId: `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    date: getTodayDateString(),
    state: 'asking',
    currentStepIndex: 0,
    currentActivityDetailIndex: 0,
    answers: {
      activities: [],
      activityDetails: {},
      household: [],
      equipment: [],
      notes: ''
    },
    updatedAt: new Date().toISOString()
  };
  saveAdvisorSession(session);
  return session;
}

export function saveAdvisorSession(session: AdvisorSession): void {
  try {
    session.updatedAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch (err) {
    console.error('Failed to save advisor session to localStorage:', err);
  }
}

export function clearAdvisorSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error('Failed to clear advisor session from localStorage:', err);
  }
}
