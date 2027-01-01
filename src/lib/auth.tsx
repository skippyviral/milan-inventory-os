import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '../../shared/types';
import { setUnauthorizedHandler } from './api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const STORAGE_KEY = 'milan_demo_user';

const DEMO_USERS: Array<{ password: string; user: User }> = [
  {
    password: 'Milan@2027',
    user: {
      id: 1,
      name: 'Administrator',
      email: 'admin@milan.in',
      role: 'admin',
      active: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    },
  },
  {
    password: 'Staff@2027',
    user: {
      id: 2,
      name: 'Operator',
      email: 'staff@milan.in',
      role: 'staff',
      active: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    },
  },
];

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      setUser(saved ? (JSON.parse(saved) as User) : null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      localStorage.removeItem(STORAGE_KEY);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const match = DEMO_USERS.find(
      (entry) => entry.user.email.toLowerCase() === normalizedEmail && entry.password === password
    );

    if (!match) {
      throw new Error('Invalid email or password.');
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(match.user));
    setUser(match.user);
    return match.user;
  }, []);

  const logout = useCallback(async () => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout, refresh }), [user, loading, login, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
