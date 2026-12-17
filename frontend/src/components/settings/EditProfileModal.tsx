import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/Button';
import type { FarmerProfile } from '../../types/farmer';

export const languageLabels: Record<string, string> = {
  en: 'English', bn: 'Bengali', hi: 'Hindi', te: 'Telugu', ta: 'Tamil', mr: 'Marathi', pa: 'Punjabi',
};

interface EditProfileModalProps {
  isOpen: boolean;
  farmer: FarmerProfile | null;
  userEmail?: string;
  onSave: (data: Partial<FarmerProfile>) => Promise<void>;
  onClose: () => void;
}

export function EditProfileModal(props: EditProfileModalProps) {
  return props.isOpen && props.farmer ? <ProfileForm {...props} farmer={props.farmer} /> : null;
}

function ProfileForm({ farmer, userEmail, onSave, onClose }: EditProfileModalProps & {farmer: FarmerProfile}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    if (value('full_name').length < 2) return setError('Enter at least two characters for your name.');
    setSaving(true);
    setError('');
    try {
      await onSave({
        full_name: value('full_name'), phone: value('phone'), location: value('location'),
        primary_crop: value('primary_crop'), preferred_language: value('preferred_language'),
        preferred_units: value('preferred_units'), timezone: value('timezone'),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save. Please try again.');
      setSaving(false);
    }
  };

  const input = 'mt-1.5 block w-full rounded-xl border border-[#cbd6c9] bg-white px-3 py-2.5 font-normal focus:outline-green-700';
  const choice = (name: string, label: string, current: string, options: Record<string,string>) => (
    <label>{label}
      <select name={name} defaultValue={current} className={input}>
        {!options[current] && <option value={current}>{current}</option>}
        {Object.entries(options).map(([key,text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
  );
  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={e => {e.preventDefault(); if (!saving) onClose();}}
      className="m-auto max-h-[90dvh] w-[min(92vw,36rem)] overflow-auto rounded-2xl bg-white p-5 text-[#193420] shadow-xl backdrop:bg-black/50 sm:p-8">
      <div className="flex items-center justify-between">
        <h2 id="profile-title" className="text-xl font-semibold">Edit farmer profile</h2>
        <button aria-label="Close" disabled={saving} onClick={onClose}><X size={20}/></button>
      </div>
      <p className="mt-1 break-all text-sm text-[#58695c]">{userEmail || farmer.email}</p>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="my-6 grid gap-4 text-sm font-medium sm:grid-cols-2">
          <label>Full name<input className={input} required name="full_name" autoComplete="name" maxLength={150} defaultValue={farmer.full_name}/></label>
          <label>Phone<input className={input} type="tel" name="phone" autoComplete="tel" maxLength={30} defaultValue={farmer.phone ?? ''}/></label>
          <label>Location<input className={input} name="location" maxLength={250} defaultValue={farmer.location ?? ''}/></label>
          <label>Primary crop<input className={input} name="primary_crop" maxLength={100} defaultValue={farmer.primary_crop ?? ''}/></label>
          {choice('preferred_units','Area unit',farmer.preferred_units || 'acre',{acre:'Acre',hectare:'Hectare',bigha:'Bigha',m2:'Square metre'})}
          {choice('preferred_language','Language',farmer.preferred_language || 'en',languageLabels)}
          {choice('timezone','Time zone',farmer.timezone || 'Asia/Kolkata',{'Asia/Kolkata':'Asia/Kolkata', UTC:'UTC','America/New_York':'America/New_York','Europe/London':'Europe/London'})}
        </fieldset>
        {error && <p className="mb-4 text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 border-t pt-4">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="lime" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</Button>
        </div>
      </form>
    </dialog>
  );
}
