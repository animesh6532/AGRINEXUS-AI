import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { api } from '../services/api';

export function ForgotPasswordPage() {
  const token = new URLSearchParams(useLocation().hash.slice(1)).get('token');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.recoverAccount(token ? { token, password: value } : { email: value.trim() });
      setValue('');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery is unavailable. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <section className="w-full max-w-md rounded-2xl border border-agri-200 bg-white p-8 space-y-6">
        <Link to="/" className="font-semibold text-agri-700">AgriNexus</Link>
        <h1 className="text-3xl font-semibold tracking-tight">{token ? 'Choose a new password' : 'Reset your password'}</h1>
        {done ? (
          <p role="status">{token ? 'Your password has changed. Sign in with your new password.' :
            'If an account exists for this email, look for a reset link in your inbox. It expires in 15 minutes.'}</p>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <Input label={token ? 'New password' : 'Account email'} type={token ? 'password' : 'email'}
              autoComplete={token ? 'new-password' : 'email'} required minLength={token ? 6 : undefined}
              maxLength={token ? 256 : 254} value={value} onChange={e => setValue(e.target.value)} />
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button type="submit" variant="lime" isLoading={busy}>{token ? 'Save password' : 'Request reset link'}</Button>
          </form>
        )}
        <Link className="block text-sm text-agri-700 font-semibold" to="/login">Back to sign in</Link>
      </section>
    </main>
  );
}
