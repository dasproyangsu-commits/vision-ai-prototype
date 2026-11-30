type Props = {
  variant?: 'welcome' | 'app';
};

const stars = Array.from({ length: 54 }, (_, index) => ({
  id: index,
  top: (index * 37 + 11) % 100,
  left: (index * 61 + 7) % 100,
  size: index % 9 === 0 ? 2 : 1,
  opacity: 0.28 + ((index * 13) % 45) / 100,
}));

export function GalaxyBackground({ variant = 'welcome' }: Props) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden galaxy-backdrop -z-10">
      <div className="galaxy-nebula galaxy-nebula-one" />
      <div className="galaxy-nebula galaxy-nebula-two" />

      {stars.map((star) => (
        <span
          key={star.id}
          className={`absolute rounded-full bg-white ${star.size === 2 ? 'galaxy-star-bright' : ''}`}
          style={{
            top: `${star.top}%`,
            left: `${star.left}%`,
            width: `${star.size}px`,
            height: `${star.size}px`,
            opacity: star.opacity,
          }}
        />
      ))}

      <div className="galaxy-orbit galaxy-orbit-one" />
      <div className="galaxy-orbit galaxy-orbit-two" />
      <div className="galaxy-arc galaxy-arc-left" />
      <div className="galaxy-arc galaxy-arc-right" />

      {variant === 'welcome' && (
        <svg className="galaxy-eye" viewBox="0 0 520 280" fill="none" aria-hidden="true">
          <path d="M10 140C120 20 400 20 510 140C400 260 120 260 10 140Z" stroke="#d4af37" strokeWidth="3" />
          <circle cx="260" cy="140" r="78" stroke="#d4af37" strokeWidth="3" />
          <circle cx="260" cy="140" r="34" fill="#d4af37" opacity="0.42" />
          <circle cx="260" cy="140" r="14" fill="#03061a" />
          <circle cx="272" cy="128" r="6" fill="#fff" opacity="0.8" />
        </svg>
      )}
    </div>
  );
}
