import React, { useState } from 'react';
import {
  Layers,
  Sprout,
  Database,
  ShieldAlert,
  MapPin,
  CloudSun,
  Droplets,
  Bug,
  TrendingUp,
  Calendar,
  Plus,
  Trash2,
  Edit3,
  ArrowRight,
  Bot,
  Sparkles,
  MessageSquare,
  FlaskConical,
  Bell,
  Camera,
  X,
  LocateFixed,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from '../components/ui/GlassCard';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { useFarmerProfile } from '../context/FarmerProfileContext';
import { useFarmAICopilot } from '../context/FarmAICopilotContext';
import { FieldMapEditor } from '../components/location/FieldMapEditor';
import { RiskOpportunityCenter } from '../components/intelligence/RiskOpportunityCenter';
import { PersonalizedActionPlan } from '../components/intelligence/PersonalizedActionPlan';
import { SmartAlertCenter } from '../components/intelligence/SmartAlertCenter';
import { NotificationPreferencesModal } from '../components/settings/NotificationPreferencesModal';
import { EditProfileModal, languageLabels } from '../components/settings/EditProfileModal';
import { FarmSelectorModal } from '../components/location/FarmSelectorModal';
import { api } from '../services/api';
import { locationService } from '../services/location';


export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { openAssistant, sendMessage } = useFarmAICopilot();
  const {
    selectedFarmLocation,
    currentDeviceLocation,
    lastKnownDeviceLocation,
    deviceLocationStatus,
    deviceLocationError,
    isLocatingDevice,
    detectCurrentDeviceLocation,
    openPicker,
  } = useLocationContext();
  const {
    farmer,
    farms,
    fields,
    activeCrops,
    dashboardData,
    selectedFarm,
    isLoading,
    isRefreshing,
    error,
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
  } = useFarmerProfile();

  const [activeTab, setActiveTab] = useState<
    'overview' | 'farms' | 'crops' | 'soil' | 'water' | 'risks' | 'actions' | 'alerts' | 'settings'
  >('settings');

  // Modals & Drawers
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showFarmModal, setShowFarmModal] = useState(false);
  const [showFieldModal, setShowFieldModal] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showObservationModal, setShowObservationModal] = useState(false);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showFarmSelectorModal, setShowFarmSelectorModal] = useState(false);


  // Editing state objects
  const [editingFarm, setEditingFarm] = useState<any>(null);
  const [editingField, setEditingField] = useState<any>(null);
  const [editingCrop, setEditingCrop] = useState<any>(null);

  // Observation State
  const [obsFieldId, setObsFieldId] = useState<number | ''>('');
  const [obsCropId, setObsCropId] = useState<number | ''>('');
  const [obsType, setObsType] = useState<string>('DISEASE_CHECK');
  const [obsNotes, setObsNotes] = useState<string>('');
  const [obsImageFile, setObsImageFile] = useState<File | null>(null);
  const [obsImagePreview, setObsImagePreview] = useState<string | null>(null);
  const [obsAnalyzing, setObsAnalyzing] = useState(false);
  const [obsAiResult, setObsAiResult] = useState<any>(null);

  const handleRecommendCropForField = (field: any) => {
    navigate('/crop', {
      state: {
        location: {
          latitude: field.latitude || dashboardData?.location.latitude,
          longitude: field.longitude || dashboardData?.location.longitude,
          displayName: dashboardData?.location.display_name,
        },
        soil: {
          ph: field.ph,
          nitrogen: field.nitrogen,
          phosphorus: field.phosphorus,
          potassium: field.potassium,
        },
      },
    });
  };

  const handleAskCopilot = (prompt: string) => {
    openAssistant();
    sendMessage(prompt);
  };

  const handleObservationImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setObsImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setObsImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleRunDiseaseAiOnObservation = async () => {
    if (!obsImageFile) return;
    setObsAnalyzing(true);
    try {
      const result = await api.predictDisease(obsImageFile, true);
      setObsAiResult(result);
    } catch (err: any) {
      console.error('Disease AI error:', err);
    } finally {
      setObsAnalyzing(false);
    }
  };

  const handleSaveObservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsFieldId || !obsCropId) return;
    try {
      await saveObservation({
        field_id: Number(obsFieldId),
        crop_planting_id: Number(obsCropId),
        notes: [obsType, obsNotes].filter(Boolean).join(" - "),
        disease_result: obsAiResult ? JSON.stringify(obsAiResult) : null,
      });
      setShowObservationModal(false);
      setObsNotes('');
      setObsImageFile(null);
      setObsImagePreview(null);
      setObsAiResult(null);
    } catch {
      setObsError('Could not save observation. Check the field and crop.');
    }
  };

  const selectedFarmDisplayName =
    selectedFarmLocation?.displayName ||
    selectedFarm?.location_name ||
    farms[0]?.location_name ||
    (dashboardData?.location?.display_name && dashboardData.location.display_name !== 'Not Configured'
      ? dashboardData.location.display_name
      : null) ||
    'No farm location selected';

  const hasSoilLabData = fields.some((f) => f.soil_test_available);
  const resolvedActions = dashboardData?.actions || dashboardData?.action_plan?.actions || [];
  const resolvedRisks =
    dashboardData?.risks ||
    dashboardData?.risks_and_opportunities?.risks ||
    dashboardData?.risk_opportunity?.risks ||
    [];
  const resolvedOpportunities =
    dashboardData?.opportunities ||
    dashboardData?.risks_and_opportunities?.opportunities ||
    dashboardData?.risk_opportunity?.opportunities ||
    [];
  const resolvedImpactMatrix =
    dashboardData?.impact_matrix ||
    dashboardData?.risk_opportunity?.impact_matrix ||
    [];
  const resolvedAlerts = dashboardData?.alerts || dashboardData?.dispatched_alerts || [];

  const farmerName = farmer?.full_name || user?.name || 'Farmer';
  const owner = farms.find((f) => f.id === editingField?.farm_id) ?? selectedFarm ?? farms[0];
  const reports = ['overview', 'soil', 'water', 'risks', 'actions', 'alerts'] as const;
  const [notice, setNotice] = useState('');
  const [obsError, setObsError] = useState('');

  // Genuine initial loading state only (never replace page on background refreshes)
  if (isLoading && !dashboardData && !farmer) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
          <GlassCard variant="solid" className="p-6 space-y-4">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-24 w-full" />
          </GlassCard>
          <GlassCard variant="solid" className="p-6 space-y-4">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-24 w-full" />
          </GlassCard>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-[#142d1c]">
      <header className="flex flex-wrap items-center gap-4">
        <div aria-hidden className="grid size-14 place-items-center rounded-full bg-[#183d26] text-xl font-semibold text-[#e1ef98]">
          {farmerName.trim().split(/\s+/).slice(0,2).map(part => part[0]).join('').toUpperCase()}
        </div>
        <div className="min-w-0 flex-1 basis-44 break-words">
          <h1 className="text-2xl font-semibold tracking-tight">{farmerName}</h1>
          <p className="text-sm text-[#536056]">{user?.email || farmer?.email}</p>
        </div>
        <Button variant="lime" disabled={!farmer} onClick={() => { setNotice(''); setShowEditProfileModal(true); }}>Edit profile</Button>
      </header>
      <nav aria-label="Farmer profile" className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#dbe3d8] text-sm font-semibold">
        {(['settings','farms','crops'] as const).map((tab,i) => (
          <button key={tab} aria-current={activeTab === tab ? 'page' : undefined}
            className="border-b-2 border-transparent py-3 text-[#647167] aria-[current=page]:border-[#28613b] aria-[current=page]:text-[#205632]"
            onClick={() => setActiveTab(tab)}>{['Profile','Farms & fields','Crops'][i]}</button>
        ))}
        <select aria-label="Farm reports" className="rounded-lg bg-transparent py-2 sm:ml-auto"
          value={reports.find(r => r === activeTab) || ''} onChange={e => setActiveTab(e.target.value as typeof activeTab)}>
          <option disabled value="">Reports</option>
          {reports.map(r => <option key={r} value={r}>{r[0].toUpperCase()+r.slice(1)}</option>)}
        </select>
      </nav>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
      {activeTab === 'settings' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-[#dfe6dc] bg-white p-5 sm:p-7">
            <h2 className="text-lg font-semibold">Farmer details</h2>
            {!farmer ? <p role="status">{isLoading ? 'Loading profile...' : 'Profile unavailable'}</p> :
              <dl className="mt-5 grid gap-6 sm:grid-cols-2">
                {[
                  ['Phone',farmer.phone],['Location',farmer.location],['Primary crop',farmer.primary_crop],
                  ['Area unit',farmer.preferred_units === 'm2' ? 'Square metres' : farmer.preferred_units],
                  ['Language',languageLabels[farmer.preferred_language] || farmer.preferred_language],
                  ['Time zone',farmer.timezone],
                ].map(([label,value]) => <div key={label} className="min-w-0">
                  <dt className="text-sm text-[#647167]">{label}</dt>
                  <dd className="mt-1 break-words font-medium">{value || 'Not set'}</dd>
                </div>)}
              </dl>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#dfe6dc] bg-[#f8faf6] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#536056] flex items-center gap-1.5">
                    <LocateFixed className={`w-3.5 h-3.5 ${currentDeviceLocation ? 'text-emerald-600' : 'text-amber-600'}`} />
                    {currentDeviceLocation
                      ? 'Current device location'
                      : lastKnownDeviceLocation
                      ? 'Last known device location'
                      : 'Current device location'}
                  </span>
                  <button
                    type="button"
                    onClick={() => detectCurrentDeviceLocation({ forceFresh: true })}
                    disabled={isLocatingDevice}
                    title={deviceLocationError || 'Verify current physical device location'}
                    className="text-xs font-semibold text-[#29613a] hover:underline disabled:opacity-50"
                  >
                    {isLocatingDevice ? 'Detecting...' : currentDeviceLocation ? 'Re-detect' : 'Detect GPS'}
                  </button>
                </div>
                <p className="text-sm font-medium break-words">
                  {isLocatingDevice
                    ? 'Detecting device location...'
                    : currentDeviceLocation
                    ? currentDeviceLocation.displayName
                    : lastKnownDeviceLocation
                    ? `Last known: ${lastKnownDeviceLocation.displayName}`
                    : deviceLocationStatus === 'denied'
                    ? 'Permission blocked'
                    : 'Not verified'}
                </p>
              </div>
              <div className="rounded-xl border border-[#dfe6dc] bg-[#f8faf6] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#536056] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#29613a]" />
                    Selected farm location
                  </span>
                  <button type="button" onClick={openPicker} className="text-xs font-semibold text-[#29613a] hover:underline">
                    Change
                  </button>
                </div>
                <p className="text-sm font-medium break-words">{selectedFarmDisplayName}</p>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-5 border-t pt-5 text-sm font-semibold text-[#29613a]">
              <button onClick={() => setShowNotifModal(true)}>Notification preferences</button>
              <button onClick={openPicker}>Weather location</button>
              {dashboardData?.data_quality && (
                <span className="ml-auto text-xs font-mono text-[#536056]">
                  Profile Data Quality: {dashboardData.data_quality.profile_completeness_pct ?? 0}%
                </span>
              )}
            </div>
          </section>
          <section className="space-y-5 rounded-2xl border border-[#dfe6dc] bg-[#f4f8ee] p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">My farms</h2>
              <button className="text-sm font-semibold text-[#29613a]" disabled={!farmer} onClick={() => {setEditingFarm(null); setShowFarmModal(true);}}>+ Add farm</button>
            </div>
            {farmer && <div className="grid grid-cols-3 gap-2">
              {[['Farms', farms.length],['Fields',fields.length],['Active crops',activeCrops.length]].map(([label,count]) =>
                <div key={label}><strong className="block text-2xl">{count}</strong><span className="text-sm text-[#536056]">{label}</span></div>)}
            </div>}
            {farms.length ? <div className="border-t pt-4">
              <p className="text-sm text-[#536056]">Selected farm</p>
              <button className="break-all text-left font-semibold underline underline-offset-4" onClick={() => setShowFarmSelectorModal(true)}>{selectedFarm?.farm_name || farms[0].farm_name}</button>
            </div> : farmer && <p className="text-sm">Add your first farm to map fields and record crops.</p>}
            <Button variant="secondary" onClick={() => setActiveTab('farms')}>Manage farms &amp; fields</Button>
          </section>
        </div>
      )}
      {reports.some(r => r === activeTab) && <button disabled={isRefreshing} onClick={() => void refreshIntelligence()} className="text-sm font-semibold">{isRefreshing ? 'Updating reports...' : 'Refresh reports'}</button>}
      {/* TAB 1: FARM OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Top Status Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <GlassCard variant="solid" className="p-5 space-y-2 border-l-4 border-l-sky-500">
              <div className="flex justify-between items-center text-xs text-[#536056] font-bold">
                <span className="flex items-center gap-1.5"><CloudSun className="w-4 h-4 text-sky-500" /> WEATHER</span>
                <Badge variant={dashboardData?.data_quality?.weather_freshness?.includes('Fresh') ? 'info' : 'neutral'}>
                  {dashboardData?.data_quality?.weather_freshness?.includes('Fresh') ? 'LIVE' : 'UNAVAILABLE'}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0B1C10] font-editorial">
                {dashboardData?.today_status?.weather_summary || 'Weather telemetry unavailable'}
              </p>
              <p className="text-[11px] text-[#536056]">Open-Meteo validated telemetry</p>
            </GlassCard>

            <GlassCard variant="solid" className="p-5 space-y-2 border-l-4 border-l-emerald-500">
              <div className="flex justify-between items-center text-xs text-[#536056] font-bold">
                <span className="flex items-center gap-1.5"><Database className="w-4 h-4 text-emerald-500" /> SOIL STATUS</span>
                <Badge variant={hasSoilLabData ? 'success' : 'warning'}>
                  {hasSoilLabData ? 'TESTED' : fields.length > 0 ? 'LAB NEEDED' : 'NO FIELDS'}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0B1C10] font-editorial">
                {dashboardData?.today_status?.soil_summary || 'No measured soil test available'}
              </p>
              <p className="text-[11px] text-[#536056]">Field soil telemetry provenance</p>
            </GlassCard>

            <GlassCard variant="solid" className="p-5 space-y-2 border-l-4 border-l-blue-500">
              <div className="flex justify-between items-center text-xs text-[#536056] font-bold">
                <span className="flex items-center gap-1.5"><Droplets className="w-4 h-4 text-blue-500" /> WATER STATUS</span>
                <Badge variant={activeCrops.length > 0 ? 'warning' : 'neutral'}>
                  {activeCrops.length > 0 ? 'MONITOR' : 'IDLE'}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0B1C10] font-editorial">
                {dashboardData?.today_status?.water_summary || 'No active crops registered'}
              </p>
              <p className="text-[11px] text-[#536056]">SWC & ET0 irrigation requirement</p>
            </GlassCard>

            <GlassCard variant="solid" className="p-5 space-y-2 border-l-4 border-l-amber-500">
              <div className="flex justify-between items-center text-xs text-[#536056] font-bold">
                <span className="flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-amber-500" /> MARKET WATCH</span>
                <Badge variant={activeCrops.length > 0 ? 'primary' : 'neutral'}>
                  {activeCrops.length > 0 ? 'ACTIVE' : 'IDLE'}
                </Badge>
              </div>
              <p className="text-lg font-extrabold text-[#0B1C10] font-editorial">
                {dashboardData?.today_status?.market_summary || 'No active crops registered'}
              </p>
              <p className="text-[11px] text-[#536056]">AGMARKNET live prices</p>
            </GlassCard>
          </div>


          {/* FARM AI COPILOT INTERACTIVE ASSISTANT COMMAND BANNER */}
          <GlassCard
            variant="solid"
            className="p-6 bg-gradient-to-br from-[#0B1C10] via-[#112316] to-[#0B1C10] border border-[#D4E768]/30 shadow-xl text-white space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#D4E768] text-[#0B1C10] flex items-center justify-center font-bold shadow-md">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold font-editorial text-white">AGRINEXUS FARM AI COPILOT</h3>
                    <Badge variant="primary" className="bg-[#D4E768]/20 text-[#D4E768] border border-[#D4E768]/30 text-[10px]">
                      READY
                    </Badge>
                  </div>
                  <p className="text-xs text-white/70">
                    Ask agronomic questions connected to your farm profile, field telemetry, pest warnings, and crop markets.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => openAssistant()}
                variant="lime"
                size="sm"
                icon={<MessageSquare className="w-4 h-4" />}
              >
                Open Farm AI Copilot
              </Button>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold text-white/60 uppercase tracking-wider">Quick Inquiries:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: 'What should I do today?',
                    prompt: 'What should I do today on my farm based on current weather, soil, and active crops?',
                  },
                  {
                    label: 'Why did I receive this alert?',
                    prompt: 'Why did I receive these farm alerts and what immediate actions should I take?',
                  },
                  {
                    label: "What's the market situation?",
                    prompt: 'What is the current mandi market situation and price outlook for my active crops?',
                  },
                  {
                    label: 'What is crop rotation?',
                    prompt: 'What is crop rotation, and how can I practice it effectively on my fields?',
                  },
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAskCopilot(chip.prompt)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-[#D4E768] hover:text-[#0B1C10] text-white/90 text-xs font-semibold transition-all border border-white/15 flex items-center gap-1.5 group"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4E768] group-hover:text-[#0B1C10]" />
                    <span>{chip.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </GlassCard>

          {/* Active Crops Cards */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-extrabold font-editorial text-[#0B1C10]">ACTIVE CROP MONITORING</h3>
                <p className="text-xs text-[#536056]">Field-specific growth, weather, pest, and market telemetry</p>
              </div>
              <Button
                onClick={() => {
                  setEditingCrop(null);
                  setShowCropModal(true);
                }}
                variant="lime"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
              >
                Add Crop
              </Button>
            </div>

            {dashboardData?.active_crop_cards && dashboardData.active_crop_cards.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {dashboardData.active_crop_cards.map((card) => {
                  const matchingField = fields.find((f) => f.id === card.field_id);
                  return (
                    <GlassCard key={card.id} variant="solid" className="p-6 space-y-5 border border-[#E2E7DA]">
                      <div className="flex items-start justify-between border-b border-[#E2E7DA] pb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#0B1C10] text-[#D4E768] flex items-center justify-center font-bold text-lg font-editorial shadow-sm">
                            {card.crop_name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="text-lg font-extrabold text-[#0B1C10] font-editorial">{card.crop_name}</h4>
                            <p className="text-xs text-[#536056] font-medium">
                              {card.field_name} • {card.area_display}
                            </p>
                          </div>
                        </div>
                        <Badge variant={card.weather_status === 'Warning' ? 'danger' : 'success'}>
                          {card.growth_stage}
                        </Badge>
                      </div>

                      {/* Quick Crop Metrics Grid with Direct Navigation */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#EEF3E8]/60 p-3 rounded-2xl border border-[#E2E7DA]">
                        <button
                          onClick={() => navigate('/weather', { state: { crop: card.crop_name } })}
                          className="text-left hover:bg-white/80 p-1.5 rounded-xl transition-colors group"
                          title="Open Weather Intelligence"
                        >
                          <span className="text-[#536056] block text-[10px] group-hover:text-sky-700 flex items-center justify-between">
                            WEATHER <ArrowRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100" />
                          </span>
                          <strong className="text-[#0B1C10]">{card.weather_status}</strong>
                        </button>

                        <button
                          onClick={() => navigate('/irrigation')}
                          className="text-left hover:bg-white/80 p-1.5 rounded-xl transition-colors group"
                          title="Open Irrigation Predictor"
                        >
                          <span className="text-[#536056] block text-[10px] group-hover:text-blue-700 flex items-center justify-between">
                            WATER <ArrowRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100" />
                          </span>
                          <strong className="text-[#0B1C10]">{card.water_status}</strong>
                        </button>

                        <button
                          onClick={() => navigate('/pest', { state: { crop: card.crop_name } })}
                          className="text-left hover:bg-white/80 p-1.5 rounded-xl transition-colors group"
                          title="Open Pest Intelligence"
                        >
                          <span className="text-[#536056] block text-[10px] group-hover:text-amber-700 flex items-center justify-between">
                            PEST RISK <ArrowRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100" />
                          </span>
                          <strong className="text-[#0B1C10]">{card.pest_status}</strong>
                        </button>

                        <button
                          onClick={() => navigate('/market', { state: { commodity: card.crop_name } })}
                          className="text-left hover:bg-white/80 p-1.5 rounded-xl transition-colors group"
                          title="Open Market Intelligence"
                        >
                          <span className="text-[#536056] block text-[10px] group-hover:text-emerald-700 flex items-center justify-between">
                            MARKET <ArrowRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100" />
                          </span>
                          <strong className="text-emerald-700 font-bold">{card.market_trend}</strong>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between text-xs pt-1 text-[#536056] border-t border-[#E2E7DA]">
                        <span>Sown: {card.sowing_date || 'N/A'}</span>
                        <span>Harvest: {card.expected_harvest || 'N/A'}</span>
                      </div>

                      {/* Crop Actions */}
                      <div className="flex flex-col sm:flex-row gap-2 pt-2">
                        <Button
                          onClick={() => matchingField && handleRecommendCropForField(matchingField)}
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          icon={<Sprout className="w-3.5 h-3.5 text-[#2F6B3C]" />}
                        >
                          Recommend Crop for Field
                        </Button>
                        <Button
                          onClick={() => navigate('/crop-calendar')}
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          icon={<Calendar className="w-3.5 h-3.5 text-[#2F6B3C]" />}
                        >
                          Crop Calendar
                        </Button>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            ) : (
              <GlassCard variant="solid" className="p-8 text-center space-y-3">
                <Sprout className="w-10 h-10 text-[#2F6B3C] mx-auto" />
                <h4 className="text-base font-bold text-[#0B1C10]">No Active Crops Registered</h4>
                <p className="text-xs text-[#536056]">
                  Add your first crop planting to activate weather, pest, irrigation, and market intelligence.
                </p>
                <Button
                  onClick={() => {
                    setEditingCrop(null);
                    setShowCropModal(true);
                  }}
                  variant="lime"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add First Crop
                </Button>
              </GlassCard>
            )}
          </div>

          {/* Quick Action Plan Summary */}
          {dashboardData && (
            <PersonalizedActionPlan
              actions={resolvedActions}
              onCompleteAction={async (actionId: string, status: string) => {
                await completeAction(actionId, status);
              }}
            />
          )}

          {/* Quick Risk & Opportunity Summary */}
          {dashboardData && (
            <RiskOpportunityCenter
              risks={resolvedRisks}
              opportunities={resolvedOpportunities}
              impactMatrix={resolvedImpactMatrix}
            />
          )}

          {/* FARM WEATHER IMPACT & FIELD CONDITIONS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Weather Impact per Crop */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <CloudSun className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">FARM WEATHER IMPACT</h3>
                </div>
                <button
                  onClick={() => navigate('/weather')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Weather Intelligence <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.weather_impacts && dashboardData.weather_impacts.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.weather_impacts.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-[#0B1C10] font-editorial text-sm">
                          {item.crop_name} ({item.field_name})
                        </span>
                        <Badge variant={item.status === 'Warning' ? 'danger' : 'success'}>{item.status}</Badge>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[#0B1C10] font-medium">
                          <strong>Weather Fact:</strong> {item.temperature ? `${item.temperature}°C` : 'N/A'}, Rain Forecast: {item.rain_forecast_mm} mm
                        </p>
                        <p className="text-[#2F6B3C]">
                          <strong>Interpretation:</strong> {item.impact}
                        </p>
                        <p className="text-[#536056]">
                          <strong>Recommended Action:</strong> {item.action}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#E2E7DA]/60">
                        <button
                          onClick={() => navigate('/weather')}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Open 7-Day Forecast & Soil Climate <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop registered. Register a crop to view field-specific weather impact.'
                    : 'No weather intelligence available.'}
                </p>
              )}
            </GlassCard>

            {/* Soil Intelligence */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">FARM SOIL INTELLIGENCE</h3>
                </div>
                <button
                  onClick={() => navigate('/soil')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Soil Analysis <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.soil_impacts && dashboardData.soil_impacts.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.soil_impacts.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-3 text-xs">
                      <div className="flex items-center justify-between font-editorial font-extrabold text-sm text-[#0B1C10]">
                        <span>{item.crop_name} ({item.field_name})</span>
                        <span className="text-xs font-sans font-normal text-[#536056]">{item.texture_status}</span>
                      </div>

                      <div className="grid grid-cols-4 gap-2 text-center bg-white/70 p-2 rounded-xl border border-[#E2E7DA] font-mono">
                        <div>
                          <span className="text-[10px] text-[#536056] block font-sans">pH</span>
                          <strong className="text-[#0B1C10] text-[11px]">{item.ph_status}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#536056] block font-sans">N</span>
                          <strong className="text-[#0B1C10] text-[11px]">{item.n_status}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#536056] block font-sans">P</span>
                          <strong className="text-[#0B1C10] text-[11px]">{item.p_status}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#536056] block font-sans">K</span>
                          <strong className="text-[#0B1C10] text-[11px]">{item.k_status}</strong>
                        </div>
                      </div>

                      <p className="text-[#536056] italic">{item.impact_text}</p>
                      <div className="pt-2 border-t border-[#E2E7DA]/60 flex items-center justify-between">
                        <button
                          onClick={() => navigate('/soil')}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Analyze Field Soil <ArrowRight className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setActiveTab('soil')}
                          className="text-xs text-[#536056] hover:underline"
                        >
                          Record Lab Measurements
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  Soil lab measurements unavailable. Soil test recommended for precise nutrient intelligence.
                </p>
              )}
            </GlassCard>
          </div>

          {/* IRRIGATION & FERTILIZER CENTER */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Irrigation Center */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <Droplets className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">IRRIGATION CENTER</h3>
                </div>
                <button
                  onClick={() => navigate('/irrigation')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Irrigation Predictor <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.irrigation_items && dashboardData.irrigation_items.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.irrigation_items.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#0B1C10]">
                        <span>{item.crop_name} • {item.field_name}</span>
                        <Badge variant={item.status === 'MONITOR' ? 'warning' : 'success'}>{item.status}</Badge>
                      </div>
                      <p className="text-[#536056]">
                        <strong>Method:</strong> {item.irrigation_method} | <strong>Window:</strong> {item.next_window}
                      </p>
                      <p className="text-[11px] text-[#536056] bg-white/60 p-2 rounded-xl border border-[#E2E7DA]">
                        ℹ️ <em>{item.model_note}</em>
                      </p>
                      <div className="pt-2 border-t border-[#E2E7DA]/60">
                        <button
                          onClick={() => navigate('/irrigation')}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Predict Irrigation Schedule <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop registered for irrigation scheduling.'
                    : 'No irrigation records available.'}
                </p>
              )}
            </GlassCard>

            {/* Fertilizer Plan */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">FERTILIZER INTELLIGENCE</h3>
                </div>
                <button
                  onClick={() => navigate('/fertilizer')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Fertilizer Advisor <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.fertilizer_items && dashboardData.fertilizer_items.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.fertilizer_items.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#0B1C10]">
                        <span>{item.crop_name} ({item.field_name})</span>
                        <Badge variant={item.model_available ? 'success' : 'neutral'}>
                          {item.model_available ? 'ML Available' : 'Regional Context'}
                        </Badge>
                      </div>
                      {item.recommendation && (
                        <p className="font-extrabold text-[#2F6B3C] font-mono text-xs">{item.recommendation}</p>
                      )}
                      <p className="text-[#536056]">{item.reason}</p>
                      <p className="text-[11px] text-[#536056] bg-white/60 p-2 rounded-xl border border-[#E2E7DA]">
                        ⚠️ <em>{item.model_scope_note}</em>
                      </p>
                      <div className="pt-2 border-t border-[#E2E7DA]/60">
                        <button
                          onClick={() => navigate('/fertilizer')}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Open Fertilizer Advisor <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop registered for nutrient planning.'
                    : 'No fertilizer records available.'}
                </p>
              )}
            </GlassCard>
          </div>

          {/* PEST INTELLIGENCE & MARKET WATCH */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pest Risk Watch */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <Bug className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">PEST & DISEASE WATCH</h3>
                </div>
                <button
                  onClick={() => navigate('/pest')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Pest Intelligence <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.pest_items && dashboardData.pest_items.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.pest_items.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#0B1C10]">
                        <span>{item.crop_name} ({item.field_name})</span>
                        <Badge variant={item.risk_level === 'High' ? 'danger' : item.risk_level === 'Moderate' ? 'warning' : 'success'}>
                          {item.risk_level} Risk
                        </Badge>
                      </div>
                      <p className="text-[#536056]">
                        <strong>Drivers:</strong> {item.weather_drivers.join(', ')}
                      </p>
                      <p className="text-[#2F6B3C]">
                        <strong>Action:</strong> {item.action}
                      </p>
                      <p className="text-[11px] text-[#536056] bg-white/60 p-2 rounded-xl border border-[#E2E7DA]">
                        ℹ️ <em>{item.model_scope_note}</em>
                      </p>
                      <div className="pt-2 border-t border-[#E2E7DA]/60">
                        <button
                          onClick={() => navigate('/pest', { state: { crop: item.crop_name } })}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Outbreak Forecast & Scouting Plan <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop registered.'
                    : 'No pest watch records available.'}
                </p>
              )}
            </GlassCard>

            {/* Market Watch for Active Crops */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">ACTIVE CROPS MARKET WATCH</h3>
                </div>
                <button
                  onClick={() => navigate('/market')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Market Intelligence <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.market_watch && dashboardData.market_watch.length > 0 ? (
                <div className="space-y-4">
                  {dashboardData.market_watch.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-2xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-2 text-xs">
                      <div className="flex items-center justify-between font-bold text-[#0B1C10]">
                        <span className="font-editorial text-sm">{item.crop_name}</span>
                        <Badge variant={item.available && item.current_price ? 'primary' : 'neutral'}>
                          {item.available && item.current_price ? item.trend : 'No Local Mandi Data'}
                        </Badge>
                      </div>

                      {item.available && item.current_price ? (
                        <>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-[#536056]">Market Price:</span>
                            <span className="font-extrabold text-[#0B1C10] font-mono text-sm">
                              ₹{item.current_price} / quintal
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-[11px] text-[#536056]">
                            <span>30-Day Trend: {item.change_30d_pct ? `${item.change_30d_pct > 0 ? '+' : ''}${item.change_30d_pct}%` : 'Stable'}</span>
                            <span>Location: {item.market_location || 'Regional Market'}</span>
                          </div>
                          <div className="pt-2 border-t border-[#E2E7DA]/60">
                            <button
                              onClick={() => navigate('/market', { state: { commodity: item.commodity || item.crop_name } })}
                              className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                            >
                              Explore {item.crop_name} Mandi Trends <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-amber-900 font-medium">
                            No {item.crop_name} market data available for the selected region.
                          </p>
                          <button
                            onClick={() => navigate('/market')}
                            className="text-xs text-[#2F6B3C] font-semibold hover:underline flex items-center gap-1"
                          >
                            Search State Mandis <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop registered. Register a crop to monitor mandi market prices.'
                    : 'No market data available for active crops.'}
                </p>
              )}
            </GlassCard>
          </div>

          {/* FARM TIMELINE & ALERTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Farm Timeline */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#2F6B3C]" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">FARM TIMELINE</h3>
                </div>
                <button
                  onClick={() => navigate('/crop-calendar')}
                  className="text-xs font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                >
                  Crop Calendar <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dashboardData?.timeline && dashboardData.timeline.length > 0 ? (
                <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E2E7DA]">
                  {dashboardData.timeline.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => navigate('/crop-calendar')}
                      className="pl-8 relative space-y-1 text-xs cursor-pointer group hover:bg-[#EEF3E8]/40 p-2 rounded-xl transition-colors"
                    >
                      <div className="absolute left-1.5 top-2.5 w-3 h-3 rounded-full bg-[#2F6B3C] border-2 border-white group-hover:scale-125 transition-transform" />
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0B1C10] group-hover:text-[#2F6B3C] transition-colors">{item.event_title}</span>
                        <span className="text-[11px] font-mono text-[#536056]">{item.date_label}</span>
                      </div>
                      <p className="text-[#536056]">
                        {item.crop_name} ({item.field_name}) • Reason: {item.reason}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#536056] italic">
                  {activeCrops.length === 0
                    ? 'No active crop schedule recorded. Register a crop cultivation to generate a personalized timeline.'
                    : 'No timeline events recorded.'}
                </p>
              )}
            </GlassCard>

            {/* Farm Alerts Center */}
            <GlassCard variant="solid" className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-600" />
                  <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">FARM ALERTS CENTER</h3>
                </div>
                <button
                  onClick={() => handleAskCopilot('Review all current farm alerts and explain what immediate agronomic steps I should take.')}
                  className="text-xs font-bold text-amber-700 hover:underline flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Ask Copilot About Alerts
                </button>
              </div>

              {resolvedAlerts.length > 0 ? (
                <div className="space-y-3">
                  {resolvedAlerts.map((alert: any) => {
                    const alertPriority = alert.priority || alert.severity || 'Info';
                    return (
                    <div key={alert.id} className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2">
                      <div className="flex items-center justify-between font-bold text-amber-950">
                        <span>{alert.title}</span>
                        <Badge variant={alertPriority.toLowerCase() === 'high' || alertPriority.toLowerCase() === 'critical' ? 'danger' : 'warning'}>{alertPriority}</Badge>
                      </div>
                      <p className="text-amber-900/90">{alert.description}</p>
                      <div className="pt-2 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                        <button
                          onClick={() => handleAskCopilot(`Why did I receive this alert: "${alert.title}" - ${alert.description}? What should I do?`)}
                          className="text-[11px] font-bold text-[#2F6B3C] hover:underline flex items-center gap-1"
                        >
                          <Bot className="w-3 h-3" /> Ask Copilot: Why this alert? <ArrowRight className="w-2.5 h-2.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (alert.category === 'Pest') navigate('/pest');
                            else if (alert.category === 'Weather') navigate('/weather');
                            else if (alert.category === 'Soil') navigate('/soil');
                            else if (alert.category === 'Irrigation') navigate('/irrigation');
                            else navigate('/crop');
                          }}
                          className="text-[11px] font-semibold text-amber-800 hover:underline"
                        >
                          Open {alert.category} Intelligence →
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#EEF3E8] border border-[#E2E7DA] text-xs text-[#2F6B3C] font-semibold text-center">
                  ✓ No active critical alerts. Your farm operations are running smoothly!
                </div>
              )}
            </GlassCard>
          </div>

          {/* CROP IMPACT MATRIX */}
          <GlassCard variant="solid" className="p-6 space-y-4 overflow-x-auto">
            <div className="border-b border-[#E2E7DA] pb-3">
              <h3 className="text-base font-extrabold font-editorial text-[#0B1C10]">CROP IMPACT MATRIX</h3>
              <p className="text-xs text-[#536056]">
                Integrated multi-dimensional decision-support prioritization matrix across weather, soil, water, pest, and market signals.
              </p>
            </div>

            {dashboardData?.impact_matrix && dashboardData.impact_matrix.length > 0 ? (
              <table className="w-full text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E7DA] text-[#536056] font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">Crop</th>
                    <th className="py-2.5 px-3">Field</th>
                    <th className="py-2.5 px-3">Area</th>
                    <th className="py-2.5 px-3">Weather</th>
                    <th className="py-2.5 px-3">Soil</th>
                    <th className="py-2.5 px-3">Water</th>
                    <th className="py-2.5 px-3">Pest</th>
                    <th className="py-2.5 px-3">Market</th>
                    <th className="py-2.5 px-3">Attention</th>
                    <th className="py-2.5 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7DA]">
                  {dashboardData.impact_matrix.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#EEF3E8]/50 transition-colors font-medium">
                      <td className="py-3 px-3 font-extrabold text-[#0B1C10]">{row.crop_name}</td>
                      <td className="py-3 px-3 text-[#536056]">{row.field_name}</td>
                      <td className="py-3 px-3 font-mono">{row.area_display}</td>
                      <td className="py-3 px-3">{row.weather}</td>
                      <td className="py-3 px-3">{row.soil}</td>
                      <td className="py-3 px-3">{row.water}</td>
                      <td className="py-3 px-3">{row.pest}</td>
                      <td className="py-3 px-3 text-emerald-700 font-bold">{row.market}</td>
                      <td className="py-3 px-3">
                        <Badge variant={row.attention_level === 'High' ? 'danger' : row.attention_level === 'Medium' ? 'warning' : 'success'}>
                          {row.attention_level}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => {
                            if (row.pest === 'High' || row.pest === 'Moderate') {
                              navigate('/pest', { state: { crop: row.crop_name } });
                            } else if (row.weather === 'Warning') {
                              navigate('/weather');
                            } else if (row.water === 'MONITOR') {
                              navigate('/irrigation');
                            } else if (row.soil === 'Data Partial') {
                              navigate('/soil');
                            } else {
                              navigate('/crop', { state: { crop: row.crop_name } });
                            }
                          }}
                          className="text-xs text-[#2F6B3C] font-bold hover:underline flex items-center gap-1"
                        >
                          Focus Module <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-xs text-[#536056] italic">No active crops registered for impact matrix.</p>
            )}
          </GlassCard>
        </div>
      )}

      {/* TAB 2: FARMS & FIELDS (MAP WORKSPACE) */}
      {activeTab === 'farms' && (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-extrabold font-editorial text-[#0B1C10]">FARMS & FIELD BOUNDARIES</h3>
              <p className="text-xs text-[#536056]">
                Draw exact field boundary polygons on high-resolution maps for true geodesic area calculation.
              </p>
            </div>
            <Button
              onClick={() => {
                setEditingFarm(null);
                setShowFarmModal(true);
              }}
              variant="lime"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
            >
              Add New Farm
            </Button>
          </div>

          {/* Farm List */}
          {farms.length > 0 ? (
            <div className="space-y-8">
              {farms.map((farm) => (
                <GlassCard key={farm.id} variant="solid" className="p-6 space-y-6 border border-[#E2E7DA]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E2E7DA] pb-4 gap-3">
                    <div>
                      <h4 className="text-xl font-extrabold text-[#0B1C10] font-editorial">{farm.farm_name}</h4>
                      <p className="text-xs text-[#536056]">
                        {farm.location_name || 'Location Not Set'} • {farm.area_value} {farm.area_unit} ({farm.total_area_m2?.toLocaleString()} m²)
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        onClick={() => {
                          setEditingField({ farm_id: farm.id });
                          setShowFieldModal(true);
                        }}
                        variant="lime"
                        size="sm"
                        icon={<Plus className="w-3.5 h-3.5" />}
                      >
                        Map New Field
                      </Button>
                      <button
                        onClick={() => {
                          setEditingFarm(farm);
                          setShowFarmModal(true);
                        }}
                        className="p-2 rounded-xl text-[#2F6B3C] hover:bg-[#EEF3E8] transition-colors"
                        title="Edit Farm"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => window.confirm('Delete this farm and its fields, crops and observations?') && deleteFarm(farm.id)}
                        className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete Farm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* List Fields within this Farm */}
                  {farm.fields && farm.fields.length > 0 ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {farm.fields.map((field) => (
                        <div key={field.id} className="p-5 rounded-3xl bg-[#EEF3E8]/80 border border-[#E2E7DA] space-y-4">
                          <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                            <div>
                              <h5 className="font-extrabold text-[#0B1C10] font-editorial text-base">{field.field_name}</h5>
                              <span className="text-xs text-[#536056]">
                                Soil: {field.soil_type || 'Unspecified'} | Water: {field.water_source || 'Unspecified'}
                              </span>
                            </div>
                            <Badge variant={field.boundary_geojson ? 'success' : 'neutral'}>
                              {field.geometry_source || 'Declared'}
                            </Badge>
                          </div>

                          {/* Field Telemetry Box */}
                          <div className="grid grid-cols-2 gap-3 text-xs font-mono bg-white/70 p-3 rounded-2xl border border-[#E2E7DA]">
                            <div>
                              <span className="text-[#536056] text-[10px] font-sans block">DECLARED AREA</span>
                              <strong className="text-[#0B1C10]">{field.area_value} {field.area_unit}</strong>
                            </div>
                            <div>
                              <span className="text-[#536056] text-[10px] font-sans block">GEODESIC AREA</span>
                              <strong className="text-[#2F6B3C]">{field.total_area_m2 ? `${(field.total_area_m2 / 4046.856).toFixed(2)} acres` : 'N/A'}</strong>
                            </div>
                            {field.perimeter_m && (
                              <div>
                                <span className="text-[#536056] text-[10px] font-sans block">PERIMETER</span>
                                <strong>{field.perimeter_m.toFixed(1)} m</strong>
                              </div>
                            )}
                            {field.centroid_lat && (
                              <div>
                                <span className="text-[#536056] text-[10px] font-sans block">CENTROID</span>
                                <strong>{field.centroid_lat.toFixed(4)}, {field.centroid_lng?.toFixed(4)}</strong>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <Button
                              onClick={() => {
                                setEditingField(field);
                                setShowFieldModal(true);
                              }}
                              variant="secondary"
                              size="sm"
                              icon={<Edit3 className="w-3.5 h-3.5 text-[#2F6B3C]" />}
                            >
                              Edit Boundary Map
                            </Button>
                            <button
                              onClick={() => window.confirm("Delete this field and its crops and observations?") && deleteField(field.id)}
                              className="text-xs text-rose-600 hover:underline font-semibold"
                            >
                              Delete Field
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#536056] italic">No mapped fields in this farm yet.</p>
                  )}
                </GlassCard>
              ))}
            </div>
          ) : (
            <GlassCard variant="solid" className="p-8 text-center space-y-3">
              <Layers className="w-10 h-10 text-[#2F6B3C] mx-auto" />
              <h4 className="text-base font-bold text-[#0B1C10]">No Farms Registered</h4>
              <p className="text-xs text-[#536056]">Create your farm record to start mapping field boundaries.</p>
              <Button
                onClick={() => {
                  setEditingFarm(null);
                  setShowFarmModal(true);
                }}
                variant="lime"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
              >
                Add Farm
              </Button>
            </GlassCard>
          )}
        </div>
      )}

      {/* TAB 3: CROP CULTIVATION & OBSERVATIONS */}
      {activeTab === 'crops' && (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-extrabold font-editorial text-[#0B1C10]">CROP CULTIVATIONS & OBSERVATIONS</h3>
              <p className="text-xs text-[#536056]">
                Track plant growth, sowing dates, variety, and record AI-assisted field observations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                disabled={!activeCrops.length} onClick={() => {setObsError(""); setShowObservationModal(true);}}
                variant="secondary"
                size="sm"
                icon={<Camera className="w-4 h-4 text-[#2F6B3C]" />}
              >
                Add Observation
              </Button>
              <Button
                onClick={() => {
                  setEditingCrop(null);
                  setShowCropModal(true);
                }}
                variant="lime"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
              >
                Add Crop
              </Button>
            </div>
          </div>

          {activeCrops.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {activeCrops.map((crop) => {
                const matchingField = fields.find((f) => f.id === crop.field_id);
                return (
                  <GlassCard key={crop.id} variant="solid" className="p-6 space-y-4 border border-[#E2E7DA]">
                    <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                      <div>
                        <h4 className="text-lg font-extrabold text-[#0B1C10] font-editorial">{crop.crop_name}</h4>
                        <p className="text-xs text-[#536056]">Variety: {crop.variety || 'Standard'}</p>
                      </div>
                      <Badge variant="success">{crop.status}</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-[#EEF3E8]/80 p-3 rounded-2xl border border-[#E2E7DA]">
                      <div>
                        <span className="text-[#536056] text-[10px] block font-sans">FIELD</span>
                        <strong className="text-[#0B1C10]">{matchingField?.field_name || `Field #${crop.field_id}`}</strong>
                      </div>
                      <div>
                        <span className="text-[#536056] text-[10px] block font-sans">GROWTH STAGE</span>
                        <strong className="text-[#2F6B3C]">{crop.growth_stage || 'Vegetative'}</strong>
                      </div>
                      <div>
                        <span className="text-[#536056] text-[10px] block font-sans">SOWING DATE</span>
                        <strong>{crop.sowing_date || 'N/A'}</strong>
                      </div>
                      <div>
                        <span className="text-[#536056] text-[10px] block font-sans">EXPECTED HARVEST</span>
                        <strong>{crop.expected_harvest_date || 'N/A'}</strong>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E7DA]">
                      <button className="text-sm font-semibold text-green-800" onClick={() => { setEditingCrop(crop); setShowCropModal(true); }}>Edit crop</button>
                      <button
                        onClick={() => window.confirm("Delete this crop planting?") && deleteCrop(crop.id)}
                        className="text-xs text-rose-600 hover:underline font-semibold"
                      >
                        Delete Crop
                      </button>
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          ) : (
            <GlassCard variant="solid" className="p-8 text-center space-y-3">
              <Sprout className="w-10 h-10 text-[#2F6B3C] mx-auto" />
              <h4 className="text-base font-bold text-[#0B1C10]">No Active Crops</h4>
              <p className="text-xs text-[#536056]">Add your active crop plantings to start crop telemetry.</p>
              <Button
                onClick={() => {
                  setEditingCrop(null);
                  setShowCropModal(true);
                }}
                variant="lime"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
              >
                Add Crop
              </Button>
            </GlassCard>
          )}
        </div>
      )}

      {/* TAB 4: SOIL INTELLIGENCE */}
      {activeTab === 'soil' && (
        <div className="space-y-6">
          <div className="border-b border-[#E2E7DA] pb-3">
            <h3 className="text-2xl font-extrabold font-editorial text-[#0B1C10]">SOIL INTELLIGENCE & PROVENANCE</h3>
            <p className="text-xs text-[#536056]">
              Every soil value displays strict provenance: MEASURED (lab test), ESTIMATED (telemetry), or UNKNOWN.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {fields.map((field) => (
              <GlassCard key={field.id} variant="solid" className="p-6 space-y-4 border border-[#E2E7DA]">
                <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                  <h4 className="font-extrabold text-[#0B1C10] font-editorial text-base">{field.field_name}</h4>
                  <Badge variant={field.soil_test_available ? 'success' : 'warning'}>
                    {field.soil_test_available ? 'MEASURED LAB' : 'ESTIMATED'}
                  </Badge>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between items-center p-2 rounded-xl bg-[#EEF3E8] border border-[#E2E7DA]">
                    <span className="text-[#536056]">pH Level</span>
                    <span className="font-mono font-bold text-[#0B1C10]">{field.ph ?? 'UNKNOWN'}</span>
                  </div>
                  <div className="flex justify-between items-center p-2 rounded-xl bg-[#EEF3E8] border border-[#E2E7DA]">
                    <span className="text-[#536056]">Nitrogen (N)</span>
                    <span className="font-mono font-bold text-[#0B1C10]">
                      {field.nitrogen ? `${field.nitrogen} kg/ha` : 'UNKNOWN'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-2 rounded-xl bg-[#EEF3E8] border border-[#E2E7DA]">
                    <span className="text-[#536056]">Phosphorus (P)</span>
                    <span className="font-mono font-bold text-[#0B1C10]">
                      {field.phosphorus ? `${field.phosphorus} kg/ha` : 'UNKNOWN (Test Required)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-2 rounded-xl bg-[#EEF3E8] border border-[#E2E7DA]">
                    <span className="text-[#536056]">Potassium (K)</span>
                    <span className="font-mono font-bold text-[#0B1C10]">
                      {field.potassium ? `${field.potassium} kg/ha` : 'UNKNOWN (Test Required)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-2 rounded-xl bg-[#EEF3E8] border border-[#E2E7DA]">
                    <span className="text-[#536056]">Organic Carbon</span>
                    <span className="font-mono font-bold text-[#0B1C10]">
                      {field.organic_carbon ? `${field.organic_carbon}%` : 'UNKNOWN'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#536056] italic pt-1">
                  Note: Missing P & K values are marked UNKNOWN rather than replaced with fake defaults.
                </p>
              </GlassCard>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: WATER & IRRIGATION */}
      {activeTab === 'water' && (
        <div className="space-y-6">
          <div className="border-b border-[#E2E7DA] pb-3">
            <h3 className="text-2xl font-extrabold font-editorial text-[#0B1C10]">WATER & IRRIGATION INTELLIGENCE</h3>
            <p className="text-xs text-[#536056]">
              3-Hour SWC model persistence benchmarks integrated with Open-Meteo precipitation and ET0 telemetry.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {dashboardData?.irrigation_items && dashboardData.irrigation_items.length > 0 ? (
              dashboardData.irrigation_items.map((item, idx) => (
                <GlassCard key={idx} variant="solid" className="p-6 space-y-4 border border-[#E2E7DA]">
                  <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
                    <div>
                      <h4 className="font-extrabold text-[#0B1C10] font-editorial text-base">{item.crop_name}</h4>
                      <p className="text-xs text-[#536056]">{item.field_name}</p>
                    </div>
                    <Badge variant={item.status === 'MONITOR' ? 'warning' : 'success'}>{item.status}</Badge>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p className="text-[#0B1C10]">
                      <strong>Irrigation Method:</strong> {item.irrigation_method}
                    </p>
                    <p className="text-[#0B1C10]">
                      <strong>Next Recommended Window:</strong> {item.next_window}
                    </p>
                    <div className="p-3 rounded-2xl bg-[#EEF3E8] border border-[#E2E7DA] space-y-1">
                      <span className="text-[10px] font-bold text-[#2F6B3C] uppercase block font-mono">
                        Model Scope & Scientific Provenance
                      </span>
                      <p className="text-[#536056] text-[11px]">{item.model_note}</p>
                    </div>
                  </div>
                </GlassCard>
              ))
            ) : (
              <p className="text-xs text-[#536056] italic">No active irrigation schedules available.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: RISKS & OPPORTUNITIES */}
      {activeTab === 'risks' && dashboardData && (
        <RiskOpportunityCenter
          risks={resolvedRisks}
          opportunities={resolvedOpportunities}
          impactMatrix={resolvedImpactMatrix}
        />
      )}

      {/* TAB 7: ACTION PLAN */}
      {activeTab === 'actions' && dashboardData && (
        <PersonalizedActionPlan
          actions={resolvedActions}
          onCompleteAction={async (actionId: string, status: string) => {
            await completeAction(actionId, status);
          }}
        />
      )}

      {/* TAB 8: SMART ALERTS */}
      {activeTab === 'alerts' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-4">
            <div>
              <h3 className="text-2xl font-extrabold font-editorial text-[#0B1C10]">SMART ALERTS CENTER</h3>
              <p className="text-xs text-[#536056]">
                Traceable, crop-aware alerts generated by deterministic agronomic rules.
              </p>
            </div>
            <Button
              onClick={() => setShowNotifModal(true)}
              variant="lime"
              size="sm"
              icon={<Bell className="w-4 h-4 text-[#0B1C10]" />}
            >
              Notification Preferences
            </Button>
          </div>

          <SmartAlertCenter
            alerts={resolvedAlerts}
            preferences={dashboardData?.notification_preferences}
            onOpenPreferences={() => setShowNotifModal(true)}
          />
        </div>
      )}

      {/* MODAL 1: FARM CREATE / EDIT */}
      {showFarmModal && (
        <FarmModal
          farm={editingFarm}
          defaultLocation={selectedFarmLocation}
          onSave={async (data) => {
            if (!await saveFarm(data)) throw new Error('Check the farm details and try again.');
            setShowFarmModal(false);
          }}
          onClose={() => setShowFarmModal(false)}
        />
      )}

      {/* MODAL 2: FIELD MAP EDITOR (GEODESIC BOUNDARY DRAWING WORKSPACE) */}
      {showFieldModal && owner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-4xl bg-[#FAFBF7] rounded-3xl border border-[#E2E7DA] shadow-2xl p-6 space-y-6 overflow-y-auto max-h-[95vh]">
            <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-4">
              <div>
                <h3 className="text-xl font-extrabold font-editorial text-[#0B1C10]">
                  FIELD MAPPING WORKSPACE
                </h3>
                <p className="text-xs text-[#536056]">
                  Draw exact boundary polygon on map to calculate geodesic area in acres, ha, & m².
                </p>
              </div>
              <button
                onClick={() => setShowFieldModal(false)}
                className="p-1.5 rounded-full hover:bg-black/5 text-[#536056] hover:text-[#0B1C10]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <FieldMapEditor
              initialFieldName={editingField?.field_name || editingField?.name || ''}
              initialAreaValue={editingField?.area_value || editingField?.area_acres || 1.0}
              initialAreaUnit={editingField?.area_unit || 'acre'}
              initialLat={editingField?.centroid_lat ?? editingField?.latitude ?? owner.latitude ?? selectedFarmLocation?.latitude}
              initialLng={editingField?.centroid_lng ?? editingField?.longitude ?? owner.longitude ?? selectedFarmLocation?.longitude}
              initialBoundary={editingField?.boundary_geojson || null}
              farmId={owner.id}
              onSave={async (fieldData: any) => {
                const saved = await saveField({
                  ...fieldData,
                  ...(editingField?.id ? { id: editingField.id } : {}),
                });
                if (saved) setShowFieldModal(false);
              }}
              onCancel={() => setShowFieldModal(false)}
            />
          </div>
        </div>
      )}

      {/* MODAL 3: CROP ADD / EDIT */}
      {showCropModal && !fields.length && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50"><div className="rounded-xl bg-white p-6"><p className="mb-4">Map a field before adding crops.</p><Button onClick={() => {setShowCropModal(false); setActiveTab("farms");}}>Go to farms</Button></div></div>}
      {showCropModal && fields.length > 0 && (
        <CropModal
          crop={editingCrop}
          fields={fields}
          onSave={async (data) => {
            if (!await saveCrop(data)) throw new Error('Check the crop details and try again.');
            setShowCropModal(false);
          }}
          onClose={() => setShowCropModal(false)}
        />
      )}

      {/* MODAL 4: PLANT OBSERVATION WITH DISEASE CV AI */}
      {showObservationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl bg-[#0B1C10] text-[#FAFBF7] rounded-3xl border border-white/15 shadow-2xl p-6 space-y-6 overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#D4E768]" />
                <h3 className="text-xl font-extrabold font-editorial text-white">Record Plant Observation</h3>
              </div>
              <button
                onClick={() => setShowObservationModal(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {obsError && <p role="alert">{obsError}</p>}
            <form onSubmit={handleSaveObservationSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-white/70 mb-1 font-bold">Select Field</label>
                  <select
                    value={obsFieldId}
                    onChange={(e) => {setObsCropId(""); setObsFieldId(Number(e.target.value) || "");}}
                    className="w-full px-3 py-2 rounded-xl bg-black/40 text-white border border-white/15"
                    required
                  >
                    <option value="">-- Choose Field --</option>
                    {fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.field_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-white/70 mb-1 font-bold">Select Active Crop</label>
                  <select
                    value={obsCropId}
                    onChange={(e) => setObsCropId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 rounded-xl bg-black/40 text-white border border-white/15"
                    required
                  >
                    <option value="">-- Choose Crop --</option>
                    {activeCrops.filter(c => c.field_id === obsFieldId).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.crop_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-white/70 mb-1 font-bold">Observation Type</label>
                <select
                  value={obsType}
                  onChange={(e) => setObsType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 text-white border border-white/15"
                >
                  <option value="DISEASE_CHECK">Disease Check / AI Scan</option>
                  <option value="PEST_CHECK">Pest Observation</option>
                  <option value="GROWTH_NOTE">Growth Stage Note</option>
                </select>
              </div>

              <div>
                <label className="block text-white/70 mb-1 font-bold">Plant / Leaf Image (Optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleObservationImageChange}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 text-white border border-white/15 file:mr-3 file:py-1 file:px-3 file:rounded-xl file:bg-[#D4E768] file:text-[#0B1C10] file:font-bold"
                />
              </div>

              {obsImagePreview && (
                <div className="space-y-3 p-3 rounded-2xl bg-white/5 border border-white/10">
                  <img src={obsImagePreview} alt="Leaf Observation" className="h-40 object-cover rounded-xl mx-auto" />
                  <Button
                    type="button"
                    onClick={handleRunDiseaseAiOnObservation}
                    variant="lime"
                    size="sm"
                    className="w-full"
                    disabled={obsAnalyzing}
                    icon={<Bug className="w-4 h-4" />}
                  >
                    {obsAnalyzing ? 'Analyzing with AI Model...' : 'Run Disease AI Check'}
                  </Button>
                </div>
              )}

              {obsAiResult && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 space-y-1">
                  <p className="font-bold">AI Disease Classification:</p>
                  <p>Prediction: {obsAiResult.disease_name || obsAiResult.prediction}</p>
                  <p>Confidence: {((obsAiResult.confidence || 0) * 100).toFixed(1)}%</p>
                </div>
              )}

              <div>
                <label className="block text-white/70 mb-1 font-bold">Observation Notes</label>
                <textarea
                  rows={3}
                  value={obsNotes}
                  onChange={(e) => setObsNotes(e.target.value)}
                  placeholder="Record symptoms, leaf spots, or growth notes..."
                  className="w-full px-3 py-2 rounded-xl bg-black/40 text-white border border-white/15"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <Button onClick={() => setShowObservationModal(false)} type="button" variant="secondary" size="sm">
                  Cancel
                </Button>
                <Button type="submit" variant="lime" size="sm">
                  Save Observation
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: NOTIFICATION PREFERENCES MODAL */}
      <NotificationPreferencesModal
        isOpen={showNotifModal}
        preferences={dashboardData?.notification_preferences}
        onSave={saveNotificationPreferences}
        onClose={() => setShowNotifModal(false)}
      />

      {/* MODAL 6: EDIT FARMER PROFILE MODAL */}
      <EditProfileModal
        isOpen={showEditProfileModal}
        farmer={farmer}
        userEmail={user?.email}
        onSave={async data => {await saveProfile(data); setNotice('Profile saved.');}}
        onClose={() => setShowEditProfileModal(false)}
      />

      {/* MODAL 7: FARM SELECTOR MODAL */}
      <FarmSelectorModal
        isOpen={showFarmSelectorModal}
        onClose={() => setShowFarmSelectorModal(false)}
        onOpenAddFarm={() => {
          setEditingFarm(null);
          setShowFarmModal(true);
        }}
      />

    </div>
  );
};

// Helper FarmModal Component
const FarmModal: React.FC<{
  farm?: any;
  defaultLocation?: { latitude: number; longitude: number; displayName: string } | null;
  onSave: (data: any) => Promise<void>;
  onClose: () => void;
}> = ({ farm, defaultLocation, onSave, onClose }) => {
  const { selectedFarmLocation } = useLocationContext();
  const [name, setName] = useState(farm?.farm_name || '');
  const [locationName, setLocationName] = useState(farm?.location_name || defaultLocation?.displayName || '');
  const [latitude, setLatitude] = useState<string>(
    farm?.latitude !== undefined ? String(farm.latitude) : defaultLocation?.latitude !== undefined ? String(defaultLocation.latitude) : ''
  );
  const [longitude, setLongitude] = useState<string>(
    farm?.longitude !== undefined ? String(farm.longitude) : defaultLocation?.longitude !== undefined ? String(defaultLocation.longitude) : ''
  );
  const [areaVal, setAreaVal] = useState(farm?.area_value || '');
  const [areaUnit, setAreaUnit] = useState(farm?.area_unit || 'acre');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);

  const handleLocationInput = async (val: string) => {
    setLocationName(val);
    if (val.trim().length >= 3) {
      try {
        const res = await locationService.searchLocations(val);
        setSuggestions(res.slice(0, 4));
      } catch {
        setSuggestions([]);
      }
    } else {
      setSuggestions([]);
    }
  };

  const handlePickSuggestion = async (item: any) => {
    setSuggestions([]);
    try {
      const full = await locationService.retrieveLocation(item);
      setLocationName(full.displayName);
      setLatitude(String(full.latitude));
      setLongitude(String(full.longitude));
    } catch {
      setLocationName(item.displayName);
      if (typeof item.latitude === 'number' && typeof item.longitude === 'number') {
        setLatitude(String(item.latitude));
        setLongitude(String(item.longitude));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      let latNum = parseFloat(latitude);
      let lonNum = parseFloat(longitude);

      if ((Number.isNaN(latNum) || Number.isNaN(lonNum)) && locationName.trim().length >= 2) {
        const matches = await locationService.searchLocations(locationName.trim());
        if (matches.length > 0) {
          const resolved = await locationService.retrieveLocation(matches[0]);
          latNum = resolved.latitude;
          lonNum = resolved.longitude;
        }
      }

      if (Number.isNaN(latNum) || Number.isNaN(lonNum)) {
        setFormError('Please select a farm location from search suggestions or enter valid coordinates.');
        setIsSubmitting(false);
        return;
      }

      await onSave({
        id: farm?.id,
        farm_name: name.trim(),
        location_name: locationName.trim(),
        latitude: latNum,
        longitude: lonNum,
        area_value: Number(areaVal) || 0,
        area_unit: areaUnit,
      });
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save changes.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="max-h-[90dvh] overflow-auto w-full max-w-md bg-[#FAFBF7] rounded-3xl border border-[#E2E7DA] shadow-2xl p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
          <h3 className="text-xl font-extrabold font-editorial text-[#0B1C10]">
            {farm ? 'Edit Farm' : 'Add New Farm'}
          </h3>
          <button onClick={onClose} className="p-1.5 text-[#536056] hover:text-[#0B1C10]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <p role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-800 text-xs font-semibold">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Farm Name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Green Valley Farm" />
          <div className="relative">
            <Input
              label="Farm Location Name"
              value={locationName}
              onChange={(e) => handleLocationInput(e.target.value)}
              required
              placeholder="e.g. Sahid Matangini, Purba Medinipur"
            />
            {suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white border border-[#E2E7DA] rounded-xl shadow-lg z-20 max-h-44 overflow-y-auto">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handlePickSuggestion(s)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-[#EEF3E8] border-b border-[#E2E7DA]/50 last:border-b-0"
                  >
                    <span className="font-bold text-[#0B1C10] block">{s.primaryName}</span>
                    {s.secondaryName && <span className="text-[11px] text-[#536056]">{s.secondaryName}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Latitude" type="number" min={-90} max={90} step="any" required value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="22.5726" />
            <Input label="Longitude" type="number" min={-180} max={180} step="any" required value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="88.3639" />
            {selectedFarmLocation && (
              <button
                type="button"
                className="col-span-2 text-left text-sm font-semibold text-green-800"
                onClick={() => {
                  setLatitude(String(selectedFarmLocation.latitude));
                  setLongitude(String(selectedFarmLocation.longitude));
                  setLocationName(selectedFarmLocation.displayName || '');
                }}
              >
                Use selected location ({selectedFarmLocation.displayName || 'map'})
              </button>
            )}
            <Input min="0.000001" label="Total Area" type="number" step="any" value={areaVal} onChange={(e) => setAreaVal(e.target.value)} required placeholder="5.0" />
            <Select label="Unit" value={areaUnit} onChange={(e) => setAreaUnit(e.target.value)} options={[
              { value: 'acre', label: 'Acres' },
              { value: 'hectare', label: 'Hectares' },
              { value: 'bigha', label: 'Bigha' },
              { value: 'm2', label: 'm²' },
            ]} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E7DA]">
            <Button onClick={onClose} type="button" variant="secondary" size="sm">Cancel</Button>
            <Button type="submit" variant="lime" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Farm'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Helper CropModal Component
const CropModal: React.FC<{
  crop?: any;
  fields: any[];
  onSave: (data: any) => Promise<void>;
  onClose: () => void;
}> = ({ crop, fields, onSave, onClose }) => {
  const [fieldId, setFieldId] = useState(crop?.field_id || (fields[0] ? fields[0].id : ''));
  const [cropName, setCropName] = useState(crop?.crop_name || 'Rice');
  const [variety, setVariety] = useState(crop?.variety || '');
  const [sowingDate, setSowingDate] = useState(crop?.sowing_date || new Date().toISOString().split('T')[0]);
  const [growthStage, setGrowthStage] = useState(crop?.growth_stage || 'Vegetative');
  const [failure, setFailure] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldId) return;
    setIsSubmitting(true);
    try {
      await onSave({
        id: crop?.id,
        field_id: Number(fieldId),
        crop_name: cropName,
        variety,
        sowing_date: sowingDate,
        growth_stage: growthStage,
        status: crop?.status || 'ACTIVE',
      });
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div className="max-h-[90dvh] overflow-auto w-full max-w-md bg-[#FAFBF7] rounded-3xl border border-[#E2E7DA] shadow-2xl p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E2E7DA] pb-3">
          <h3 className="text-xl font-extrabold font-editorial text-[#0B1C10]">
            {crop ? 'Edit Crop' : 'Add Crop Planting'}
          </h3>
          <button onClick={onClose} className="p-1.5 text-[#536056] hover:text-[#0B1C10]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {failure && <p role="alert" className="text-sm text-red-700">{failure}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Assigned Field"
            disabled={!!crop} value={fieldId}
            onChange={(e) => setFieldId(e.target.value)}
            options={fields.map((f) => ({ value: f.id, label: `${f.field_name} (${f.area_value} ${f.area_unit})` }))}
          />
          <Input label="Crop Name" value={cropName} onChange={(e) => setCropName(e.target.value)} required placeholder="e.g. Rice, Potato, Wheat" />
          <Input label="Variety (Optional)" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="e.g. Swarna, Jyoti" />
          <Input label="Sowing Date" type="date" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} required />
          <Select
            label="Growth Stage"
            value={growthStage}
            onChange={(e) => setGrowthStage(e.target.value)}
            options={[
              { value: 'Sowing / Seedling', label: 'Sowing / Seedling' },
              { value: 'Vegetative', label: 'Vegetative' },
              { value: 'Flowering', label: 'Flowering' },
              { value: 'Fruiting / Grain Fill', label: 'Fruiting / Grain Fill' },
              { value: 'Maturity / Harvest', label: 'Maturity / Harvest' },
            ]}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E7DA]">
            <Button onClick={onClose} type="button" variant="secondary" size="sm">Cancel</Button>
            <Button type="submit" variant="lime" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Crop'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
