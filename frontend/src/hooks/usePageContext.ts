import { useMemo } from 'react';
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

  const selectedFarmId = selectedFarm?.id;
  const selectedFarmName = selectedFarm?.farm_name;
  const selectedFieldId = selectedField?.id;
  const selectedFieldName = selectedField?.field_name;
  const selectedCropId = selectedCrop?.id;
  const selectedCropName = selectedCrop?.crop_name;

  const locLat = location?.latitude;
  const locLon = location?.longitude;
  const locName = location?.displayName;

  return useMemo(
    () => ({
      route: pathname,
      page_name: pageName,
      selected_farm_id: selectedFarmId,
      selected_farm_name: selectedFarmName,
      selected_field_id: selectedFieldId,
      selected_field_name: selectedFieldName,
      selected_crop_id: selectedCropId,
      selected_crop_name: selectedCropName,
      selected_location:
        locLat !== undefined && locLon !== undefined && locName !== undefined
          ? { latitude: locLat, longitude: locLon, displayName: locName }
          : undefined,
    }),
    [
      pathname,
      pageName,
      selectedFarmId,
      selectedFarmName,
      selectedFieldId,
      selectedFieldName,
      selectedCropId,
      selectedCropName,
      locLat,
      locLon,
      locName,
    ]
  );
}
