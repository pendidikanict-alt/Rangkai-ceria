import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  X,
} from 'lucide-react';

interface BatchRangeSelectorProps {
  totalAyahs: number;
  sessionLimit: number;
  batchStart: number;
  onSelectBatch: (startIndex: number, offsetInBatch?: number) => void;
  surahName?: string;
  variant?: 'playroom' | 'default';
}

const PASTEL_STYLES = [
  'bg-[#eefbf5] border-[#a8e2cb] text-[#0e6b50] shadow-[0_3px_0_#a2dcbf] hover:border-emerald-brand',
  'bg-[#edf6ff] border-[#a7d2f5] text-[#1c5f94] shadow-[0_3px_0_#9cc8ed] hover:border-sky-brand',
  'bg-[#fff8e3] border-[#f2d482] text-[#8c5e08] shadow-[0_3px_0_#e8c76f] hover:border-brass',
  'bg-[#f5f1ff] border-[#cbbcf2] text-[#4e3b9c] shadow-[0_3px_0_#bcaae8] hover:border-[#735ed1]',
  'bg-[#fff1ef] border-[#f3beb8] text-[#9f3b32] shadow-[0_3px_0_#e8aba4] hover:border-coral',
];

export default function BatchRangeSelector({
  totalAyahs,
  sessionLimit,
  batchStart,
  onSelectBatch,
  surahName,
  variant = 'playroom',
}: BatchRangeSelectorProps) {
  const [open, setOpen] = useState(false);
  const [jumpValue, setJumpValue] = useState('');
  const activeCardRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setJumpValue('');
    const t = window.setTimeout(() => {
      activeCardRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  if (totalAyahs <= sessionLimit) return null;

  const totalBatches = Math.ceil(totalAyahs / sessionLimit);
  const currentBatchIdx = Math.min(
    totalBatches - 1,
    Math.max(0, Math.floor(batchStart / sessionLimit))
  );
  const currentStart = currentBatchIdx * sessionLimit;
  const currentEnd = Math.min(totalAyahs, currentStart + sessionLimit);
  const isPlayroom = variant === 'playroom';

  const containerCls = isPlayroom
    ? 'inline-flex shrink-0 items-center gap-0.5 rounded-full border-2 border-play-outline bg-play-surface-low p-0.5'
    : 'inline-flex shrink-0 items-center gap-0.5 rounded-xl border-2 border-line bg-surface-muted p-0.5';

  // For short surahs (<= 4 groups / <= 28 ayahs), keep direct inline pills
  if (totalBatches <= 4) {
    return (
      <div className={containerCls}>
        {Array.from({ length: totalBatches }).map((_, i) => {
          const start = i * sessionLimit;
          const end = Math.min(totalAyahs, start + sessionLimit);
          const active = batchStart === start;
          return (
            <button
              key={start}
              type="button"
              onClick={() => onSelectBatch(start, 0)}
              className={`font-display tabular-nums cursor-pointer whitespace-nowrap px-2 py-0.5 text-[11px] font-bold transition-colors ${
                isPlayroom ? 'rounded-full' : 'rounded-lg py-1 text-xs'
              } ${
                active
                  ? isPlayroom
                    ? 'bg-sky-brand text-white'
                    : 'bg-sky-brand text-white shadow-[0_2px_0_var(--color-sky-deep)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {start + 1}–{end}
            </button>
          );
        })}
      </div>
    );
  }

  const canPrev = currentBatchIdx > 0;
  const canNext = currentBatchIdx < totalBatches - 1;

  function handleJumpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = parseInt(jumpValue.trim(), 10);
    if (Number.isNaN(num)) return;
    const clamped = Math.min(totalAyahs, Math.max(1, num));
    const idx = clamped - 1;
    const targetStart = Math.floor(idx / sessionLimit) * sessionLimit;
    const offset = idx - targetStart;
    onSelectBatch(targetStart, offset);
    setOpen(false);
  }

  return (
    <>
      {/* Compact Trigger Pill with Prev / Next */}
      <div className={containerCls} aria-label="Pilih rentang ayat">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onSelectBatch((currentBatchIdx - 1) * sessionLimit, 0)}
          aria-label="Kelompok ayat sebelumnya"
          className={`flex h-6 w-6 cursor-pointer items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
            isPlayroom ? 'rounded-full text-ink hover:bg-white' : 'rounded-lg text-ink hover:bg-white'
          }`}
        >
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-label="Buka pilihan kelompok ayat"
          className={`font-display tabular-nums inline-flex h-6 cursor-pointer items-center gap-1 whitespace-nowrap px-2 text-[11px] font-bold text-ink transition-colors hover:bg-white sm:text-xs ${
            isPlayroom ? 'rounded-full' : 'rounded-lg'
          }`}
        >
          <span className="inline-flex items-center gap-0.5">
            <span>{currentStart + 1}</span>
            <span className="text-ink-subtle">–</span>
            <span>{currentEnd}</span>
          </span>
          <span className="text-ink-subtle font-semibold">/ {totalAyahs}</span>
          <ChevronDown className="h-3 w-3 text-emerald-brand" strokeWidth={2.8} />
        </button>

        <button
          type="button"
          disabled={!canNext}
          onClick={() => onSelectBatch((currentBatchIdx + 1) * sessionLimit, 0)}
          aria-label="Kelompok ayat berikutnya"
          className={`flex h-6 w-6 cursor-pointer items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
            isPlayroom ? 'rounded-full text-ink hover:bg-white' : 'rounded-lg text-ink hover:bg-white'
          }`}
        >
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Custom Kid-Friendly Card Grid Picker (replaces native OS dark select) */}
      {open && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#182923]/50"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pilih kelompok ayat"
            onClick={(e) => e.stopPropagation()}
            className="animate-card-pop relative z-10 flex max-h-[82dvh] w-full max-w-lg flex-col rounded-t-[2rem] border-t-4 border-emerald-brand/35 bg-[#fffdf7] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-18px_48px_rgba(24,41,35,0.28)] sm:rounded-[2rem] sm:border-2 sm:border-line-strong sm:p-5 sm:shadow-[0_18px_48px_rgba(24,41,35,0.26)]"
          >
            {/* Drag handle on phone */}
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-[#d8d1bf] sm:hidden"
            />

            {/* Header */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#a8e2cb] bg-[#e9fbf3] text-emerald-brand shadow-[0_3px_0_#96d7bd]"
                >
                  <BookOpen className="h-5 w-5" strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <p className="font-display truncate text-base font-extrabold leading-tight text-ink">
                    {surahName ? `Pilih Ayat · ${surahName}` : 'Pilih Kelompok Ayat'}
                  </p>
                  <p className="tabular-nums text-[11px] font-semibold text-ink-muted">
                    Total {totalAyahs} ayat · {totalBatches} kartu kelompok
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup pilihan ayat"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-line-strong bg-white text-ink-muted shadow-[0_2px_0_#ded7c5] active:translate-y-[1px] active:shadow-none"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>

            {/* Jump directly to any ayah number + quick shortcuts */}
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <form onSubmit={handleJumpSubmit} className="flex flex-1 items-center gap-1.5">
                <div className="relative flex-1">
                  <Compass className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-brand" />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={totalAyahs}
                    value={jumpValue}
                    onChange={(e) => setJumpValue(e.target.value)}
                    placeholder={`Lompat ke ayat (1–${totalAyahs})`}
                    className="tabular-nums w-full rounded-2xl border-2 border-line-strong bg-white py-2 pl-9 pr-3 text-xs font-bold text-ink placeholder:font-semibold placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="toy-btn-primary font-display shrink-0 cursor-pointer rounded-2xl bg-emerald-brand px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-brand-hover"
                >
                  Buka
                </button>
              </form>

              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Awal', idx: 0 },
                  { label: 'Tengah', idx: Math.floor(totalBatches / 2) },
                  { label: 'Akhir', idx: totalBatches - 1 },
                ].map((shortcut) => (
                  <button
                    key={shortcut.label}
                    type="button"
                    onClick={() => {
                      onSelectBatch(shortcut.idx * sessionLimit, 0);
                      setOpen(false);
                    }}
                    className="toy-btn-white font-display flex-1 cursor-pointer whitespace-nowrap rounded-xl border-2 border-line-strong bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink hover:border-emerald-brand sm:flex-none"
                  >
                    {shortcut.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pastel Card Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5 pb-1">
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: totalBatches }).map((_, i) => {
                  const start = i * sessionLimit;
                  const end = Math.min(totalAyahs, start + sessionLimit);
                  const active = i === currentBatchIdx;
                  const styleCls = active
                    ? 'bg-emerald-brand border-emerald-brand-deep text-white shadow-[0_4px_0_var(--color-emerald-brand-deep)]'
                    : PASTEL_STYLES[i % PASTEL_STYLES.length];

                  return (
                    <button
                      key={start}
                      ref={active ? activeCardRef : undefined}
                      type="button"
                      onClick={() => {
                        onSelectBatch(start, 0);
                        setOpen(false);
                      }}
                      className={`relative flex min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 text-center transition-transform duration-150 active:translate-y-[2px] active:scale-[0.98] ${styleCls}`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-emerald-brand"
                        >
                          <Check className="h-2.5 w-2.5" strokeWidth={3.5} />
                        </span>
                      )}
                      <span
                        className={`font-display text-[10px] font-bold leading-none ${
                          active ? 'text-white/85' : 'opacity-70'
                        }`}
                      >
                        Bagian {i + 1}
                      </span>
                      <span className="font-display tabular-nums mt-1 text-sm font-extrabold leading-tight">
                        {start + 1}–{end}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
