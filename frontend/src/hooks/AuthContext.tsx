import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { registerUnauthorizedHandler } from '../api/client';
import type { AuthMe } from '../types/api';

interface AuthContextValue {
  user: AuthMe | null;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const LOUIS_CHAT_STORAGE_KEY = 'bwlab:louis-chat:v1';

export function clearPrivateAdminStorage() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(LOUIS_CHAT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [user, setUser] = useState<AuthMe | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [checkedOnce, setCheckedOnce] = useState<boolean>(false);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setCheckedOnce(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearPrivateAdminStorage();
      setUser(null);
    });
    return () => registerUnauthorizedHandler(null);
  }, []);

  // 공개 방문자 페이지에서는 불필요한 /api/v1/auth/me (401) 요청을 보내지 않고 /admin 진입 시에만 확인
  useEffect(() => {
    if (isAdminRoute && !checkedOnce) {
      void refreshAuth();
    }
  }, [isAdminRoute, checkedOnce, refreshAuth]);

  const login = useCallback(async (username: string, password: string) => {
    const me = await authApi.login(username, password);
    setCheckedOnce(true);
    setUser(me);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearPrivateAdminStorage();
      setUser(null);
    }
  }, []);

  // 공개 경로(/) -> /admin SPA 이동 직후 첫 렌더에서도 refreshAuth 완료 전까지 안전하게 대기
  const effectiveLoading = loading || (isAdminRoute && !checkedOnce);

  return (
    <AuthContext.Provider value={{ user, loading: effectiveLoading, refreshAuth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
