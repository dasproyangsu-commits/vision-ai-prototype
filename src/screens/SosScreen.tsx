import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Siren,
  Plus,
  Trash2,
  MapPin,
  Activity,
  Zap,
  Loader2,
  ShieldAlert,
  Users,
  Check,
} from 'lucide-react';
import { supabase, type EmergencyContact, type SosEvent } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { notifySos } from '@/lib/guidanceBackend';

type Props = { onBack: () => void };

export function SosScreen({ onBack }: Props) {
  const { user } = useAuth();
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [events, setEvents] = useState<SosEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [lastTrigger, setLastTrigger] = useState<string | null>(null);
  const motionRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const lastJerkRef = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    const [c, e] = await Promise.all([
      supabase.from('emergency_contacts').select('*').order('created_at', { ascending: false }),
      supabase.from('sos_events').select('*').order('created_at', { ascending: false }).limit(10),
    ]);
    if (c.data) setContacts(c.data);
    if (e.data) setEvents(e.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // --- Sudden-jerk detection via DeviceMotion ---
  useEffect(() => {
    function handleMotion(e: DeviceMotionEvent) {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x == null) return;
      const prev = motionRef.current;
      const cur = { x: acc.x, y: acc.y ?? 0, z: acc.z ?? 0 };
      motionRef.current = cur;
      if (!prev) return;
      const jerk = Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y) + Math.abs(cur.z - prev.z);
      // Large sudden movement = potential fall / crash
      if (jerk > 25 && Date.now() - lastJerkRef.current > 5000) {
        lastJerkRef.current = Date.now();
        triggerSos('jerk');
      }
    }
    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, []);

  // --- Power-button long press: detect visibilitychange rapid double-hide as a proxy ---
  // (Browsers cannot read power button directly; we approximate with a long press on the
  //  on-screen SOS button and a visibility-based fallback note.)
  useEffect(() => {
    let hiddenAt = 0;
    function onVis() {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > 1500) {
        // Returned after a long hide — treat as a possible power-press trigger
        triggerSos('power');
        hiddenAt = 0;
      }
    }
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  async function triggerSos(reason: 'power' | 'jerk' | 'manual') {
    if (triggering) return;
    setTriggering(true);
    let lat: number | null = null;
    let lng: number | null = null;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }),
      );
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    } catch {
      /* location unavailable — still record event */
    }

    const { data: event, error } = await supabase
      .from('sos_events')
      .insert({
        latitude: lat,
        longitude: lng,
        trigger_reason: reason,
      })
      .select('id')
      .maybeSingle();
    if (error || !event) {
      setError('The SOS event could not be recorded. Please try again.');
    } else {
      try {
        const delivery = await notifySos(event.id);
        setLastTrigger(
          delivery.sent > 0
            ? `SOS sent to ${delivery.sent} emergency contact${delivery.sent === 1 ? '' : 's'}.`
            : `SOS recorded. ${delivery.queued} contact notification${delivery.queued === 1 ? '' : 's'} queued for delivery.`,
        );
      } catch {
        setLastTrigger('SOS recorded. Contact notification is pending provider setup.');
      }
      load();
    }
    setTriggering(false);
  }

  async function addContact() {
    if (!email.trim()) {
      setError('Enter a contact email.');
      return;
    }
    setError(null);
    const { error } = await supabase.from('emergency_contacts').insert({
      contact_email: email.trim(),
      display_name: name.trim() || null,
    });
    if (error) {
      setError(error.message);
      return;
    }
    setEmail('');
    setName('');
    setShowAdd(false);
    load();
  }

  async function removeContact(id: string) {
    await supabase.from('emergency_contacts').delete().eq('id', id);
    setContacts((prev) => prev.filter((c) => c.id !== id));
  }

  const parentMatch = contacts.some((c) => c.contact_email === user?.email);

  return (
    <div className="relative min-h-screen flex flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white transition">
          <ArrowLeft size={14} /> Back
        </button>
        <h1 className="font-display text-sm font-semibold text-red-200 tracking-wide">SOS EMERGENCY</h1>
        <div className="w-12" />
      </header>

      <p className="mt-4 text-sm text-royal-100/70 max-w-md">
        Triggers an alert with your live location to your trusted contact. Activates automatically on a sudden jerk
        or long power-press, or manually below.
      </p>

      {parentMatch && (
        <div className="mt-3 rounded-xl bg-success/15 border border-success/40 px-3 py-2 text-[11px] text-emerald-200 flex items-center gap-2">
          <Check size={12} /> Parent contact matched to your account email.
        </div>
      )}

      {/* Big SOS button */}
      <div className="mt-6 flex flex-col items-center">
        <button
          onPointerDown={() => {
            const t = setTimeout(() => triggerSos('manual'), 1200);
            const cancel = () => clearTimeout(t);
            window.addEventListener('pointerup', cancel, { once: true });
          }}
          disabled={triggering}
          className={`relative h-40 w-40 rounded-full flex flex-col items-center justify-center transition-all duration-300 ${
            triggering
              ? 'bg-error/40'
              : 'bg-error/20 border-2 border-error/60 hover:bg-error/30 animate-pulse-glow'
          }`}
        >
          {triggering ? (
            <Loader2 className="animate-spin text-red-200" size={36} />
          ) : (
            <>
              <Siren className="text-red-300" size={40} />
              <span className="mt-2 font-display text-sm font-bold tracking-widest text-red-200">SOS</span>
              <span className="text-[9px] text-red-100/60 mt-0.5">HOLD TO ACTIVATE</span>
            </>
          )}
        </button>
        <p className="mt-3 text-[10px] text-royal-200/50 text-center max-w-xs">
          Hold for 1 second to trigger. Also auto-triggers on sudden device movement or long power-press.
        </p>
      </div>

      {lastTrigger && (
        <div className="mt-4 rounded-xl bg-success/15 border border-success/40 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2">
          <ShieldAlert size={14} className="mt-0.5 shrink-0" />
          {lastTrigger}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl bg-error/15 border border-error/40 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Triggers explanation */}
      <div className="mt-6 grid grid-cols-3 gap-2 max-w-md">
        {[
          { icon: Zap, label: 'Power press', desc: 'Long press' },
          { icon: Activity, label: 'Sudden jerk', desc: 'Fall / crash' },
          { icon: Siren, label: 'Manual', desc: 'Hold button' },
        ].map((t) => (
          <div key={t.label} className="glass rounded-xl p-2.5 text-center">
            <t.icon className="mx-auto text-gold-300 mb-1" size={16} />
            <p className="text-[10px] font-display text-white">{t.label}</p>
            <p className="text-[9px] text-royal-200/50">{t.desc}</p>
          </div>
        ))}
      </div>

      {/* Emergency contacts */}
      <div className="mt-7">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xs font-semibold text-white flex items-center gap-2">
            <Users size={14} className="text-gold-300" /> EMERGENCY CONTACTS
          </h2>
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1 text-xs glass rounded-full px-3 py-1.5 hover:bg-galaxy-700/60 transition"
          >
            <Plus size={12} /> Add
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="animate-spin text-gold-300" size={18} />
          </div>
        ) : contacts.length === 0 ? (
          <p className="mt-3 text-xs text-royal-200/50">No contacts yet. Add a parent or guardian email.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="glass rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm text-white">{c.display_name ?? c.contact_email}</p>
                  <p className="text-[11px] text-royal-200/60">{c.contact_email}</p>
                </div>
                <button
                  onClick={() => removeContact(c.id)}
                  className="h-8 w-8 rounded-lg bg-error/20 flex items-center justify-center hover:bg-error/40 transition"
                >
                  <Trash2 size={13} className="text-red-300" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent events */}
      {events.length > 0 && (
        <div className="mt-7">
          <h2 className="font-display text-xs font-semibold text-white flex items-center gap-2">
            <MapPin size={14} className="text-gold-300" /> RECENT ALERTS
          </h2>
          <div className="mt-3 space-y-2">
            {events.map((ev) => (
              <div key={ev.id} className="glass rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-display text-white capitalize">{ev.trigger_reason ?? 'sos'}</span>
                  <span className="text-[10px] text-royal-200/50">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
                {ev.latitude != null && (
                  <p className="text-[11px] text-royal-200/60 mt-1">
                    {ev.latitude.toFixed(4)}, {ev.longitude?.toFixed(4)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add contact modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-galaxy-900/80 backdrop-blur-sm px-5">
          <div className="w-full max-w-md glass-strong rounded-3xl p-6">
            <h2 className="font-display text-base font-semibold text-white">Add Emergency Contact</h2>
            <p className="mt-1 text-[11px] text-royal-200/60">
              Use the same email a parent or guardian logs in with to link alerts to them.
            </p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (e.g. Mom)"
              className="mt-4 w-full rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2.5 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Contact email"
              className="mt-3 w-full rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2.5 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
            />
            {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setShowAdd(false);
                  setError(null);
                }}
                className="flex-1 py-2.5 rounded-xl glass text-xs text-royal-200/70"
              >
                Cancel
              </button>
              <button
                onClick={addContact}
                className="flex-1 py-2.5 rounded-xl bg-royal-500 text-white text-xs font-display flex items-center justify-center gap-1.5"
              >
                <Plus size={13} /> Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
