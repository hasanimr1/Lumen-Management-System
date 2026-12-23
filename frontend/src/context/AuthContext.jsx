import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getAuthToken, setAuthToken, setUnauthorizedHandler } from '../api/client';
import { useLiveSync } from '../hooks/useLiveSync';

const DEFAULT_ACADEMY = {
  name: 'Lumen Scholars Academy',
  tagline: 'Learn with Confidence',
  address: 'Street 4, Lalkurti, Rawalpindi',
  timings: '4:00 PM – 8:00 PM (Mon–Sat)',
  principal: 'Huma Sultan',
};

const DEFAULT_PREFERENCES = {
  themePreset: 'lumen',
  darkMode: false,
  compactMode: false,
  showBatchPanel: true,
  showFeesPanel: true,
  showTestsPanel: true,
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hasUsers, setHasUsers] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [academy, setAcademy] = useState(DEFAULT_ACADEMY);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);

  const clearSession = useCallback(() => {
    setAuthToken('');
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapAuth() {
      const existingToken = getAuthToken();
      if (existingToken) {
        try {
          const meRes = await api.get('/auth/me');
          if (!active) return;
          if (meRes?.user) {
            setUser(meRes.user);
            setHasUsers(true);
            if (meRes.academy) setAcademy((prev) => ({ ...prev, ...meRes.academy }));
            if (meRes.preferences) setPreferences((prev) => ({ ...prev, ...meRes.preferences }));
            setAuthLoading(false);
            return;
          }
        } catch {
          if (!active) return;
          setAuthToken('');
        }
      }

      try {
        const res = await api.get('/auth/status');
        if (!active) return;
        setHasUsers(Boolean(res?.hasUsers));
        if (res?.academy) setAcademy((prev) => ({ ...prev, ...res.academy }));
      } catch {
        // ignore network errors during initial status check
      } finally {
        if (active) setAuthLoading(false);
      }
    }

    bootstrapAuth();
    return () => {
      active = false;
    };
  }, []);

  const syncSettings = useCallback(() => {
    if (!user) return;
    api
      .get('/auth/me')
      .then((res) => {
        if (res?.user) setUser(res.user);
        if (res?.academy) setAcademy(res.academy);
        if (res?.preferences) setPreferences((prev) => ({ ...prev, ...res.preferences }));
      })
      .catch(() => {});
  }, [user]);

  useLiveSync(syncSettings, { enabled: Boolean(user) });

  // Apply .dark class on root html element whenever darkMode changes
  useEffect(() => {
    document.documentElement.classList.toggle('dark', Boolean(preferences?.darkMode));
  }, [preferences?.darkMode]);

  const checkUsername = useCallback(async (username) => {
    return api.get(`/auth/check-username?username=${encodeURIComponent(String(username || ''))}`);
  }, []);

  const login = async ({ username, password }) => {
    const res = await api.post('/auth/login', { username, password });
    setAuthToken(res.token);
    setUser(res.user);
    setHasUsers(true);
    if (res.academy) setAcademy(res.academy);
    if (res.preferences) setPreferences((prev) => ({ ...prev, ...res.preferences }));
    return res;
  };

  const signup = async ({ name, username, password, confirmPassword, role, phone, subjects }) => {
    const res = await api.post('/auth/signup', {
      name,
      username,
      password,
      confirmPassword,
      role,
      phone,
      subjects,
    });
    setAuthToken(res.token);
    setUser(res.user);
    setHasUsers(true);
    if (res.academy) setAcademy(res.academy);
    if (res.preferences) setPreferences((prev) => ({ ...prev, ...res.preferences }));
    return res;
  };

  const logout = () => {
    clearSession();
  };

  const updateSettings = async (payload) => {
    const res = await api.put('/dashboard/settings', payload);
    if (res.academy) setAcademy(res.academy);
    if (res.preferences) setPreferences(res.preferences);
    return res;
  };

  const toggleDarkMode = async () => {
    const nextDark = !preferences?.darkMode;
    setPreferences((prev) => ({ ...prev, darkMode: nextDark }));
    if (!user) return;
    try {
      await api.patch('/auth/preferences', { darkMode: nextDark });
    } catch {
      // keep optimistic UI state even if transient error
    }
  };

  const role = user?.role || null;
  const canManageAcademy = role === 'admin' || role === 'principal';
  const isTeacher = role === 'teacher';

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        hasUsers,
        authLoading,
        academy,
        preferences,
        canManageAcademy,
        isTeacher,
        isAdmin: canManageAcademy,
        login,
        signup,
        checkUsername,
        logout,
        updateSettings,
        toggleDarkMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
