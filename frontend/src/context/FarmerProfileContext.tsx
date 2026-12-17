import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { useLocationContext } from './LocationContext';
import { api } from '../services/api';
import type {
  FarmerProfile,
  FarmRecord,
  FieldRecord,
  CropPlanting,
  FarmDashboardResponse,
} from '../types/farmer';

interface LocationOverrideParam {
  latitude: number;
  longitude: number;
  displayName?: string;
}

interface FarmerProfileContextType {
  farmer: FarmerProfile | null;
  farms: FarmRecord[];
  fields: FieldRecord[];
  activeCrops: CropPlanting[];
  dashboardData: FarmDashboardResponse | null;
  selectedFarm: FarmRecord | null;
  selectedField: FieldRecord | null;
  selectedCrop: CropPlanting | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;

  fetchProfile: () => Promise<void>;
  fetchDashboard: (locationOverride?: LocationOverrideParam, farmIdOverride?: number) => Promise<void>;
  saveProfile: (data: Partial<FarmerProfile>) => Promise<void>;
  saveFarm: (data: Partial<FarmRecord>) => Promise<FarmRecord | null>;
  saveField: (data: Partial<FieldRecord> & { farm_id: number }) => Promise<FieldRecord | null>;
  saveCrop: (data: Partial<CropPlanting> & { field_id: number }) => Promise<CropPlanting | null>;
  deleteFarm: (farmId: number) => Promise<boolean>;
  deleteField: (fieldId: number) => Promise<boolean>;
  deleteCrop: (cropId: number) => Promise<boolean>;
  completeAction: (actionId: string | number, status?: string) => Promise<boolean>;
  saveObservation: (data: any) => Promise<any>;
  saveNotificationPreferences: (prefs: any) => Promise<any>;
  selectFarm: (farm: FarmRecord | null) => void;
  selectField: (field: FieldRecord | null) => void;
  selectCrop: (crop: CropPlanting | null) => void;
  refreshIntelligence: () => Promise<void>;
}

const FarmerProfileContext = createContext<FarmerProfileContextType | undefined>(undefined);

export const FarmerProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateProfile } = useAuth();
  // IMPORTANT: Only use selectedFarmLocation (explicit farm/field selection),
  // NEVER currentDeviceLocation, so physical device movement does not overwrite farm intelligence.
  const { selectedFarmLocation } = useLocationContext();

  const userId = user?.id || user?.email || 'default_farmer';

  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [dashboardData, setDashboardData] = useState<FarmDashboardResponse | null>(null);
  const [selectedFarm, setSelectedFarm] = useState<FarmRecord | null>(null);
  const [selectedField, setSelectedField] = useState<FieldRecord | null>(null);
  const [selectedCrop, setSelectedCrop] = useState<CropPlanting | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef<number>(0);
  const prevUserIdRef = useRef<string | null>(null);
  const inFlightRefreshRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const userNameRef = useRef<string | undefined>(user?.name);
  userNameRef.current = user?.name;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const currentFarmLocOverride = useMemo<LocationOverrideParam | undefined>(() => {
    if (!selectedFarmLocation) return undefined;
    return {
      latitude: selectedFarmLocation.latitude,
      longitude: selectedFarmLocation.longitude,
      displayName: selectedFarmLocation.displayName,
    };
  }, [
    selectedFarmLocation?.latitude,
    selectedFarmLocation?.longitude,
    selectedFarmLocation?.displayName,
  ]);

  const fetchProfile = useCallback(async () => {
    try {
      const data = await api.getFarmerProfile(userId);
      if (!isMountedRef.current) return;
      setFarmer(data);
      if (data?.full_name && data.full_name !== userNameRef.current) {
        updateProfile({ name: data.full_name });
      }
      if (data.farms && data.farms.length > 0) {
        setSelectedFarm((prev) => {
          if (!prev) return data.farms[0];
          return data.farms.find((f: FarmRecord) => f.id === prev.id) || data.farms[0];
        });
      }
    } catch (err: any) {
      console.warn('Failed to fetch farmer profile:', err);
    }
  }, [userId, updateProfile]);

  const selectedFarmId = selectedFarm?.id;

  const fetchDashboard = useCallback(
    async (locationOverride?: LocationOverrideParam, farmIdOverride?: number) => {
      const effectiveFarmId = farmIdOverride ?? selectedFarmId;
      const requestKey = `${userId}|${effectiveFarmId ?? ''}|${locationOverride?.latitude ?? ''}|${locationOverride?.longitude ?? ''}|${locationOverride?.displayName ?? ''}`;

      if (inFlightRefreshRef.current && inFlightRefreshRef.current.key === requestKey) {
        return inFlightRefreshRef.current.promise;
      }

      const currentRequestId = ++requestIdRef.current;
      setIsRefreshing(true);
      setError(null);

      const promise = (async () => {
        try {
          const lat = locationOverride?.latitude;
          const lon = locationOverride?.longitude;
          const name = locationOverride?.displayName;

          const data = await api.getFarmerDashboard(userId, lat, lon, name, effectiveFarmId);
          if (!isMountedRef.current || currentRequestId !== requestIdRef.current) {
            return;
          }

          setDashboardData(data);
          if (data.farmer) {
            setFarmer(data.farmer);
            if (data.farmer.full_name && data.farmer.full_name !== userNameRef.current) {
              updateProfile({ name: data.farmer.full_name });
            }
            const loadedFarms: FarmRecord[] = data.farmer.farms || [];
            setSelectedFarm((prev) => {
              if (!loadedFarms.length) return null;
              if (!prev) return loadedFarms[0];
              return loadedFarms.find((f) => f.id === prev.id) || loadedFarms[0];
            });
          }
        } catch (err: any) {
          if (!isMountedRef.current || currentRequestId !== requestIdRef.current) return;
          console.error('Failed to fetch farm dashboard:', err);
          setError(err.message || 'Failed to load farm command center intelligence.');
        } finally {
          if (inFlightRefreshRef.current?.key === requestKey) {
            inFlightRefreshRef.current = null;
          }
          if (isMountedRef.current && currentRequestId === requestIdRef.current) {
            setIsLoading(false);
            setIsRefreshing(false);
          }
        }
      })();

      inFlightRefreshRef.current = { key: requestKey, promise };
      return promise;
    },
    [userId, selectedFarmId, updateProfile]
  );

  // Reset state ONLY when user identity changes; otherwise refresh seamlessly in background
  useEffect(() => {
    const userChanged = prevUserIdRef.current !== null && prevUserIdRef.current !== userId;
    const isInitialMount = prevUserIdRef.current === null;
    prevUserIdRef.current = userId;

    if (userChanged) {
      setFarmer(null);
      setDashboardData(null);
      setSelectedFarm(null);
      setSelectedField(null);
      setSelectedCrop(null);
      setIsLoading(true);
    } else if (isInitialMount) {
      setIsLoading(true);
    }

    fetchDashboard(currentFarmLocOverride);
  }, [userId, currentFarmLocOverride, fetchDashboard]);

  const saveProfile = useCallback(
    async (data: Partial<FarmerProfile>) => {
      setIsRefreshing(true);
      try {
        const updated = await api.updateFarmerProfile(data, userId);
        setFarmer(updated);
        if (updated?.full_name && updated.full_name !== userNameRef.current) {
          updateProfile({ name: updated.full_name });
        }
        await fetchDashboard(currentFarmLocOverride);
      } catch (err: any) {
        setError(err.message || 'Failed to save farmer profile.');
        throw err;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, updateProfile, fetchDashboard, currentFarmLocOverride]
  );

  const saveFarm = useCallback(
    async (data: Partial<FarmRecord>): Promise<FarmRecord | null> => {
      setIsRefreshing(true);
      try {
        let result: FarmRecord;
        if (data.id) {
          result = await api.updateFarm(data.id, data, userId);
        } else {
          result = await api.createFarm(data, userId);
        }
        setSelectedFarm(result);
        await fetchDashboard(currentFarmLocOverride, result.id);
        return result;
      } catch (err: any) {
        setError(err.message || 'Failed to save farm.');
        throw err;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const saveField = useCallback(
    async (data: Partial<FieldRecord> & { farm_id: number }): Promise<FieldRecord | null> => {
      setIsRefreshing(true);
      try {
        let result: FieldRecord;
        if (data.id) {
          result = await api.updateField(data.id, data, userId);
        } else {
          result = await api.createField(data, userId);
        }
        setSelectedField(result);
        await fetchDashboard(currentFarmLocOverride);
        return result;
      } catch (err: any) {
        setError(err.message || 'Failed to save field.');
        return null;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const saveCrop = useCallback(
    async (data: Partial<CropPlanting> & { field_id: number }): Promise<CropPlanting | null> => {
      setIsRefreshing(true);
      try {
        let result: CropPlanting;
        if (data.id) {
          result = await api.updateCrop(data.id, data, userId);
        } else {
          result = await api.createCrop(data, userId);
        }
        setSelectedCrop(result);
        await fetchDashboard(currentFarmLocOverride);
        return result;
      } catch (err: any) {
        setError(err.message || 'Failed to save crop planting.');
        return null;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const deleteFarm = useCallback(
    async (farmId: number): Promise<boolean> => {
      setIsRefreshing(true);
      try {
        await api.deleteFarm(farmId, userId);
        if (selectedFarmId === farmId) setSelectedFarm(null);
        await fetchDashboard(currentFarmLocOverride);
        return true;
      } catch (err: any) {
        setError(err.message || 'Failed to delete farm.');
        return false;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, selectedFarmId, fetchDashboard, currentFarmLocOverride]
  );

  const deleteField = useCallback(
    async (fieldId: number): Promise<boolean> => {
      setIsRefreshing(true);
      try {
        await api.deleteField(fieldId, userId);
        setSelectedField((prev) => (prev?.id === fieldId ? null : prev));
        await fetchDashboard(currentFarmLocOverride);
        return true;
      } catch (err: any) {
        setError(err.message || 'Failed to delete field.');
        return false;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const deleteCrop = useCallback(
    async (cropId: number): Promise<boolean> => {
      setIsRefreshing(true);
      try {
        await api.deleteCrop(cropId, userId);
        setSelectedCrop((prev) => (prev?.id === cropId ? null : prev));
        await fetchDashboard(currentFarmLocOverride);
        return true;
      } catch (err: any) {
        setError(err.message || 'Failed to delete crop planting.');
        return false;
      } finally {
        setIsRefreshing(false);
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const completeAction = useCallback(
    async (actionId: string | number, status: string = 'DONE'): Promise<boolean> => {
      try {
        await api.completeActionItem(String(actionId), status, userId);
        await fetchDashboard(currentFarmLocOverride);
        return true;
      } catch (err: any) {
        console.error('Failed to complete action item:', err);
        return false;
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const saveObservation = useCallback(
    async (data: any): Promise<any> => {
      try {
        const res = await api.createObservation(data, userId);
        await fetchDashboard(currentFarmLocOverride);
        return res;
      } catch (err: any) {
        console.error('Failed to save plant observation:', err);
        throw err;
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const saveNotificationPreferences = useCallback(
    async (prefs: any): Promise<any> => {
      try {
        const res = await api.updateNotificationPreferences(prefs, userId);
        await fetchDashboard(currentFarmLocOverride);
        return res;
      } catch (err: any) {
        console.error('Failed to save notification preferences:', err);
        throw err;
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const refreshIntelligence = useCallback(async () => {
    await fetchDashboard(currentFarmLocOverride);
  }, [fetchDashboard, currentFarmLocOverride]);

  const farms = useMemo(() => farmer?.farms || [], [farmer]);
  const fields: FieldRecord[] = useMemo(() => farms.flatMap((f) => f.fields || []), [farms]);
  const activeCrops: CropPlanting[] = useMemo(
    () => fields.flatMap((f) => f.plantings || []).filter((cp) => cp.status === 'ACTIVE'),
    [fields]
  );

  const contextValue = useMemo(
    () => ({
      farmer,
      farms,
      fields,
      activeCrops,
      dashboardData,
      selectedFarm,
      selectedField,
      selectedCrop,
      isLoading,
      isRefreshing,
      error,
      fetchProfile,
      fetchDashboard,
      saveProfile,
      saveFarm,
      saveField,
      saveCrop,
      deleteFarm,
      deleteField,
      deleteCrop,
      completeAction,
      saveObservation,
      saveNotificationPreferences,
      selectFarm: setSelectedFarm,
      selectField: setSelectedField,
      selectCrop: setSelectedCrop,
      refreshIntelligence,
    }),
    [
      farmer,
      farms,
      fields,
      activeCrops,
      dashboardData,
      selectedFarm,
      selectedField,
      selectedCrop,
      isLoading,
      isRefreshing,
      error,
      fetchProfile,
      fetchDashboard,
      saveProfile,
      saveFarm,
      saveField,
      saveCrop,
      deleteFarm,
      deleteField,
      deleteCrop,
      completeAction,
      saveObservation,
      saveNotificationPreferences,
      refreshIntelligence,
    ]
  );

  return (
    <FarmerProfileContext.Provider value={contextValue}>
      {children}
    </FarmerProfileContext.Provider>
  );
};

export const useFarmerProfile = () => {
  const context = useContext(FarmerProfileContext);
  if (!context) {
    throw new Error('useFarmerProfile must be used within a FarmerProfileProvider');
  }
  return context;
};
