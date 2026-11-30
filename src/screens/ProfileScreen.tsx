import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Plus, ShieldCheck, Trash2, Users, Loader2, Mail, UserRound, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { supabase, type AuthActivity, type EmergencyContact } from '@/lib/supabase';
import type { AppScreen } from '@/types';

type Props = {
  onBack: () => void;
};

function csvCell(value: string | null | undefined) {
  return `"${(value ?? '').replace(/"/g, '""')}"`;
}

export function ProfileScreen({ onBack }: Props) {
  const { user } = useAuth();
  const [activity, setActivity] = useState<AuthActivity[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    const [activityResult, contactResult] = await Promise.all([
      supabase.from('auth_activity').select('*').order('created_at', { ascending: false }),
      supabase.from('emergency_contacts').select('*').order('created_at', { ascending: false }),
    ]);
    setActivity(activityResult.data ?? []);
    setContacts(contactResult.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  function exportActivity() {
    const header = ['Event', 'Date and time', 'Device'];
    const rows = activity.map((entry) => [
      entry.event_type,
      new Date(entry.created_at).toISOString(),
      entry.user_agent ?? 'Unknown device',
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `visionaid-security-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Your security activity CSV is ready.');
  }

  async function addContact() {
    if (!contactEmail.trim()) {
      setMessage('Enter an emergency contact email.');
      return;
    }
    setSaving(true);
    setMessage(null);
    const { error } = await supabase.from('emergency_contacts').insert({
      display_name: contactName.trim() || null,
      contact_email: contactEmail.trim(),
    });
    setSaving(false);
    if (error) {
      setMessage('Could not save that contact. Please try again.');
      return;
    }
    setContactName('');
    setContactEmail('');
    setShowAdd(false);
    setMessage('Emergency contact added.');
    loadProfileData();
  }

  async function removeContact(id: string) {
    const { error } = await supabase.from('emergency_contacts').delete().eq('id', id);
    if (!error) setContacts((current) => current.filter((contact) => contact.id !== id));
  }

  return (
    <main className="relative min-h-screen px-5 py-6 sm:px-8">
      <header className="mx-auto flex max-w-2xl items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 transition hover:text-white">
          <ArrowLeft size={14} /> Back
        </button>
        <h1 className="font-display text-sm font-semibold tracking-wide text-white">PROFILE & SECURITY</h1>
        <UserRound className="text-gold-300" size={18} />
      </header>

      <div className="mx-auto mt-7 max-w-2xl space-y-5">
        <section className="glass rounded-3xl p-5 sm:p-6">
          <p className="font-display text-[10px] uppercase tracking-[0.25em] text-gold-300">Signed-in account</p>
          <p className="mt-2 break-all text-lg font-semibold text-white">{user?.email}</p>
          <p className="mt-1 text-xs text-royal-200/55">Your activity is private to this account in Supabase.</p>
        </section>

        <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <ShieldCheck className="text-success" size={16} /> Security activity
              </h2>
              <p className="mt-1 text-xs text-royal-200/55">Export your sign-in history for your own records.</p>
            </div>
            <button
              onClick={exportActivity}
              disabled={activity.length === 0}
              className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-galaxy-900 transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/35"
            >
              <Download size={14} /> Export CSV
            </button>
          </div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-royal-300/15">
            {loading ? (
              <div className="flex justify-center p-6"><Loader2 className="animate-spin text-gold-300" size={18} /></div>
            ) : activity.length === 0 ? (
              <p className="p-5 text-xs text-royal-200/55">No security activity recorded yet.</p>
            ) : (
              activity.slice(0, 8).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-3 border-b border-royal-300/10 px-4 py-3 last:border-b-0">
                  <div>
                    <p className="text-xs font-medium capitalize text-white">{entry.event_type}</p>
                    <p className="mt-0.5 text-[10px] text-royal-200/50">{entry.user_agent ?? 'Unknown device'}</p>
                  </div>
                  <time className="shrink-0 text-[10px] text-royal-200/55">{new Date(entry.created_at).toLocaleString()}</time>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-white">
                <Users className="text-gold-300" size={16} /> Emergency contacts
              </h2>
              <p className="mt-1 text-xs text-royal-200/55">SOS alerts can be shared with people you trust.</p>
            </div>
            <button onClick={() => setShowAdd(true)} className="flex items-center gap-1.5 rounded-full glass px-3 py-2 text-xs text-white transition hover:border-gold-400/50">
              <Plus size={13} /> Add
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {contacts.map((contact) => (
              <div key={contact.id} className="flex items-center justify-between rounded-2xl border border-royal-300/15 bg-galaxy-900/40 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/10 text-gold-300"><Mail size={15} /></div>
                  <div className="min-w-0"><p className="truncate text-sm text-white">{contact.display_name || contact.contact_email}</p><p className="truncate text-[11px] text-royal-200/55">{contact.contact_email}</p></div>
                </div>
                <button onClick={() => removeContact(contact.id)} className="ml-3 rounded-lg bg-error/15 p-2 text-red-300 transition hover:bg-error/30"><Trash2 size={13} /></button>
              </div>
            ))}
            {!loading && contacts.length === 0 && <p className="py-3 text-xs text-royal-200/50">No emergency contacts added yet.</p>}
          </div>
        </section>

        {message && <p className="flex items-center gap-2 text-xs text-emerald-200"><Check size={14} /> {message}</p>}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-galaxy-900/80 px-5 backdrop-blur-sm">
          <div className="glass-strong w-full max-w-md rounded-3xl p-6">
            <h2 className="font-display text-base font-semibold text-white">Add emergency contact</h2>
            <input value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Name (optional)" className="mt-4 w-full rounded-xl bg-galaxy-900/70 px-3 py-3 text-sm text-white outline-none ring-1 ring-royal-300/15 placeholder:text-royal-300/30 focus:ring-gold-400/60" />
            <input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} placeholder="Email address" className="mt-3 w-full rounded-xl bg-galaxy-900/70 px-3 py-3 text-sm text-white outline-none ring-1 ring-royal-300/15 placeholder:text-royal-300/30 focus:ring-gold-400/60" />
            <div className="mt-5 flex gap-2"><button onClick={() => setShowAdd(false)} className="flex-1 rounded-xl glass py-3 text-xs text-royal-200/70">Cancel</button><button onClick={addContact} disabled={saving} className="flex-1 rounded-xl bg-royal-500 py-3 text-xs font-display text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save contact'}</button></div>
          </div>
        </div>
      )}
    </main>
  );
}
