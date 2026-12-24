import { useEffect, useState } from 'react';
import { Star, Moon, Sparkles } from 'lucide-react';

export type CelebrationVariant = 'micro' | 'ayah' | 'victory';

interface CelebrationBurstProps {
  active: boolean;
  variant?: CelebrationVariant;
  label?: string;
}

const MICRO_PARTICLES = [
  { tx: '-64px', ty: '-44px', rot: '-35deg', color: 'text-brass fill-brass', kind: 'star', size: 'h-4 w-4', delay: '0ms' },
  { tx: '66px', ty: '-48px', rot: '40deg', color: 'text-emerald-brand fill-emerald-brand', kind: 'star', size: 'h-4 w-4', delay: '20ms' },
  { tx: '-38px', ty: '-68px', rot: '25deg', color: 'text-sky-brand fill-sky-brand', kind: 'diamond', size: 'h-3 w-3', delay: '40ms' },
  { tx: '38px', ty: '-64px', rot: '-25deg', color: 'text-coral fill-coral', kind: 'diamond', size: 'h-3 w-3', delay: '30ms' },
  { tx: '0px', ty: '-74px', rot: '18deg', color: 'text-brass fill-brass', kind: 'spark', size: 'h-4 w-4', delay: '10ms' },
  { tx: '-76px', ty: '-12px', rot: '-48deg', color: 'text-coral fill-coral', kind: 'dot', size: 'h-2.5 w-2.5', delay: '50ms' },
  { tx: '76px', ty: '-14px', rot: '50deg', color: 'text-sky-brand fill-sky-brand', kind: 'dot', size: 'h-2.5 w-2.5', delay: '45ms' },
] as const;

const AYAH_PARTICLES = [
  { tx: '-135px', ty: '-95px', rot: '-180deg', color: 'text-brass fill-brass', kind: 'star', size: 'h-6 w-6', delay: '0ms' },
  { tx: '132px', ty: '-100px', rot: '210deg', color: 'text-brass fill-brass', kind: 'star', size: 'h-6 w-6', delay: '30ms' },
  { tx: '-92px', ty: '-126px', rot: '160deg', color: 'text-emerald-brand fill-emerald-brand', kind: 'ribbon', size: 'h-3.5 w-2', delay: '40ms' },
  { tx: '96px', ty: '-122px', rot: '-190deg', color: 'text-sky-brand fill-sky-brand', kind: 'ribbon', size: 'h-3.5 w-2', delay: '20ms' },
  { tx: '-158px', ty: '-54px', rot: '240deg', color: 'text-coral fill-coral', kind: 'ribbon', size: 'h-3 w-2', delay: '60ms' },
  { tx: '158px', ty: '-58px', rot: '-220deg', color: 'text-emerald-brand fill-emerald-brand', kind: 'star', size: 'h-5 w-5', delay: '50ms' },
  { tx: '0px', ty: '-136px', rot: '120deg', color: 'text-brass fill-brass', kind: 'spark', size: 'h-6 w-6', delay: '10ms' },
  { tx: '-54px', ty: '-108px', rot: '-140deg', color: 'text-sky-brand fill-sky-brand', kind: 'moon', size: 'h-5 w-5', delay: '70ms' },
  { tx: '58px', ty: '-112px', rot: '135deg', color: 'text-coral fill-coral', kind: 'dot', size: 'h-3 w-3', delay: '65ms' },
  { tx: '-112px', ty: '-72px', rot: '260deg', color: 'text-brass fill-brass', kind: 'ribbon', size: 'h-3.5 w-2', delay: '80ms' },
  { tx: '112px', ty: '-74px', rot: '-250deg', color: 'text-brass fill-brass', kind: 'diamond', size: 'h-3.5 w-3.5', delay: '75ms' },
  { tx: '-26px', ty: '-128px', rot: '-200deg', color: 'text-emerald-brand fill-emerald-brand', kind: 'dot', size: 'h-3 w-3', delay: '90ms' },
  { tx: '28px', ty: '-128px', rot: '200deg', color: 'text-sky-brand fill-sky-brand', kind: 'ribbon', size: 'h-3.5 w-2', delay: '85ms' },
] as const;

const VICTORY_EXTRA = [
  { tx: '-190px', ty: '-85px', rot: '310deg', color: 'text-coral fill-coral', kind: 'star', size: 'h-5 w-5', delay: '90ms' },
  { tx: '190px', ty: '-90px', rot: '-300deg', color: 'text-sky-brand fill-sky-brand', kind: 'star', size: 'h-5 w-5', delay: '100ms' },
  { tx: '-165px', ty: '-140px', rot: '280deg', color: 'text-brass fill-brass', kind: 'ribbon', size: 'h-4 w-2', delay: '120ms' },
  { tx: '165px', ty: '-145px', rot: '-260deg', color: 'text-emerald-brand fill-emerald-brand', kind: 'ribbon', size: 'h-4 w-2', delay: '110ms' },
  { tx: '-76px', ty: '-158px', rot: '190deg', color: 'text-brass fill-brass', kind: 'moon', size: 'h-6 w-6', delay: '130ms' },
  { tx: '82px', ty: '-156px', rot: '-210deg', color: 'text-coral fill-coral', kind: 'ribbon', size: 'h-4 w-2', delay: '140ms' },
] as const;

function ShapeGlyph({
  kind,
  className,
  style,
}: {
  kind: 'star' | 'spark' | 'moon' | 'ribbon' | 'diamond' | 'dot';
  className: string;
  style: React.CSSProperties;
}) {
  if (kind === 'star') {
    return <Star className={className} style={style} />;
  }
  if (kind === 'spark') {
    return <Sparkles className={className} style={style} />;
  }
  if (kind === 'moon') {
    return <Moon className={className} style={style} />;
  }
  if (kind === 'ribbon') {
    return (
      <span
        className={`rounded-sm bg-current ${className}`}
        style={style}
      />
    );
  }
  if (kind === 'diamond') {
    return (
      <span
        className={`rounded-[2px] bg-current rotate-45 ${className}`}
        style={style}
      />
    );
  }
  return <span className={`rounded-full bg-current ${className}`} style={style} />;
}

export default function CelebrationBurst({
  active,
  variant = 'ayah',
  label,
}: CelebrationBurstProps) {
  const [visible, setVisible] = useState(active);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }

    // Always auto-dismiss so the burst never gets stuck (including under reduced-motion)
    setVisible(true);
    const duration = variant === 'micro' ? 980 : variant === 'victory' ? 1400 : 1220;
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, duration);

    return () => window.clearTimeout(timer);
  }, [active, variant, label]);

  if (!active || !visible) return null;

  const isMicro = variant === 'micro';
  const particles =
    variant === 'micro'
      ? MICRO_PARTICLES
      : variant === 'victory'
      ? [...AYAH_PARTICLES, ...VICTORY_EXTRA]
      : AYAH_PARTICLES;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center overflow-visible"
    >
      <div className="relative">
        {/* Expanding joyful halo ring (inanimate geometric circle) */}
        <span
          className={`animate-ring-expand absolute rounded-full border-4 ${
            isMicro
              ? '-left-8 -top-8 h-16 w-16 border-emerald-brand/50'
              : '-left-10 -top-10 h-20 w-20 border-brass/55'
          }`}
        />

        {/* Floating encouraging label */}
        {label && (
          <div
            className={`animate-badge-float font-display absolute left-1/2 whitespace-nowrap rounded-2xl border-2 px-4 py-1 text-sm font-bold shadow-md ${
              isMicro
                ? '-top-6 border-emerald-brand/40 bg-surface text-emerald-brand'
                : '-top-10 border-[#f0d17f] bg-brass-soft text-brass-deep sm:text-base'
            }`}
          >
            {label}
          </div>
        )}

        {/* Geometric Sharia-compliant stars, crescents, sparkles & confetti */}
        {particles.map((p, idx) => (
          <ShapeGlyph
            key={idx}
            kind={p.kind}
            className={`absolute ${
              isMicro ? 'animate-burst-fly' : 'animate-confetti-arc'
            } ${p.color} ${p.size}`}
            style={
              {
                '--tx': p.tx,
                '--ty': p.ty,
                '--rot': p.rot,
                animationDelay: p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
