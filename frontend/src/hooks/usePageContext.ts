import { useLocation } from 'react-router-dom';
import { useLocationContext } from '../context/LocationContext';
import { useFarmerProfile } from '../context/FarmerProfileContext';
import type { PageContext } from '../types/assistant';

const ROUTE_NAME_MAP: Record<string, string> = {
  '/': 'Farm Command Center',
  '/dashboard': 'Farm Command Center',
  '/weather': 'Weather Intelligence',
  '/crop': 'Crop Recommendation',
  '/irrigation': 'Irrigation Intelligence',
  '/market': 'Market Intelligence',
  '/disease': 'Disease Detection',
  '/pest': 'Pest Risk & Visual Identification',
  '/soil': 'Soil Analysis',
  '/yield': 'Yield Prediction',
  '/crop-calendar': 'Crop Calendar',
  '/fertilizer': 'Fertilizer Intelligence',
  '/live': 'Live Vision Stream',
  '/profile': 'Farmer Profile',
};

export function usePageContext(): PageContext {
  const locationState = useLocation();
  const pathname = locationState.pathname;

  let pageName = ROUTE_NAME_MAP[pathname];
  if (!pageName) {
    // Fallback for nested or unknown routes
    const clean = pathname.replace(/^\//, '').replace(/-/g, ' ');
    pageName = clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Farm Command Center';
  }

  const { location } = useLocationContext();
  const { selectedFarm, selectedField, selectedCrop } = useFarmerProfile();

  return {
    route: pathname,
    page_name: pageName,
    selected_farm_id: selectedFarm?.id,
    selected_farm_name: selectedFarm?.farm_name,
    selected_field_id: selectedField?.id,
    selected_field_name: selectedField?.field_name,
    selected_crop_id: selectedCrop?.id,
    selected_crop_name: selectedCrop?.crop_name,
    selected_location: location ? {
      latitude: location.latitude,
      longitude: location.longitude,
      displayName: location.displayName,
    } : undefined,
  };
}
