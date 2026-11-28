/**
 * Firebase configuration and initialization.
 * Uses anonymous auth — no login screen needed.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, type User } from 'firebase/auth';

// Firebase config from environment variables
// These should be set in frontend/.env (prefixed with VITE_)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

// Only initialize if we have a project ID
const hasConfig = !!firebaseConfig.projectId;

const app = hasConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;

/**
 * Sign in anonymously. Called once on app load.
 * Returns the Firebase User or null if Firebase is not configured.
 */
export async function signInAnonymouslyIfNeeded(): Promise<User | null> {
  if (!auth) {
    console.warn('[Firebase] No config — running in dev mode without auth');
    return null;
  }

  try {
    // Check if already signed in
    if (auth.currentUser) {
      return auth.currentUser;
    }

    const result = await signInAnonymously(auth);
    console.log('[Firebase] Anonymous sign-in successful:', result.user.uid);
    return result.user;
  } catch (error) {
    console.error('[Firebase] Anonymous sign-in failed:', error);
    return null;
  }
}

/**
 * Get the current Firebase ID token for API requests.
 * Returns empty string if no auth is configured (dev mode).
 */
export async function getIdToken(forceRefresh: boolean = false): Promise<string> {
  if (!auth?.currentUser) {
    return '';
  }
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return '';
  }
}

/**
 * Subscribe to auth state changes.
 */
export function onAuthChange(callback: (user: User | null) => void): () => void {
  if (!auth) {
    // Dev mode: immediately call with null
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export { auth };
