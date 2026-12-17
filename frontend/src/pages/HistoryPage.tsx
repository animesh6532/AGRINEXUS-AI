import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { AgriculturalPageHero } from '../components/design/AgriculturalPageHero';

export function HistoryPage() {
  const [events, setEvents] = useState<Awaited<ReturnType<typeof api.getHistory>>>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.getHistory().then(rows => { if (active) setEvents(rows); })
      .catch(err => { if (active) setError(err.message || 'Could not load activity.'); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <div className="space-y-6">
      <AgriculturalPageHero category="Activity" title="Analysis history"
        description="Your last 100 saved results, starting with the most recent." imageSrc="/images/hero-farmland.webp"/>
      <section className="rounded-2xl border border-agri-200 bg-white px-6 py-3">
        {error ? <div role="alert" className="py-4">{error}
          <button className="ml-4 text-agri-700 underline" onClick={() => { setError(''); setAttempt(n => n+1); }}>Retry</button>
        </div> : !events ? <p role="status" className="py-4">Loading history…</p> :
          events.length === 0 ? <p className="py-6">No saved analyses yet. <Link className="text-agri-700 underline" to="/dashboard">Explore field tools</Link></p> :
            <ol className="divide-y divide-agri-200">
              {events.map(item => (
                <li key={item.id} className="flex flex-wrap justify-between gap-3 py-5">
                  <div><h2 className="font-semibold">{item.title}</h2><p className="mt-1 text-sm">{item.description}</p></div>
                  <time className="text-sm text-[#536056]" dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
                </li>
              ))}
            </ol>}
      </section>
    </div>
  );
}
