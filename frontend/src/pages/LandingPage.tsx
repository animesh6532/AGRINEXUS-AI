import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TransparencySection } from '../components/landing/TransparencySection';

const tools = [
  ['Crop planning', 'crop-intelligence', 'Find crops that suit your soil, climate and planting season.', '/crop'],
  ['Plant health', 'plant-health', 'Check a leaf photo for signs of disease or inspect plants with your camera.', '/disease'],
  ['Water & soil', 'irrigation', 'Track moisture and plan when to water your fields.', '/irrigation'],
  ['Weather & markets', 'market-intelligence', 'Check local forecasts and compare mandi prices before harvest.', '/market'],
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const destination = isAuthenticated ? '/dashboard' : '/signup';
  return (
    <div className="bg-[#f9faf5] text-[#142f21]">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-[5%] py-5">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <Sprout size={29} strokeWidth={2.2} /> AgriNexus
        </Link>
        <nav className="hidden md:flex gap-9 text-sm font-medium">
          <a href="#tools">Farm tools</a>
          <a href="#guide">How it works</a>
          <a href="#transparency">Model limits</a>
        </nav>
        <Link to={isAuthenticated ? '/dashboard' : '/login'} className="inline-flex items-center gap-2 rounded-full border border-[#a9b7a7] px-5 py-2.5 text-sm font-semibold hover:bg-white">
          {isAuthenticated ? 'Dashboard' : 'Sign in'} <ArrowUpRight size={16}/>
        </Link>
      </header>
      <main>
        <section className="relative isolate mx-auto flex min-h-[clamp(490px,69svh,760px)] max-w-[1680px] items-center overflow-hidden bg-[#123522] text-white">
          <img src="/images/hero-farmland.webp" alt="" fetchPriority="high" className="absolute inset-0 -z-20 size-full object-cover"/>
          <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#081e12]/95 via-[#112a17]/65 to-[#142d16]/10"/>
          <div className="w-full max-w-[1440px] mx-auto px-[5%] py-16">
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[.18em] text-[#e0f395]"><span className="w-9 h-px bg-current"/>AI for agriculture</p>
            <h1 className="my-6 font-serif text-[clamp(3rem,6.4vw,6.8rem)] leading-[1.02] tracking-[-.045em]">Know your fields.<br/><em className="text-[#e2f493]">Plan your season.</em></h1>
            <p className="max-w-md text-base sm:text-lg leading-relaxed text-white/90">Choose crops, spot plant disease and plan irrigation with guidance tailored to your farm.</p>
            <Link to={destination} className="mt-9 inline-flex items-center gap-6 rounded-full bg-[#d4e768] px-6 py-4 text-sm font-bold text-[#152d1c] hover:bg-[#e5f593]">
              {isAuthenticated ? 'Open dashboard' : 'Get started'} <ArrowRight size={18}/>
            </Link>
          </div>
        </section>
        <section id="tools" className="mx-auto max-w-[1440px] px-[5%] py-16 lg:py-24">
          <h2 className="font-serif text-4xl sm:text-5xl tracking-tight">Tools for your farm</h2>
          <div className="mt-9 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {tools.map(([title, image, copy, path]) => (
              <Link key={path} to={path} className="group">
                <img alt="" loading="lazy" src={'/images/' + image + '.webp'} className="aspect-[4/3] w-full rounded-2xl object-cover"/>
                <h3 className="mt-5 flex items-center justify-between text-lg font-semibold tracking-tight">{title}<ArrowUpRight size={18} className="group-hover:text-green-700"/></h3>
                <p className="mt-2 text-sm leading-6 text-[#516355]">{copy}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="guide" className="bg-[#edf1e7]">
          <div className="mx-auto max-w-[1440px] px-[5%] py-16 grid gap-10 md:grid-cols-2 items-center">
            <h2 className="font-serif text-4xl sm:text-5xl tracking-tight">How it works</h2>
            <ol className="divide-y divide-[#cfdbcc]">
              {['Set your farm location.', 'Add field details or upload a leaf photo.', 'Review suggestions and plan your next step.'].map((step,i) =>
                <li key={step} className="flex items-center gap-6 py-5 font-medium"><span className="font-serif text-2xl text-[#55785c]">0{i+1}</span>{step}</li>)}
            </ol>
          </div>
        </section>
        <TransparencySection />
      </main>
      <footer className="flex flex-wrap gap-5 px-[5%] py-9 text-sm">
        <strong>AgriNexus AI</strong><a href="#tools">Farm tools</a><Link to={destination}>Dashboard</Link><Link to="/login">Sign in</Link>
      </footer>
    </div>
  );
}
