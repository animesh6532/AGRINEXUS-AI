import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  UserLocation,
  LocationPermissionState,
  LocationSearchResult,
  DeviceLocationStatus,
} from '../types/location';
import { locationService } from '../services/location';

const UNSCOPED_LEGACY_STORAGE_KEY = 'agrinexus.location.v1';

function isValidUserLocation(obj: any): obj is UserLocation {
  if (!obj || typeof obj !== 'object') return false;
  if (typeof obj.latitude !== 'number' || Number.isNaN(obj.latitude) || obj.latitude < -90 || obj.latitude > 90) {
    return false;
  }
  if (typeof obj.longitude !== 'number' || Number.isNaN(obj.longitude) || obj.longitude < -180 || obj.longitude > 180) {
    return false;
  }
  if (!obj.displayName || typeof obj.displayName !== 'string' || obj.displayName.trim() === '') return false;

  if (obj.displayName.toLowerCase().includes('punjab, india') && (obj.latitude === 0 || obj.longitude === 0)) {
    return false;
  }
  return true;
}

function readStoredLocation(key: string): UserLocation | null {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    if (isValidUserLocation(parsed)) {
      return parsed;
    }
    localStorage.removeItem(key);
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage cleanup error
    }
  }
  return null;
}

function migrateLegacyKey(
  legacyKey: string,
  farmStorageKey: string,
  lastKnownDeviceKey: string,
  currentFarm: UserLocation | null,
  currentLastKnown: UserLocation | null
): { farmLocation: UserLocation | null; lastKnownDevice: UserLocation | null } {
  let farmLocation = currentFarm;
  let lastKnownDevice = currentLastKnown;
  try {
    const legacyRaw = localStorage.getItem(legacyKey);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (isValidUserLocation(legacy)) {
        if (legacy.source === 'device') {
          if (!lastKnownDevice) {
            lastKnownDevice = legacy;
            localStorage.setItem(lastKnownDeviceKey, JSON.stringify(legacy));
          }
        } else if (!farmLocation) {
          farmLocation = legacy;
          localStorage.setItem(farmStorageKey, JSON.stringify(legacy));
        }
      }
      localStorage.removeItem(legacyKey);
    }
  } catch {
    try {
      localStorage.removeItem(legacyKey);
    } catch {
      // Ignore
    }
  }
  return { farmLocation, lastKnownDevice };
}

function loadInitialLocations(
  farmStorageKey: string,
  lastKnownDeviceKey: string,
  scopedLegacyKey: string
): {
  farmLocation: UserLocation | null;
  lastKnownDevice: UserLocation | null;
} {
  let farmLocation = readStoredLocation(farmStorageKey);
  let lastKnownDevice = readStoredLocation(lastKnownDeviceKey);

  // One-time clean migration from legacy single-key storage.
  // Old GPS readings ('device') are moved strictly to lastKnownDeviceLocation so
  // an outdated device fix (e.g. from another city) is never treated as current or farm address.
  ({ farmLocation, lastKnownDevice } = migrateLegacyKey(
    scopedLegacyKey,
    farmStorageKey,
    lastKnownDeviceKey,
    farmLocation,
    lastKnownDevice
  ));
  ({ farmLocation, lastKnownDevice } = migrateLegacyKey(
    UNSCOPED_LEGACY_STORAGE_KEY,
    farmStorageKey,
    lastKnownDeviceKey,
    farmLocation,
    lastKnownDevice
  ));

  return { farmLocation, lastKnownDevice };
}

interface RequestCurrentLocationOptions {
  applyToPending?: boolean;
  forceFresh?: boolean;
}

interface LocationContextType {
  /** Backward-compatible alias for selectedFarmLocation */
  location: UserLocation | null;
  /** Explicitly selected Farm / Field Location (persisted independently from device GPS) */
  selectedFarmLocation: UserLocation | null;
  /** Live device geolocation verified during this session via navigator.geolocation */
  currentDeviceLocation: UserLocation | null;
  /** Previously verified device geolocation (shown ONLY as Last Known when live GPS unavailable) */
  lastKnownDeviceLocation: UserLocation | null;
  deviceLocationStatus: DeviceLocationStatus;
  deviceLocationError: string | null;

  pendingLocation: UserLocation | null;
  permissionState: LocationPermissionState;
  isLoading: boolean;
  isLocatingDevice: boolean;
  error: string | null;
  hasLocation: boolean;
  recentLocations: UserLocation[];
  isPickerOpen: boolean;

  requestCurrentLocation: (options?: RequestCurrentLocationOptions) => Promise<UserLocation | null>;
  detectCurrentDeviceLocation: (options?: { forceFresh?: boolean }) => Promise<UserLocation | null>;
  searchLocations: (query: string, signal?: AbortSignal) => Promise<LocationSearchResult[]>;
  selectSearchResult: (result: LocationSearchResult) => Promise<UserLocation | null>;
  selectMapLocation: (latitude: number, longitude: number) => Promise<UserLocation | null>;
  setPendingLocation: (loc: UserLocation | null) => void;
  saveLocation: (location: UserLocation) => void;
  clearLocation: () => void;
  refreshLocation: () => Promise<void>;
  openPicker: () => void;
  closePicker: () => void;
  clearRecentLocations: () => void;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export const LocationProvider: React.FC<{ children: React.ReactNode; account?: string }> = ({
  children,
  account = 'guest',
}) => {
  const LEGACY_STORAGE_KEY = 'agrinexus.location.v1.' + account;
  const FARM_STORAGE_KEY = 'agrinexus.farm_location.v1.' + account;
  const LAST_KNOWN_DEVICE_KEY = 'agrinexus.last_known_device_location.v1.' + account;
  const RECENT_KEY = 'agrinexus.recent_locations.v1.' + account;

  const initialRef = useRef<{ farmLocation: UserLocation | null; lastKnownDevice: UserLocation | null } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialLocations(FARM_STORAGE_KEY, LAST_KNOWN_DEVICE_KEY, LEGACY_STORAGE_KEY);
  }

  // 1. Selected Farm / Field Location (never overwritten silently by device GPS)
  const [selectedFarmLocation, setSelectedFarmLocation] = useState<UserLocation | null>(
    initialRef.current.farmLocation
  );

  // 2. Current Device Location (session-verified via navigator.geolocation only)
  const [currentDeviceLocation, setCurrentDeviceLocation] = useState<UserLocation | null>(null);

  // 3. Last Known Device Location (persisted fallback, never labeled as current)
  const [lastKnownDeviceLocation, setLastKnownDeviceLocation] = useState<UserLocation | null>(
    initialRef.current.lastKnownDevice
  );

  const [deviceLocationStatus, setDeviceLocationStatus] = useState<DeviceLocationStatus>('idle');
  const [deviceLocationError, setDeviceLocationError] = useState<string | null>(null);

  // Pending Location (Selected inside LocationPicker modal before confirmation)
  const [pendingLocation, setPendingLocation] = useState<UserLocation | null>(null);

  const [recentLocations, setRecentLocations] = useState<UserLocation[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(isValidUserLocation);
        }
      }
    } catch {
      // Ignore
    }
    return [];
  });

  const [permissionState, setPermissionState] = useState<LocationPermissionState>(() => {
    if (typeof window === 'undefined' || !navigator?.geolocation) return 'unsupported';
    return 'prompt';
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLocatingDevice, setIsLocatingDevice] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);

  const geoInFlightRef = useRef<Promise<UserLocation | null> | null>(null);
  const autoGeoCheckedRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  // Request sequence counter to guard against out-of-order async race conditions in picker lookups
  const requestSeqRef = useRef<number>(0);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Request device current location via browser Geolocation API (deduplicated)
  const requestCurrentLocation = useCallback(
    async (options: RequestCurrentLocationOptions = { applyToPending: true, forceFresh: true }): Promise<UserLocation | null> => {
      if (geoInFlightRef.current) {
        return geoInFlightRef.current;
      }

      const applyToPending = options.applyToPending ?? true;
      const forceFresh = options.forceFresh ?? true;

      if (typeof window === 'undefined' || !navigator?.geolocation) {
        const unsupportedMsg = 'Location services are not supported by this browser.';
        setPermissionState('unsupported');
        setDeviceLocationStatus('unsupported');
        setDeviceLocationError(unsupportedMsg);
        if (applyToPending) setError(unsupportedMsg);
        return null;
      }

      setIsLocatingDevice(true);
      setDeviceLocationStatus('locating');
      setDeviceLocationError(null);
      if (applyToPending) {
        setIsLoading(true);
        setError(null);
      }

      const promise = (async (): Promise<UserLocation | null> => {
        try {
          const deviceCoords = await locationService.getCurrentDeviceLocation({ forceFresh });
          if (!isMountedRef.current) return null;

          setPermissionState('granted');

          const geocoded = await locationService.reverseGeocode(
            deviceCoords.latitude,
            deviceCoords.longitude
          );
          if (!isMountedRef.current) return null;

          const now = Date.now();
          const newLocation: UserLocation = {
            latitude: deviceCoords.latitude,
            longitude: deviceCoords.longitude,
            displayName: geocoded.displayName || 'Current Device Location',
            city: geocoded.city,
            locality: geocoded.locality,
            district: geocoded.district,
            state: geocoded.state,
            country: geocoded.country,
            postalCode: geocoded.postalCode,
            accuracy: deviceCoords.accuracy,
            source: 'device',
            timestamp: now,
            verifiedAt: now,
          };

          setCurrentDeviceLocation(newLocation);
          setLastKnownDeviceLocation(newLocation);
          setDeviceLocationStatus('verified');
          setDeviceLocationError(null);

          try {
            localStorage.setItem(LAST_KNOWN_DEVICE_KEY, JSON.stringify(newLocation));
          } catch {
            // Ignore storage errors
          }

          if (applyToPending) {
            setPendingLocation(newLocation);
          }

          return newLocation;
        } catch (err: any) {
          if (!isMountedRef.current) return null;
          const message = err?.message || 'Failed to acquire current device location.';
          const lower = message.toLowerCase();

          setDeviceLocationError(message);
          if (applyToPending) {
            setError(message);
          }

          if (lower.includes('blocked') || lower.includes('denied')) {
            setPermissionState('denied');
            setDeviceLocationStatus('denied');
          } else if (lower.includes('unavailable')) {
            setPermissionState('unavailable');
            setDeviceLocationStatus('unavailable');
          } else if (lower.includes('timed out')) {
            setPermissionState('timeout');
            setDeviceLocationStatus('timeout');
          } else {
            setDeviceLocationStatus('unavailable');
          }
          return null;
        } finally {
          geoInFlightRef.current = null;
          if (isMountedRef.current) {
            setIsLocatingDevice(false);
            if (applyToPending) {
              setIsLoading(false);
            }
          }
        }
      })();

      geoInFlightRef.current = promise;
      return promise;
    },
    [LAST_KNOWN_DEVICE_KEY]
  );

  // Explicit helper for verifying Current Device Location without altering Selected Farm Location or picker pending state
  const detectCurrentDeviceLocation = useCallback(
    async (options?: { forceFresh?: boolean }): Promise<UserLocation | null> => {
      return requestCurrentLocation({
        applyToPending: false,
        forceFresh: options?.forceFresh ?? true,
      });
    },
    [requestCurrentLocation]
  );

  // Synchronize browser permission state and auto-detect ONCE if permission is already granted
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator?.geolocation) {
      setPermissionState('unsupported');
      setDeviceLocationStatus('unsupported');
      return;
    }

    let permStatus: PermissionStatus | null = null;
    let cancelled = false;

    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          permStatus = status;
          const state = status.state as LocationPermissionState;
          setPermissionState(state);

          if (state === 'granted' && !autoGeoCheckedRef.current) {
            autoGeoCheckedRef.current = true;
            detectCurrentDeviceLocation({ forceFresh: false });
          } else if (state === 'denied') {
            setDeviceLocationStatus('denied');
            setDeviceLocationError('Location access is blocked by browser settings.');
          }

          status.onchange = () => {
            if (cancelled) return;
            const updatedState = status.state as LocationPermissionState;
            setPermissionState(updatedState);
            if (updatedState === 'granted') {
              detectCurrentDeviceLocation({ forceFresh: true });
            } else if (updatedState === 'denied') {
              setCurrentDeviceLocation(null);
              setDeviceLocationStatus('denied');
              setDeviceLocationError('Location access is blocked by browser settings.');
            }
          };
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [detectCurrentDeviceLocation]);

  // Save confirmed Selected Farm / Field Location to storage & update context
  const saveLocation = useCallback((newLoc: UserLocation) => {
    if (!isValidUserLocation(newLoc)) return;

    const validated: UserLocation = {
      ...newLoc,
      timestamp: Date.now(),
    };

    setSelectedFarmLocation(validated);
    setPendingLocation(validated);
    setError(null);

    try {
      localStorage.setItem(FARM_STORAGE_KEY, JSON.stringify(validated));
    } catch {
      // Ignore storage errors
    }

    // Add to recent locations history (max 5)
    setRecentLocations((prev) => {
      const filtered = prev.filter(
        (item) =>
          Math.abs(item.latitude - validated.latitude) > 0.001 ||
          Math.abs(item.longitude - validated.longitude) > 0.001
      );
      const updated = [validated, ...filtered].slice(0, 5);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  }, [FARM_STORAGE_KEY, RECENT_KEY]);
  // Search locations helper
  const searchLocations = useCallback(async (query: string, signal?: AbortSignal): Promise<LocationSearchResult[]> => {
    return locationService.searchLocations(query, signal);
  }, []);

  // Select search result -> retrieves full feature & updates pending location
  const selectSearchResult = useCallback(async (result: LocationSearchResult): Promise<UserLocation | null> => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setIsLoading(true);
    setError(null);
    try {
      const fullLoc = await locationService.retrieveLocation(result);
      if (seq !== requestSeqRef.current) return null;

      setPendingLocation(fullLoc);
      return fullLoc;
    } catch (err: any) {
      if (seq !== requestSeqRef.current) return null;
      setError(err.message || 'Failed to retrieve selected location details.');
      return null;
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  // Select map coordinates -> reverse geocodes & updates pending location
  const selectMapLocation = useCallback(async (latitude: number, longitude: number): Promise<UserLocation | null> => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setIsLoading(true);
    setError(null);
    try {
      const geocoded = await locationService.reverseGeocode(latitude, longitude);
      if (seq !== requestSeqRef.current) return null;

      const newLoc: UserLocation = {
        latitude,
        longitude,
        displayName: geocoded.displayName || `${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° E`,
        city: geocoded.city,
        locality: geocoded.locality,
        district: geocoded.district,
        state: geocoded.state,
        country: geocoded.country,
        postalCode: geocoded.postalCode,
        source: 'map',
        timestamp: Date.now(),
      };
      setPendingLocation(newLoc);
      return newLoc;
    } catch {
      if (seq !== requestSeqRef.current) return null;

      const fallbackLoc: UserLocation = {
        latitude,
        longitude,
        displayName: `${latitude.toFixed(4)}° N, ${longitude.toFixed(4)}° E`,
        source: 'map',
        timestamp: Date.now(),
      };
      setPendingLocation(fallbackLoc);
      return fallbackLoc;
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  // Refresh current device location independently without overwriting selectedFarmLocation
  const refreshLocation = useCallback(async () => {
    await detectCurrentDeviceLocation({ forceFresh: true });
  }, [detectCurrentDeviceLocation]);

  // Clear saved Selected Farm Location (never clears live device location)
  const clearLocation = useCallback(() => {
    setSelectedFarmLocation(null);
    setPendingLocation(null);
    setError(null);
    try {
      localStorage.removeItem(FARM_STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(UNSCOPED_LEGACY_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [FARM_STORAGE_KEY, LEGACY_STORAGE_KEY]);

  const clearRecentLocations = useCallback(() => {
    setRecentLocations([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // Ignore
    }
  }, [RECENT_KEY]);

  const openPicker = useCallback(() => {
    setPendingLocation(selectedFarmLocation);
    setIsPickerOpen(true);
  }, [selectedFarmLocation]);

  const closePicker = useCallback(() => {
    setIsPickerOpen(false);
    setError(null);
  }, []);

  const contextValue = useMemo(
    () => ({
      location: selectedFarmLocation,
      selectedFarmLocation,
      currentDeviceLocation,
      lastKnownDeviceLocation,
      deviceLocationStatus,
      deviceLocationError,
      pendingLocation,
      permissionState,
      isLoading,
      isLocatingDevice,
      error,
      hasLocation: !!selectedFarmLocation,
      recentLocations,
      isPickerOpen,
      requestCurrentLocation,
      detectCurrentDeviceLocation,
      searchLocations,
      selectSearchResult,
      selectMapLocation,
      setPendingLocation,
      saveLocation,
      clearLocation,
      refreshLocation,
      openPicker,
      closePicker,
      clearRecentLocations,
    }),
    [
      selectedFarmLocation,
      currentDeviceLocation,
      lastKnownDeviceLocation,
      deviceLocationStatus,
      deviceLocationError,
      pendingLocation,
      permissionState,
      isLoading,
      isLocatingDevice,
      error,
      recentLocations,
      isPickerOpen,
      requestCurrentLocation,
      detectCurrentDeviceLocation,
      searchLocations,
      selectSearchResult,
      selectMapLocation,
      saveLocation,
      clearLocation,
      refreshLocation,
      openPicker,
      closePicker,
      clearRecentLocations,
    ]
  );

  return (
    <LocationContext.Provider value={contextValue}>
      {children}
    </LocationContext.Provider>
  );
};

export const useLocationContext = () => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error('useLocationContext must be used within a LocationProvider');
  }
  return context;
};
