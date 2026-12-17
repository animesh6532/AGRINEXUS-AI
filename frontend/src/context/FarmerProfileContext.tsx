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
  fetchDashboard: (
    overrideFarmId?: number,
    overrideFieldId?: number,
    locationOverride?: LocationOverrideParam
  ) => Promise<void>;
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

  const userId = user?.id;

  const [farmer, setFarmer] = useState<FarmerProfile | null>(null);
  const [dashboardData, setDashboardData] = useState<FarmDashboardResponse | null>(null);

  const [selectedFarmId, setSelectedFarmId] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('agrinexus.selected_farm_id.v1.' + userId);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  });
  const [selectedFieldId, setSelectedFieldId] = useState<number | null>(null);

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

  const profileRequest = React.useRef(0);
  const fetchProfile = useCallback(async () => {
    if (!userId) return;
    try {
      const id = ++profileRequest.current;
      const data = await api.getFarmerProfile(userId);
      if (!isMountedRef.current || id !== profileRequest.current) return;
      setFarmer(data);
      if (data?.full_name && data.full_name !== userNameRef.current) {
        updateProfile({ name: data.full_name });
      }
      if (data.farms && data.farms.length > 0) {
        const savedFarmId = selectedFarmId;
        const match =
          data.farms.find((f: FarmRecord) => f.id === savedFarmId) || data.farms[0];
        setSelectedFarm(match);
        setSelectedFarmId(match.id);
      }
    } catch (err: any) {
      console.warn('Failed to fetch farmer profile:', err);
    }
  }, [userId, selectedFarmId, updateProfile]);

  const fetchDashboard = useCallback(
    async (
      overrideFarmId?: number,
      overrideFieldId?: number,
      locationOverride?: LocationOverrideParam
    ) => {
      if (!userId) return;
      const farmId = overrideFarmId ?? selectedFarmId ?? undefined;
      const fieldId = overrideFieldId ?? selectedFieldId ?? undefined;
      const requestKey = `${userId}|${farmId ?? ''}|${fieldId ?? ''}|${locationOverride?.latitude ?? ''}|${locationOverride?.longitude ?? ''}|${locationOverride?.displayName ?? ''}`;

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

          const data = await api.getFarmerDashboard(userId, farmId, fieldId, lat, lon, name);
          if (!isMountedRef.current || currentRequestId !== requestIdRef.current) {
            return;
          }

          setDashboardData(data);
          if (data.farmer) {
            setFarmer(data.farmer);
            if (data.farmer.full_name && data.farmer.full_name !== userNameRef.current) {
              updateProfile({ name: data.farmer.full_name });
            }

            // Sync selected farm & field entities from dashboard response
            const returnedFarms: FarmRecord[] = data.farmer.farms || [];
            if (returnedFarms.length > 0) {
              const targetFarmId = overrideFarmId ?? data.selected_farm_id ?? farmId;
              const match =
                returnedFarms.find((f: FarmRecord) => f.id === targetFarmId) || returnedFarms[0];
              setSelectedFarm(match);
              setSelectedFarmId(match.id);
              try {
                localStorage.setItem('agrinexus.selected_farm_id.v1.' + userId, String(match.id));
              } catch {
                // Ignore
              }

              if (match.fields && match.fields.length > 0) {
                const targetFieldId = overrideFieldId ?? data.selected_field_id ?? fieldId;
                const fieldMatch =
                  match.fields.find((fl: FieldRecord) => fl.id === targetFieldId) || match.fields[0];
                setSelectedField(fieldMatch);
                setSelectedFieldId(fieldMatch.id);
                const plantings: CropPlanting[] = fieldMatch.plantings ?? [];
                setSelectedCrop(
                  (previous) =>
                    plantings.find((c) => c.id === previous?.id) ??
                    plantings.find((c) => c.status === 'ACTIVE') ??
                    null
                );
              } else {
                setSelectedCrop(null);
                setSelectedField(null);
                setSelectedFieldId(null);
              }
            } else {
              setSelectedFarm(null);
              setSelectedCrop(null);
              setSelectedFarmId(null);
              setSelectedField(null);
              setSelectedFieldId(null);
            }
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
    [userId, selectedFarmId, selectedFieldId, updateProfile]
  );

  // Reset state ONLY when user identity changes; otherwise refresh seamlessly in background
  useEffect(() => {
    if (!userId) return;
    const userChanged = prevUserIdRef.current !== null && prevUserIdRef.current !== userId;
    const isInitialMount = prevUserIdRef.current === null;
    prevUserIdRef.current = userId;

    if (userChanged) {
      setFarmer(null);
      setDashboardData(null);
      setSelectedFarm(null);
      setSelectedField(null);
      setSelectedCrop(null);
      setSelectedFieldId(null);
      let restoredFarmId: number | null = null;
      try {
        const saved = localStorage.getItem('agrinexus.selected_farm_id.v1.' + userId);
        restoredFarmId = saved ? Number(saved) : null;
      } catch {
        restoredFarmId = null;
      }
      setSelectedFarmId(restoredFarmId);
      setIsLoading(true);
    } else if (isInitialMount) {
      setIsLoading(true);
    }

    void fetchDashboard(undefined, undefined, currentFarmLocOverride);
  }, [userId, currentFarmLocOverride, fetchDashboard]);

  const handleSelectFarm = useCallback(
    (farm: FarmRecord | null) => {
      setSelectedFarm(farm);
      const farmId = farm ? farm.id : null;
      setSelectedFarmId(farmId);
      setSelectedFieldId(null);
      if (userId) {
        try {
          if (farmId) {
            localStorage.setItem('agrinexus.selected_farm_id.v1.' + userId, String(farmId));
          } else {
            localStorage.removeItem('agrinexus.selected_farm_id.v1.' + userId);
          }
        } catch {
          // Ignore
        }
      }
      void fetchDashboard(farmId || undefined, undefined, currentFarmLocOverride);
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const handleSelectField = useCallback(
    (field: FieldRecord | null) => {
      setSelectedField(field);
      const fieldId = field ? field.id : null;
      setSelectedFieldId(fieldId);
      void fetchDashboard(selectedFarmId || undefined, fieldId || undefined, currentFarmLocOverride);
    },
    [fetchDashboard, selectedFarmId, currentFarmLocOverride]
  );

  const saveProfile = useCallback(
    async (data: Partial<FarmerProfile>) => {
      setIsRefreshing(true);
      try {
        const updated = await api.updateFarmerProfile(data, userId);
        ++profileRequest.current;
        setFarmer(updated);
        if (updated?.full_name && updated.full_name !== userNameRef.current) {
          updateProfile({ name: updated.full_name });
        }
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        setSelectedFarmId(result.id);
        await fetchDashboard(result.id, undefined, currentFarmLocOverride);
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
        setSelectedFieldId(result.id);
        await fetchDashboard(undefined, result.id, currentFarmLocOverride);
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
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        if (selectedFarmId === farmId) {
          setSelectedFarm(null);
          setSelectedFarmId(null);
          setSelectedField(null);
          setSelectedFieldId(null);
        }
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        setSelectedFieldId((prev) => (prev === fieldId ? null : prev));
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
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
        await fetchDashboard(undefined, undefined, currentFarmLocOverride);
        return res;
      } catch (err: any) {
        console.error('Failed to save notification preferences:', err);
        throw err;
      }
    },
    [userId, fetchDashboard, currentFarmLocOverride]
  );

  const refreshIntelligence = useCallback(async () => {
    await fetchDashboard(selectedFarmId || undefined, selectedFieldId || undefined, currentFarmLocOverride);
  }, [fetchDashboard, selectedFarmId, selectedFieldId, currentFarmLocOverride]);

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
      selectFarm: handleSelectFarm,
      selectField: handleSelectField,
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
      handleSelectFarm,
      handleSelectField,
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
