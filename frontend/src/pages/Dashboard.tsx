import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Camera, MapPin, CalendarDays, CloudSun, ChartNoAxesCombined, type LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFarmerProfile } from '../context/FarmerProfileContext';
import { useGreeting } from '../utils/greeting';
import { useLocationContext } from '../context/LocationContext';
import { api } from '../services/api';
import { sections } from '../components/layout/navigation';

function Snapshot({title, to, icon: Icon, children}: {title: string; to: string; icon: LucideIcon; children: ReactNode}) {
  return (
    <Link to={to} className="rounded-2xl border border-[#dfe6dc] bg-white p-6 hover:border-agri-400 transition-colors">
      <h2 className="flex items-center gap-3 font-semibold mb-5"><Icon size={21} className="text-agri-600"/>{title}<ArrowUpRight size={17} className="ml-auto"/></h2>
      <div className="text-sm text-[#536056] leading-6">{children}</div>
    </Link>
  );
}

function useSnapshot<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{value?: T}>();
  useEffect(() => {
    let current = true;
    load().then(value => { if (current) setResult({value}); })
      .catch(() => { if (current) setResult({}); });
    return () => { current = false; };
  }, [load]);
  return result;
}

const loadCalendar = () => api.getCropCalendarCatalogue();

function CalendarSummary() {
  const result = useSnapshot(loadCalendar);
  const data = result?.value;
  const crops = Array.isArray(data) ? data : data?.crops;
  return (
    <Snapshot title="Crop calendar" to="/crop-calendar" icon={CalendarDays}>
      {crops?.length ? crops.slice(0,3).map(c => (
        <div key={c.crop} className="flex justify-between gap-2 capitalize"><strong className="font-medium text-agri-900">{c.crop}</strong>{c.seasons?.[0]}</div>
      )) : result ? 'Open the calendar to plan your season.' : 'Loading crops…'}
    </Snapshot>
  );
}

function LocalSummary() {
  const { location } = useLocationContext();
  const { latitude, longitude, state } = location ?? {};
  const getWeather = useCallback(() => latitude == null || longitude == null ? Promise.resolve(null) : api.getWeatherCurrent(latitude,longitude), [latitude,longitude]);
  const getPrice = useCallback(() => latitude == null ? Promise.resolve(null) : api.getMarketCurrent('Paddy(Common)',state), [latitude,state]);
  const forecast = useSnapshot(getWeather);
  const price = useSnapshot(getPrice);
  const weather = forecast?.value;
  const market = price?.value;
  return (
    <>
      <Snapshot title="Weather" to="/weather" icon={CloudSun}>
        {weather ? <>
          <strong className="block text-3xl tracking-tight text-agri-900 mb-2">{weather.temperature}°C</strong>
          {weather.relative_humidity}% humidity · {weather.precipitation} mm rain · {weather.wind_speed} km/h wind
        </> : !location ? 'Set a location for local weather.' : forecast ? 'Weather unavailable.' : 'Loading weather…'}
      </Snapshot>
      <Snapshot title="Market price" to="/market" icon={ChartNoAxesCombined}>
        {market?.modal_price != null ? <>
          <strong className="block text-3xl tracking-tight text-agri-900 mb-2">₹{market.modal_price} <small className="font-normal text-sm">/ quintal</small></strong>
          {market.commodity} · {market.state}
          <div>₹{market.min_price} – ₹{market.max_price}</div>
        </> : !location ? 'Set a location for regional prices.' : price ? 'No current paddy price available.' : 'Loading prices…'}
      </Snapshot>
    </>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const { farmer } = useFarmerProfile();
  const { fullGreeting } = useGreeting(farmer, user);
  const { location, openPicker } = useLocationContext();
  return (
    <div className="space-y-7">
      <section className="relative isolate rounded-2xl overflow-hidden bg-[#123522] text-white p-6 sm:p-9">
        <img src="/images/hero-farmland.webp" alt="" className="absolute inset-0 -z-20 size-full object-cover"/>
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#0c2719]/95 via-[#112a17]/75 to-[#142d16]/20"/>
        <p className="text-sm text-white/85">{new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</p>
        <h1 className="mt-2 text-3xl sm:text-4xl tracking-tight font-semibold break-words">{fullGreeting}</h1>
        <div className="mt-6 flex gap-4 flex-wrap items-center text-sm font-semibold">
          <Link to="/live" className="rounded-full bg-[#d4e768] text-agri-900 px-5 py-3 flex items-center gap-2"><Camera size={18}/>Open camera</Link>
          <button className="flex gap-2 items-center min-w-0 py-2" onClick={() => openPicker()}><MapPin size={17} className="shrink-0"/><span className="truncate">{location?.displayName || 'Set farm location'}</span></button>
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-3">
        <LocalSummary key={JSON.stringify([location?.latitude,location?.longitude,location?.state])}/>
        <CalendarSummary/>
      </div>
      <section>
        <h2 className="text-xl font-semibold tracking-tight mb-4">Field tools</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {sections.find(group => group.title === 'Field tools')?.items.map(([path, name, Icon]) => (
            <Link key={path} to={path} className="flex items-center gap-3 rounded-xl bg-white border border-[#dfe6dc] p-4 text-sm font-semibold hover:border-agri-400">
              <span className="p-2.5 rounded-xl bg-agri-100 text-agri-700"><Icon size={20}/></span>{name}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
