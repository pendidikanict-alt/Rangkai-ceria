import { ArrowRight, RotateCcw, Award, Crown, Sparkles } from 'lucide-react';
import StarRow from './StarRow';
import CelebrationBurst from './CelebrationBurst';

interface SessionVictoryCardProps {
  title: string;
  subtitle: string;
  stars: number;
  accuracy: number;
  ayahCount: number;
  hintsUsed: number;
  level: 1 | 2;
  isPerfect?: boolean;
  onReplay: () => void;
  onNextLevel?: () => void;
  onOpenAwards: () => void;
  onNextSurah?: () => void;
}

export default function SessionVictoryCard({
  title,
  subtitle,
  stars,
  accuracy,
  ayahCount,
  hintsUsed,
  level,
  isPerfect = false,
  onReplay,
  onNextLevel,
  onOpenAwards,
  onNextSurah,
}: SessionVictoryCardProps) {
  return (
    <div className="relative">
      <CelebrationBurst
        active={true}
        variant="victory"
        label={isPerfect ? 'MUMTAZ! 100% Sempurna!' : undefined}
      />
      <div
        className={`animate-card-pop mx-auto max-w-xl rounded-3xl border-2 p-8 text-center ${
          isPerfect
            ? 'border-brass bg-gradient-to-b from-[#fffaf0] via-surface to-[#fff6df] shadow-[0_10px_0_#e5be60]'
            : 'border-[#f2dda4] bg-surface shadow-[0_8px_0_#ebd9ab]'
        }`}
      >
        <div
          className={`animate-gentle-float mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 ${
            isPerfect
              ? 'border-[#e5a823] bg-brass text-white shadow-[0_5px_0_var(--color-brass-deep)]'
              : 'border-[#f0d17f] bg-brass-soft text-brass shadow-[0_4px_0_#e5c570]'
          }`}
        >
          {isPerfect ? <Crown className="h-8 w-8" /> : <Award className="h-8 w-8" />}
        </div>

        {isPerfect && (
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#f0d17f] bg-brass-soft px-3.5 py-1 text-xs font-bold text-brass-deep font-display">
            <Sparkles className="h-3.5 w-3.5 text-brass" />
            <span>0 Keliru · 0 Bantuan · Bintang Mumtaz Terbuka!</span>
          </div>
        )}

        <p
          className={`font-display mt-4 text-sm font-semibold ${
            isPerfect ? 'text-brass-deep' : 'text-emerald-brand'
          }`}
        >
          {isPerfect
            ? 'MasyaAllah, Mumtaz! Rapi, Teliti & Tepat!'
            : 'MasyaAllah, Hebat Sekali!'}
        </p>
        <h2 className="font-display mt-1 text-2xl font-bold text-ink sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>

        <div className="mt-5 flex justify-center">
          <StarRow count={stars} size="lg" />
        </div>

        <div className="mt-7 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-emerald-tint p-3.5">
            <p className="font-display text-xs font-medium text-ink-muted">Akurasi</p>
            <p className="font-display tabular-nums mt-1 text-2xl font-bold text-emerald-brand">
              {accuracy}%
            </p>
          </div>
          <div className="rounded-2xl bg-sky-soft p-3.5">
            <p className="font-display text-xs font-medium text-ink-muted">Soal Selesai</p>
            <p className="font-display tabular-nums mt-1 text-2xl font-bold text-sky-brand">
              {ayahCount}
            </p>
          </div>
          <div className="rounded-2xl bg-brass-soft p-3.5">
            <p className="font-display text-xs font-medium text-ink-muted">Bantuan</p>
            <p className="font-display tabular-nums mt-1 text-2xl font-bold text-brass-deep">
              {hintsUsed}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {level === 1 && onNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="toy-btn-primary font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-brand px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
            >
              <span>Coba Level 2 Mandiri</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {onNextSurah && (
            <button
              type="button"
              onClick={onNextSurah}
              className={`font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold ${
                level === 2
                  ? 'toy-btn-primary bg-emerald-brand text-white hover:bg-emerald-brand-hover'
                  : 'toy-btn-white border-2 border-line-strong bg-surface text-ink hover:bg-surface-muted'
              }`}
            >
              <span>Surah Berikutnya</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onReplay}
            className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 py-3 text-sm font-semibold text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Main Lagi</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAwards}
          className="font-display mt-5 cursor-pointer text-xs font-semibold text-emerald-brand hover:underline"
        >
          Lihat Sertifikat &amp; Lencana Bintangku
        </button>
      </div>
    </div>
  );
}
