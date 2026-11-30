import { useCallback, useEffect, useState } from 'react';
import { ScanEye, FolderCog, Mic, Siren, LogOut, Eye, Sparkles, Clock3, ShieldCheck, UserRound } from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';
import { supabase, type AuthActivity } from '@/lib/supabase';
import type { AppScreen } from '@/types';

type Props = {
  onNavigate: (screen: AppScreen) => void;
};

export function HomeScreen({ onNavigate }: Props) {
  const { user, signOut } = useAuth();
  const email = user?.email ?? '';
  const [activity, setActivity] = useState<AuthActivity[]>([]);

  const loadActivity = useCallback(async () => {
    const { data } = await supabase
      .from('auth_activity')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(4);
    setActivity(data ?? []);
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const sections = [
    {
      id: 'live-guidance' as const,
      icon: ScanEye,
      title: 'Live Guidance',
      desc: 'Camera + voice assistance with walking mode and object detection.',
      accent: 'from-royal-500/30 to-accent-cyan/20',
    },
    {
      id: 'known-objects' as const,
      icon: FolderCog,
      title: 'Manage Known Objects',
      desc: 'Add photos of people and objects so the AI can recognise them.',
      accent: 'from-gold-500/25 to-royal-500/20',
    },
    {
      id: 'voice-assistant' as const,
      icon: Mic,
      title: 'Manage Voice Assistant',
      desc: 'Review and edit the instructions your assistant remembers.',
      accent: 'from-accent-cyan/25 to-gold-500/15',
    },
  ];

  return (
    <div className="relative min-h-screen flex flex-col px-5 py-7 sm:px-8">
      {/* Top bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo size="md" />
          <Wordmark size="md" />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('profile')}
            aria-label="Open profile and security"
            className="flex h-9 w-9 items-center justify-center rounded-full glass text-royal-200/75 transition hover:border-gold-400/50 hover:text-white"
          >
            <UserRound size={15} />
          </button>
          <button
            onClick={signOut}
            className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white transition glass rounded-full px-3 py-2"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </header>

      {/* Greeting */}
      <div className="mt-8">
        <p className="text-xs text-royal-200/60 font-display tracking-wide flex items-center gap-2">
          <Sparkles size={12} className="text-gold-300" /> ASSISTANCE READY
        </p>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
          Welcome back<span className="text-gold-gradient">.</span>
        </h1>
        <p className="mt-1 text-sm text-royal-100/60 truncate max-w-xs">{email}</p>
      </div>

      {/* Account access history */}
      <div className="mt-6 max-w-2xl w-full mx-auto glass rounded-2xl px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[11px] font-display tracking-wide text-royal-100/80">
            <ShieldCheck className="text-success" size={14} /> ACCOUNT ACTIVITY
          </p>
          <Clock3 className="text-royal-300/40" size={14} />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
          {activity.slice(0, 4).map((entry) => (
            <p key={entry.id} className="truncate text-[10px] text-royal-200/55">
              <span className="capitalize text-royal-100/80">{entry.event_type}</span>
              <span className="mx-1">·</span>
              {new Date(entry.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
            </p>
          ))}
          {activity.length === 0 && <p className="col-span-2 text-[10px] text-royal-200/50">Your secure sign-in history will appear here.</p>}
        </div>
      </div>

      {/* Sections */}
      <div className="mt-8 flex-1 space-y-4 max-w-2xl w-full mx-auto">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => onNavigate(s.id)}
            className="w-full text-left glass rounded-2xl p-5 card-hover group relative overflow-hidden"
          >
            <div className={`absolute inset-0 bg-gradient-to-br ${s.accent} opacity-60`} />
            <div className="relative flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-galaxy-900/60 ring-1 ring-gold-400/30 flex items-center justify-center shrink-0 group-hover:ring-gold-400/70 transition">
                <s.icon className="text-gold-300" size={26} />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-semibold text-white">{s.title}</h2>
                <p className="text-xs sm:text-sm text-royal-100/70 mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
              <Eye className="ml-auto text-royal-300/40 group-hover:text-gold-300 transition shrink-0" size={20} />
            </div>
          </button>
        ))}
      </div>

      {/* SOS */}
      <div className="mt-8 max-w-2xl w-full mx-auto">
        <button
          onClick={() => onNavigate('sos')}
          className="w-full text-left rounded-2xl p-5 border border-error/40 bg-error/10 hover:bg-error/20 transition group flex items-center gap-4"
        >
          <div className="h-14 w-14 rounded-2xl bg-error/20 ring-1 ring-error/50 flex items-center justify-center shrink-0 group-hover:ring-error transition">
            <Siren className="text-red-300" size={26} />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-red-200">SOS Emergency</h2>
            <p className="text-xs text-red-100/70 mt-0.5">
              Trigger an alert to your trusted contact with your live location.
            </p>
          </div>
        </button>
      </div>

      <p className="mt-6 text-center text-[10px] text-royal-200/40 font-display tracking-widest">
        VISIONAID-AI · SEE. HEAR. GUIDE.
      </p>
    </div>
  );
}
