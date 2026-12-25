import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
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

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [user, setUser] = useState<AuthMe | null>(null);
  const [loading, setLoading] = useState<boolean>(isAdminRoute);
  const checkedOnceRef = useRef(false);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      checkedOnceRef.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
    });
  }, []);

  // 공개 방문자 페이지에서는 불필요한 /api/v1/auth/me (401) 요청을 보내지 않고 /admin 진입 시에만 확인
  useEffect(() => {
    if (isAdminRoute && !checkedOnceRef.current) {
      void refreshAuth();
    }
  }, [isAdminRoute, refreshAuth]);

  const login = useCallback(async (username: string, password: string) => {
    const me = await authApi.login(username, password);
    checkedOnceRef.current = true;
    setUser(me);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshAuth, login, logout }}>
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
