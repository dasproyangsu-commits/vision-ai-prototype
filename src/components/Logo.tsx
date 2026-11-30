type Props = {
  size?: 'sm' | 'md' | 'lg';
};

export function Logo({ size = 'md' }: Props) {
  const dims = size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-14 w-14' : 'h-11 w-11';
  return (
    <div className={`${dims} relative overflow-hidden rounded-2xl shadow-[0_0_18px_rgba(212,175,55,0.2)]`}>
      <img src="/visionaid-logo.svg" alt="VISIONAID-AI" className="h-full w-full object-cover" />
      <span className="absolute inset-0 rounded-2xl ring-1 ring-gold-400/50" />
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
