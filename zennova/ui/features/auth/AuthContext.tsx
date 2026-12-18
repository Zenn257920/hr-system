'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { restore, signIn, signOut, watchSession } from '../../lib/apiClient';
import type { CurrentUser } from '../../types';

interface AuthState {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  const cache = useQueryClient();
  useEffect(() => {
    const stop = watchSession();
    let active = true;
    restore()
      .then((u) => {
        if (active) {
          setUser(u);
          setLoading(false);
        }
      })
      .catch(() => {
        /* expired redirect */
      });
    return () => {
      active = false;
      stop();
    };
  }, []);
  const login = useCallback(
    async (email: string, password: string) => {
      const u = await signIn(email, password);
      cache.clear();
      setUser(u);
      return u;
    },
    [cache],
  );
  const logout = useCallback(async () => {
    setLoading(true);
    cache.clear();
    setUser(null);
    try {
      await signOut();
    } catch {
      window.location.replace('/login?expired=1');
      return;
    }
    setLoading(false);
  }, [cache]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
