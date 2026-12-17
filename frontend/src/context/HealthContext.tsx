import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { api } from '../services/api';
import { ModelsHealthResponse } from '../types/api';

interface HealthContextType {
  isApiConnected: boolean;
  isModelSystemReady: boolean;
  modelStatus: ModelsHealthResponse | null;
  lastChecked: Date | null;
  refreshHealth: () => Promise<void>;
  isLoading: boolean;
}

const HealthContext = createContext<HealthContextType | undefined>(undefined);

const HEALTH_POLL_INTERVAL_MS = 60000;

export const HealthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isApiConnected, setIsApiConnected] = useState<boolean>(false);
  const [isModelSystemReady, setIsModelSystemReady] = useState<boolean>(false);
  const [modelStatus, setModelStatus] = useState<ModelsHealthResponse | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const inFlightRef = useRef<Promise<void> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const runHealthCheck = useCallback(async (showSpinner: boolean) => {
    if (inFlightRef.current) {
      return inFlightRef.current;
    }

    if (showSpinner) {
      setIsLoading(true);
    }

    const promise = (async () => {
      try {
        // 1. Check API & Database Readiness
        const appHealth = await api.getReadiness();
        const connected = Boolean(appHealth && appHealth.database === 'online');

        // 2. Check Models Readiness
        const mHealth = await api.getModelsHealth();
        const ready = Boolean(connected && mHealth && mHealth.status === 'healthy');

        if (!isMountedRef.current) return;
        setIsApiConnected((prev) => (prev === connected ? prev : connected));
        setIsModelSystemReady((prev) => (prev === ready ? prev : ready));
        setModelStatus(mHealth);
        setLastChecked(new Date());
      } catch {
        if (!isMountedRef.current) return;
        setIsApiConnected((prev) => (prev === false ? prev : false));
        setIsModelSystemReady((prev) => (prev === false ? prev : false));
        setModelStatus(null);
      } finally {
        inFlightRef.current = null;
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    })();

    inFlightRef.current = promise;
    return promise;
  }, []);

  const refreshHealth = useCallback(async () => {
    await runHealthCheck(true);
  }, [runHealthCheck]);

  useEffect(() => {
    isMountedRef.current = true;
    runHealthCheck(true);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      runHealthCheck(false);
    }, HEALTH_POLL_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        runHealthCheck(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMountedRef.current = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [runHealthCheck]);

  const contextValue = useMemo(
    () => ({
      isApiConnected,
      isModelSystemReady,
      modelStatus,
      lastChecked,
      refreshHealth,
      isLoading,
    }),
    [isApiConnected, isModelSystemReady, modelStatus, lastChecked, refreshHealth, isLoading]
  );

  return (
    <HealthContext.Provider value={contextValue}>
      {children}
    </HealthContext.Provider>
  );
};

export const useHealth = () => {
  const context = useContext(HealthContext);
  if (!context) {
    throw new Error('useHealth must be used within a HealthProvider');
  }
  return context;
};
