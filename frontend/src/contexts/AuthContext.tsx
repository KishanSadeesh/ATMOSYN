/**
 * React Auth Context — provides Firebase user state to the entire app.
 * Automatically signs in anonymously on first visit.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { signInAnonymouslyIfNeeded, onAuthChange, getIdToken } from '../services/firebase';
import { setAuthToken } from '../api/client';

interface AuthContextValue {
  /** Firebase uid, or 'dev_user_local' in dev mode */
  uid: string | null;
  /** Firebase ID token for API calls, or empty string in dev mode */
  token: string;
  /** True while auth is initializing */
  loading: boolean;
  /** Refresh the ID token (e.g., after expiry) */
  refreshToken: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  uid: null,
  token: '',
  loading: true,
  refreshToken: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [uid, setUid] = useState<string | null>(null);
  const [token, setToken] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Start anonymous sign-in
    signInAnonymouslyIfNeeded().then(async (user) => {
      if (user) {
        setUid(user.uid);
        const t = await getIdToken();
        setAuthToken(t);
        setToken(t);
      } else {
        // Dev mode fallback
        setUid('dev_user_local');
        setAuthToken('');
        setToken('');
      }
      setLoading(false);
    });

    // Listen for auth changes
    const unsubscribe = onAuthChange(async (user) => {
      if (user) {
        setUid(user.uid);
        const t = await getIdToken();
        setAuthToken(t);
        setToken(t);
      } else {
        setUid('dev_user_local');
        setAuthToken('');
        setToken('');
      }
    });

    return unsubscribe;
  }, []);

  const refreshToken = async () => {
    const t = await getIdToken(true);
    setAuthToken(t);
    setToken(t);
  };

  // Refresh token every 50 minutes (Firebase tokens expire after 60 min)
  useEffect(() => {
    const interval = setInterval(refreshToken, 50 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <AuthContext.Provider value={{ uid, token, loading, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
