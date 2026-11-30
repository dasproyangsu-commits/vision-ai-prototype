import { Eye } from 'lucide-react';

type Props = {
  size?: 'sm' | 'md' | 'lg';
};

export function Logo({ size = 'md' }: Props) {
  const dims = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  const icon = size === 'sm' ? 18 : size === 'lg' ? 28 : 22;
  return (
    <div className={`${dims} rounded-2xl glass flex items-center justify-center relative overflow-hidden`}>
      <div className="absolute inset-0 bg-gradient-to-br from-royal-500/40 to-gold-500/20" />
      <Eye className="relative text-gold-300" size={icon} strokeWidth={2} />
      <span className="absolute inset-0 rounded-2xl ring-1 ring-gold-400/40" />
    </div>
  );
}

export function Wordmark({ size = 'md' }: Props) {
  const title = size === 'lg' ? 'text-3xl' : 'text-xl';
  const sub = size === 'lg' ? 'text-xs' : 'text-[10px]';
  return (
    <div className="flex flex-col leading-none">
      <span className={`font-display font-bold tracking-widest ${title} text-gold-gradient`}>
        VISIONAID
      </span>
      <span className={`font-display tracking-[0.4em] ${sub} text-royal-200/80`}>A I</span>
    </div>
  );
}
