import { useState } from 'react';
import { Mail, Lock, ArrowRight, ArrowLeft, Loader2 } from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';
import { playTransitionSound } from '@/lib/uiSounds';

type Props = {
  onBack: () => void;
};

export function AuthScreen({ onBack }: Props) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    const fn = mode === 'signin' ? signIn : signUp;
    const { error: err } = await fn(email.trim(), password);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      playTransitionSound();
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center px-6 py-12">
      <div className="flex items-center gap-3 mb-8">
        <Logo size="md" />
        <Wordmark size="md" />
      </div>

      <div className="w-full max-w-md glass-strong rounded-3xl p-7 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="text-royal-200/70 hover:text-white transition flex items-center gap-1 text-xs"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <h2 className="font-display text-lg font-bold text-white">
            {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
          </h2>
        </div>

        {/* Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-galaxy-800/60 mb-6">
          {(['signup', 'signin'] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-display font-semibold tracking-wide transition ${
                mode === m ? 'bg-royal-500 text-white shadow-lg' : 'text-royal-200/60 hover:text-white'
              }`}
            >
              {m === 'signin' ? 'SIGN IN' : 'SIGN UP'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] tracking-wide text-royal-200/70 font-display">EMAIL</label>
            <div className="mt-1 relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-royal-300/60" size={16} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-galaxy-900/70 border border-royal-300/15 text-white text-sm placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60 focus:ring-1 focus:ring-gold-400/40 transition"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] tracking-wide text-royal-200/70 font-display">PASSWORD</label>
            <div className="mt-1 relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-royal-300/60" size={16} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-galaxy-900/70 border border-royal-300/15 text-white text-sm placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60 focus:ring-1 focus:ring-gold-400/40 transition"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-error/15 border border-error/40 px-4 py-2.5 text-xs text-red-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-royal-500 to-royal-700 text-white font-display font-semibold text-sm tracking-wide flex items-center justify-center gap-2 hover:from-royal-400 hover:to-royal-600 transition disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <>
                {mode === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT'}
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-royal-200/50 leading-relaxed">
          {mode === 'signup'
            ? 'Use the same email your parent or guardian will use — so SOS alerts reach them.'
            : 'Sign in with your VISIONAID-AI account to continue.'}
        </p>
      </div>
    </div>
  );
}
