import { Link, useLocation } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useHealth } from '../../context/HealthContext';
import { useAuth } from '../../context/AuthContext';
import { useFarmerProfile } from '../../context/FarmerProfileContext';
import { getAvatarInitials } from '../../utils/greeting';
import { LocationBadge } from '../location/LocationBadge';
import { destinations } from './navigation';

export function Topbar() {
  const { pathname } = useLocation();
  const { isApiConnected, isModelSystemReady, refreshHealth, isLoading } = useHealth();
  const { user } = useAuth();
  const { farmer, selectedFarm, farms } = useFarmerProfile();
  const savedFarmLabel = selectedFarm?.location_name || farms[0]?.location_name || undefined;
  const status = !isApiConnected ? 'Offline' : isModelSystemReady ? 'Online' : 'Limited service';
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-white border-b border-[#e4e9e1] h-16 px-4 lg:px-8">
      <span className="hidden md:block truncate font-semibold">{destinations.find(([path]) => path === pathname)?.[1]}</span>
      <div className="md:ml-auto flex items-center gap-2 min-w-0">
        <LocationBadge variant="pill" mode="current" className="hidden md:inline-flex" />
        <LocationBadge variant="pill" mode="farm" fallbackLabel={savedFarmLabel} className="min-w-0" />
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <button onClick={refreshHealth} disabled={isLoading} title={status + ' · Refresh status'} aria-label={status + ', refresh status'} className="flex items-center gap-2 px-1 py-3 text-xs text-[#516355]">
          <span className={'size-2 rounded-full ' + (isApiConnected && isModelSystemReady ? 'bg-green-600' : 'bg-amber-500')}/>
          <span className="hidden lg:inline">{status}</span>
          <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''}/>
        </button>
        <Link to="/profile" aria-label="Profile" className="grid place-items-center rounded-full size-9 text-xs font-semibold text-white bg-[#245337]">{getAvatarInitials(farmer,user)}</Link>
      </div>
    </header>
  );
}
