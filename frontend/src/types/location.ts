export type LocationSource = 'device' | 'search' | 'map' | 'manual' | 'farm_record';

export type LocationPermissionState =
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

export type DeviceLocationStatus =
  | 'idle'
  | 'locating'
  | 'verified'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

export interface UserLocation {
  latitude: number;
  longitude: number;
  displayName: string;
  city?: string;
  locality?: string;
  district?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  accuracy?: number;
  source: LocationSource;
  timestamp: number;
  verifiedAt?: number;
}

export interface LocationSearchResult {
  id: string;
  displayName: string;
  primaryName: string;
  secondaryName: string;
  latitude?: number;
  longitude?: number;
  city?: string;
  locality?: string;
  district?: string;
  state?: string;
  country?: string;
  postalCode?: string;
  mapboxId?: string;
}

