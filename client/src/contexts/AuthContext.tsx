import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { trpc } from "@/lib/trpc";

interface LocalUser {
  id: number;
  name: string | null;
  email: string | null;
  role: string;
  tenantId: number | null;
}

interface AuthContextValue {
  localUser: LocalUser | null;
  accessToken: string | null;
  isLocalAuth: boolean;
  setLocalAuth: (user: LocalUser, accessToken: string, refreshToken: string) => void;
  clearLocalAuth: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  localUser: null,
  accessToken: null,
  isLocalAuth: false,
  setLocalAuth: () => {},
  clearLocalAuth: () => {},
});

const ACCESS_TOKEN_KEY = "ma_access_token";
const REFRESH_TOKEN_KEY = "ma_refresh_token";
const LOCAL_USER_KEY = "ma_local_user";

export function LocalAuthProvider({ children }: { children: ReactNode }) {
  const [localUser, setLocalUser] = useState<LocalUser | null>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });
  const [accessToken, setAccessToken] = useState<string | null>(() => localStorage.getItem(ACCESS_TOKEN_KEY));

  const setLocalAuth = useCallback((user: LocalUser, at: string, rt: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, at);
    localStorage.setItem(REFRESH_TOKEN_KEY, rt);
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
    setLocalUser(user);
    setAccessToken(at);
  }, []);

  const clearLocalAuth = useCallback(() => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(LOCAL_USER_KEY);
    setLocalUser(null);
    setAccessToken(null);
  }, []);

  return (
    <AuthContext.Provider value={{ localUser, accessToken, isLocalAuth: !!localUser, setLocalAuth, clearLocalAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useLocalAuth() {
  return useContext(AuthContext);
}

/**
 * Returns the current JWT access token from AuthContext.
 * Components that need to react to token changes (e.g. WebSocket reconnect)
 * can subscribe to this value — it updates whenever setLocalAuth is called
 * (i.e. after a silent token refresh).
 */
export function useAccessToken(): string | null {
  return useContext(AuthContext).accessToken;
}

export function getStoredAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}
