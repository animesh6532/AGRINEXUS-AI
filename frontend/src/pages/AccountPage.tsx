import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ChevronDown, Eye, EyeOff, LoaderCircle, MapPin, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { LocationPicker } from '../components/location/LocationPicker';
import { destinations } from '../components/layout/navigation';
import { ApiClientError } from '../services/api';

type Mode = 'login' | 'signup';
type Field = 'name' | 'email' | 'password' | 'confirm';
type Errors = Partial<Record<Field | 'form', string>>;

const fieldStyle = 'block w-full min-h-12 rounded-xl border border-[#cbd6cd] bg-white px-4 py-3 text-base text-[#142f21] placeholder:text-[#77847b] focus:border-agri-600 focus:ring-2 focus:ring-agri-600/15 focus:outline-none aria-invalid:border-red-600';
const linkStyle = 'font-semibold text-[#29613e] hover:underline underline-offset-4';

function PasswordField({ confirm = false, signup, error }: {confirm?: boolean; signup: boolean; error?: string}) {
  const [visible, setVisible] = useState(false);
  const name = confirm ? 'confirm' : 'password';
  const label = confirm ? 'Confirm password' : 'Password';
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={name} className="font-medium">{label}</label>
        {!signup && <Link to="/forgot-password" className={linkStyle}>Forgot password?</Link>}
      </div>
      <div className="relative">
        <input id={name} name={name} type={visible ? 'text' : 'password'} required
          autoComplete={signup ? 'new-password' : 'current-password'}
          minLength={signup ? 6 : undefined} maxLength={signup ? 256 : undefined}
          aria-invalid={!!error} aria-describedby={error ? name + '-error' : signup && !confirm ? 'password-hint' : undefined}
          className={fieldStyle + ' pr-14'} />
        <button type="button" onClick={() => setVisible(value => !value)}
          aria-label={(visible ? 'Hide ' : 'Show ') + (confirm ? 'password confirmation' : 'password')}
          className="absolute right-1 top-1/2 -translate-y-1/2 size-11 grid place-items-center rounded-lg text-[#52665a] hover:bg-agri-100">
          {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
        </button>
      </div>
      {error ? <p id={name + '-error'} className="text-red-700">{error}</p> :
        signup && !confirm && <p id="password-hint" className="text-xs text-[#58695e]">Use at least 6 characters.</p>}
    </div>
  );
}

function FarmDetails() {
  const { location, openPicker, clearLocation } = useLocationContext();
  return (
    <details className="group border-y border-[#dce5da]">
      <summary className="flex list-none items-center gap-2 py-4 font-medium">
        Farm details <span className="font-normal text-[#5c7061]">(optional)</span>
        <ChevronDown className="ml-auto group-open:rotate-180" size={17}/>
      </summary>
      <div className="space-y-4 pb-5">
        <div className="flex gap-3 items-center">
          <button type="button" onClick={openPicker} className="min-w-0 flex flex-1 items-center gap-2 rounded-xl border border-[#cbd6cd] p-3 text-left">
            <MapPin size={18} className="shrink-0"/><span className="truncate">{location?.displayName || 'Choose farm location'}</span>
          </button>
          {location && <button className={linkStyle} type="button" onClick={clearLocation}>Clear</button>}
        </div>
        <label className="block font-medium" htmlFor="crop">Primary crop</label>
        <input name="crop" id="crop" list="crop-options" placeholder="For example, rice" maxLength={100} className={fieldStyle + ' -mt-2'}/>
        <datalist id="crop-options">{['Rice','Wheat','Maize','Cotton','Sugarcane'].map(value => <option key={value} value={value}/>)}</datalist>
      </div>
    </details>
  );
}

export function AccountPage({ mode }: {mode: Mode}) {
  const signup = mode === 'signup';
  const { login, signup: register, isAuthenticated } = useAuth();
  const { location } = useLocationContext();
  const { state } = useLocation();
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const target = state?.from;
  const from = destinations.some(([path]) => path === target?.pathname)
    ? { pathname: target.pathname, search: target.search, hash: target.hash }
    : undefined;
  if (isAuthenticated) return <Navigate replace to={from ?? '/dashboard'}/>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) ?? '');
    const name = get('name').trim();
    const email = get('email').trim();
    const password = get('password');
    const invalid: Errors = {};
    if (signup && name.length < 2) invalid.name = 'Enter at least two characters for your name.';
    if (!email || !form.querySelector<HTMLInputElement>('#email')?.validity.valid) invalid.email = 'Enter a valid email address.';
    if (!password) invalid.password = 'Enter your password.';
    else if (signup && password.length < 6) invalid.password = 'Use at least 6 characters.';
    if (signup && !get('confirm')) invalid.confirm = 'Confirm your password.';
    else if (signup && get('confirm') !== password) invalid.confirm = 'Passwords do not match.';
    const first = Object.keys(invalid)[0];
    setErrors(invalid);
    if (first) {
      form.querySelector<HTMLInputElement>('#' + first)?.focus();
      return;
    }
    setBusy(true);
    try {
      if (signup) {
        await register({name, email, password, primaryCrop: get('crop').trim() || undefined, location: location?.displayName});
      } else {
        await login(email, password, data.has('remember'));
      }
    } catch (error) {
      if (error instanceof ApiClientError && error.statusCode === 422) {
        const fields: Errors = {};
        for (const item of Array.isArray(error.details) ? error.details : []) {
          const key = item.loc?.at(-1);
          if (key === 'email') fields.email = 'Check the email address and its domain.';
          if (key === 'full_name') fields.name = 'Enter a valid name.';
          if (key === 'password') fields.password = 'Use a password with 6 to 256 characters.';
        }
        setErrors(Object.keys(fields).length ? fields : {form: 'Check your details and try again.'});
      } else if (error instanceof ApiClientError && error.statusCode < 500) {
        setErrors({form: error.message});
      } else {
        setErrors({form: 'We couldn’t complete your request. Check your connection and try again.'});
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#fafbf7] text-[#142f21] lg:grid lg:grid-cols-2 lg:p-5">
      <aside className="hidden lg:block sticky top-5 h-[calc(100dvh-2.5rem)] rounded-3xl overflow-hidden bg-[#173b27]">
        <img className="absolute inset-0 size-full object-cover" src={signup ? '/images/crop-intelligence.webp' : '/images/hero-farmland.webp'} alt=""/>
        <div className="absolute inset-0 bg-linear-to-t from-[#092515]/90 via-transparent to-transparent"/>
        <div className="absolute inset-x-0 bottom-0 p-[8%] text-white">
          <p className="font-serif text-[clamp(2.5rem,4.2vw,5rem)] tracking-[-.04em] leading-[1.05]">
            {signup ? 'Plan your season.' : 'Know your fields.'}<br/>
            <em className="text-[#e2f493]">{signup ? 'Start with your soil.' : 'Grow with insight.'}</em>
          </p>
        </div>
      </aside>
      <section className="flex min-h-dvh lg:min-h-[calc(100dvh-2.5rem)] lg:py-4 flex-col justify-center px-5 py-9 sm:px-10">
        <div className="mx-auto w-full max-w-[420px]">
          <Link to="/" className="inline-flex items-center gap-2 text-xl font-bold tracking-tight"><Sprout size={29}/>AgriNexus</Link>
          <h1 className="mt-8 text-3xl sm:text-4xl font-semibold tracking-tight">{signup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-2 text-[#596b5f]">{signup ? 'Set up your farm workspace.' : 'Sign in to your farm workspace.'}</p>
          <form noValidate onSubmit={submit} aria-busy={busy} onChange={event => {
            if (!(event.target instanceof HTMLInputElement)) return;
            const key = event.target.name;
            setErrors(previous => ({ ...previous, form: undefined, [key]: undefined,
              ...(key === 'password' ? {confirm: undefined} : {}) }));
          }} className="mt-7 text-sm">
            <fieldset disabled={busy} className="min-w-0 space-y-5">
              {signup && <div className="space-y-1.5">
                <label htmlFor="name" className="block font-medium">Full name</label>
                <input autoComplete="name" name="name" id="name" required maxLength={150} className={fieldStyle}
                  aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined}/>
                {errors.name && <p id="name-error" className="text-red-700">{errors.name}</p>}
              </div>}
              <div className="space-y-1.5">
                <label htmlFor="email" className="block font-medium">Email address</label>
                <input autoComplete="username" autoCapitalize="none" spellCheck={false} name="email" id="email" required type="email"
                  placeholder="you@example.com" className={fieldStyle} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined}/>
                {errors.email && <p id="email-error" className="text-red-700">{errors.email}</p>}
              </div>
              <div className={signup ? 'grid gap-5 sm:grid-cols-2 sm:gap-4' : undefined}>
                <PasswordField signup={signup} error={errors.password}/>
                {signup && <PasswordField signup confirm error={errors.confirm}/>}
              </div>
              {signup ? <FarmDetails/> : <label className="flex gap-2.5 items-center cursor-pointer">
                <input type="checkbox" name="remember" className="size-4 accent-[#245337]"/>Keep me signed in
              </label>}
              {errors.form && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{errors.form}</p>}
              <button type="submit" className="w-full min-h-12 flex justify-center items-center gap-3 rounded-xl bg-[#16452d] text-white font-semibold hover:bg-[#24613f] disabled:opacity-65">
                {busy ? <><LoaderCircle size={18} className="animate-spin"/>{signup ? 'Creating account…' : 'Signing in…'}</> :
                  <>{signup ? 'Create account' : 'Sign in'}<ArrowRight size={18}/></>}
              </button>
            </fieldset>
          </form>
          <p className="mt-6 text-center text-sm text-[#536556]">
            {signup ? 'Already have an account?' : 'New to AgriNexus?'}{' '}
            <Link to={signup ? '/login' : '/signup'} state={{from}} className={linkStyle}>{signup ? 'Sign in' : 'Create an account'}</Link>
          </p>
        </div>
      </section>
      {signup && <LocationPicker/>}
    </main>
  );
}
