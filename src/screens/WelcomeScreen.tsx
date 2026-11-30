import { useState } from 'react';
import { ArrowRight, LockKeyhole, Shield, Volume2 } from 'lucide-react';
import { Logo, Wordmark } from '@/components/Logo';
import { playTransitionSound } from '@/lib/uiSounds';

type Props = {
  onContinue: () => void;
};

export function WelcomeScreen({ onContinue }: Props) {
  const [agreed, setAgreed] = useState(false);

  return (
    <main className="relative min-h-screen overflow-hidden px-6 pb-8 pt-8 sm:px-10 sm:pt-12">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-3xl flex-col">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo size="md" />
            <Wordmark size="md" />
          </div>
          <button className="glass rounded-full px-4 py-2.5 text-xs font-medium text-royal-100/80 transition hover:border-gold-400/50 hover:text-white">
            <Volume2 className="mr-2 inline-block text-gold-300" size={15} />
            Listen
          </button>
        </header>

        <section className="mt-20 max-w-2xl sm:mt-28">
          <p className="font-display text-[10px] uppercase tracking-[0.35em] text-gold-300/80">Assistive vision</p>
          <h1 className="mt-5 max-w-xl text-5xl font-light leading-[0.98] tracking-[-0.04em] text-white sm:text-7xl">
            The world,
            <br />
            spoken the
            <br />
            moment
            <br />
            <span className="text-gold-gradient">it matters.</span>
          </h1>
          <p className="mt-8 max-w-xl text-base leading-8 text-royal-100/65 sm:text-lg">
            VISIONAID-AI listens, sees and guides — hazards called out before you reach them, text read aloud,
            familiar faces named, and help one press away.
          </p>
        </section>

        <section className="mt-16 overflow-hidden rounded-[2rem] border border-royal-300/20 bg-[#0b102d]/80 shadow-2xl shadow-black/30 backdrop-blur-sm sm:mt-20">
          <div className="flex items-center gap-4 border-b border-royal-300/15 px-6 py-6 sm:px-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gold-400/15 text-gold-300">
              <LockKeyhole size={21} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white sm:text-xl">Your camera stays yours</h2>
              <p className="mt-1 font-display text-[10px] uppercase tracking-[0.25em] text-royal-200/45">Privacy policy</p>
            </div>
          </div>
          <div className="space-y-4 px-6 py-7 text-sm leading-7 text-royal-100/70 sm:px-8">
            <p><span className="mr-3 text-gold-300">•</span>Camera frames are analysed only to describe your surroundings, then discarded.</p>
            <p><span className="mr-3 text-gold-300">•</span>Photos of people and objects you save stay in your account, stored privately.</p>
            <p><span className="mr-3 text-gold-300">•</span>Nothing is sold or shared for advertising. You can delete anything, anytime.</p>
          </div>
          <div className="border-t border-royal-300/15 p-4 sm:p-5">
            <button
              onClick={() => {
                playTransitionSound();
                onContinue();
              }}
              disabled={!agreed}
              className={`flex w-full items-center justify-center gap-4 rounded-full py-5 text-lg font-semibold transition-all ${
                agreed
                  ? 'bg-white text-galaxy-900 shadow-[0_0_32px_rgba(255,255,255,0.38)] hover:scale-[1.01]'
                  : 'bg-white/15 text-white/35'
              }`}
            >
              Continue <ArrowRight size={23} />
            </button>
            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 text-center text-[11px] text-royal-200/50">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                className="h-3.5 w-3.5 accent-gold-400"
              />
              I agree to VISIONAID-AI using camera, microphone, motion and location data for assistance.
            </label>
          </div>
        </section>

        <p className="mt-5 pb-4 text-center text-[10px] text-royal-200/35">
          Camera and microphone are only used while guidance is on.
        </p>
      </div>
    </main>
  );
}
