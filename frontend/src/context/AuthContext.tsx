import { sessionToken, clearSession, storeSession } from '../services/session';
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { api, ApiClientError } from '../services/api';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  location?: string;
  primaryCrop?: string;
  farmType?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  signup: (payload: { name: string; email: string; password: string; location?: string; primaryCrop?: string }) => Promise<void>;
  logout: () => void;
  updateProfile: (profile: Partial<UserProfile>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);


export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const expire = () => setUser(null);
    const syncTabs = (event: StorageEvent) => {
      if (event.key === 'agrinexus_token' && !sessionStorage.getItem('agrinexus_token')) {
        window.location.reload();
      }
    };
    window.addEventListener('agrinexus:expired', expire);
    window.addEventListener('storage', syncTabs);
    return () => {
      window.removeEventListener('agrinexus:expired', expire);
      window.removeEventListener('storage', syncTabs);
    };
  }, []);

  const acceptSession = useCallback((data: Awaited<ReturnType<typeof api.loginUser>>, primaryCrop?: string) => {
    if (!data?.user?.id) throw new Error('Invalid session response.');
    setUser({
      id: data.user.id,
      name: data.farmer_profile?.full_name || data.user.full_name,
      email: data.user.email,
      location: data.farmer_profile?.location,
      primaryCrop: data.farmer_profile?.primary_crop ?? primaryCrop,
    });
  }, []);

  useEffect(() => {
    let active = true;
    const token = sessionToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    api.getCurrentUser().then(data => {
      if (active && token === sessionToken()) acceptSession(data);
    }).catch(err => {
      if (active && err instanceof ApiClientError && err.statusCode === 401 && token === sessionToken()) {
        clearSession();
      }
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [acceptSession]);

  const login: AuthContextType['login'] = useCallback(async (email, password, remember = true) => {
    const data = await api.loginUser({ email: email.trim(), password });
    if (!data?.access_token) throw new Error('No session returned.');
    if (!data.user?.id) throw new Error('Invalid account response.');
    storeSession(data.access_token, remember);
    acceptSession(data);
  }, [acceptSession]);

  const signup: AuthContextType['signup'] = useCallback(async (payload) => {
    const data = await api.registerUser({
      full_name: payload.name.trim(),
      email: payload.email.trim(),
      password: payload.password,
      primary_crop: payload.primaryCrop,
      location: payload.location,
    });
    if (!data?.access_token) throw new Error('No session returned.');
    if (!data.user?.id) throw new Error('Invalid account response.');
    storeSession(data.access_token, true);
    const guestKeys = ['agrinexus.farm_location.v1.guest', 'agrinexus.location.v1.guest'];
    for (const guestKey of guestKeys) {
      const selected = localStorage.getItem(guestKey);
      if (selected && payload.location) {
        const targetPrefix = guestKey.startsWith('agrinexus.farm_location')
          ? 'agrinexus.farm_location.v1.'
          : 'agrinexus.location.v1.';
        localStorage.setItem(targetPrefix + data.user.id, selected);
        localStorage.removeItem(guestKey);
      }
    }
    localStorage.removeItem('agrinexus.recent_locations.v1.guest');
    acceptSession(data, payload.primaryCrop);
  }, [acceptSession]);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  const updateProfile = useCallback((updated: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const hasChanges = (Object.keys(updated) as (keyof UserProfile)[]).some(
        (key) => updated[key] !== undefined && prev[key] !== updated[key]
      );
      if (!hasChanges) {
        return prev;
      }
      return { ...prev, ...updated };
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      signup,
      logout,
      updateProfile,
    }),
    [user, isLoading, login, signup, logout, updateProfile]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
