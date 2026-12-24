import { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Lock, Search, X } from 'lucide-react';
import { ALL_SURAHS } from '../data/surahs';
import { JUZ_LIST, getJuzRangeLabel, getSurahsInJuz } from '../data/juz';
import type { SurahProgress } from '../types';
import { isSurahUnlocked } from '../utils/access';
import StarRow from './StarRow';

interface SurahPickerProps {
  selectedSurah: number;
  onSelect: (surahNumber: number) => void;
  onClose: () => void;
  progressMap: Record<number, SurahProgress>;
  mode: 'susun' | 'arti';
  isPremium: boolean;
  onLockedSelect: (reason: string) => void;
}

type PickerScope = 'pilihan' | 'juz30' | 'perjuz' | 'semua';

export default function SurahPicker({
  selectedSurah,
  onSelect,
  onClose,
  progressMap,
  mode,
  isPremium,
  onLockedSelect,
}: SurahPickerProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<PickerScope>('juz30');
  const [activeJuz, setActiveJuz] = useState<number | null>(null);

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_SURAHS.filter((s) => {
      if (!q) {
        if (scope === 'pilihan') return Boolean(s.featured);
        if (scope === 'juz30') return s.juz === 30 || s.number === 1;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.translation.toLowerCase().includes(q) ||
        String(s.number).includes(q) ||
        `juz ${s.juz}`.includes(q)
      );
    });
  }, [query, scope]);

  const filteredJuzList = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return JUZ_LIST;
    return JUZ_LIST.filter((info) => {
      const label = getJuzRangeLabel(info).toLowerCase();
      return (
        `juz ${info.juz}`.includes(q) ||
        String(info.juz) === q ||
        label.includes(q)
      );
    });
  }, [query]);

  const activeJuzSurahs = useMemo(() => {
    if (activeJuz === null) return [];
    const entries = getSurahsInJuz(activeJuz);
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      ({ surah }) =>
        surah.name.toLowerCase().includes(q) ||
        surah.translation.toLowerCase().includes(q) ||
        String(surah.number).includes(q)
    );
  }, [activeJuz, query]);

  const showJuzGrid = scope === 'perjuz' && activeJuz === null;
  const showJuzDetail = scope === 'perjuz' && activeJuz !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-card-pop flex max-h-[84vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-line bg-surface shadow-[0_10px_0_rgba(31,51,44,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-line px-5 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">
              {showJuzDetail ? `Juz ${activeJuz}` : showJuzGrid ? 'Daftar 30 Juz' : 'Pilih Surah'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {showJuzDetail
                ? getJuzRangeLabel(JUZ_LIST[(activeJuz ?? 1) - 1])
                : isPremium
                ? 'Seluruh 114 surah & 30 Juz terbuka · Juz 30 siap luring'
                : '6 surah gratis untuk demo · Surah bergembok emas terbuka di Paket Lengkap'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemilih surah"
            className="toy-btn-white flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-line-strong bg-surface text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5 border-b-2 border-line bg-canvas/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                showJuzGrid
                  ? 'Cari nomor juz atau nama surah...'
                  : 'Cari nama surah, nomor, atau juz...'
              }
              className="w-full rounded-2xl border-2 border-line-strong bg-surface py-2 pl-10 pr-4 text-sm font-medium text-ink placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
            />
          </div>

          <div className="flex shrink-0 items-center gap-1 overflow-x-auto rounded-2xl border-2 border-line bg-surface-muted p-1">
            {[
              { id: 'pilihan', label: 'Pilihan' },
              { id: 'juz30', label: 'Juz 30' },
              { id: 'perjuz', label: 'Per Juz' },
              { id: 'semua', label: '114 Surah' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setScope(tab.id as PickerScope);
                  setActiveJuz(null);
                  setQuery('');
                }}
                className={`font-display cursor-pointer whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  scope === tab.id
                    ? 'bg-emerald-brand text-white shadow-[0_2px_0_var(--color-emerald-brand-deep)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto bg-canvas/40 p-4 sm:p-5">
          {showJuzDetail && (
            <button
              type="button"
              onClick={() => {
                setActiveJuz(null);
                setQuery('');
              }}
              className="toy-btn-white font-display mb-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:border-emerald-brand"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Semua 30 Juz</span>
            </button>
          )}

          {showJuzGrid ? (
            filteredJuzList.length === 0 ? (
              <p className="font-display py-10 text-center text-sm font-medium text-ink-muted">
                Juz tidak ditemukan, coba nomor 1–30 atau nama surah ya!
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {filteredJuzList.map((info) => {
                  const entries = getSurahsInJuz(info.juz);
                  const unlockedCount = entries.filter((e) =>
                    isSurahUnlocked(e.surah.number, isPremium)
                  ).length;
                  const allLocked = unlockedCount === 0;
                  const isJuz30 = info.juz === 30;
                  const hasSelected = entries.some((e) => e.surah.number === selectedSurah);

                  return (
                    <button
                      key={info.juz}
                      type="button"
                      onClick={() => {
                        setActiveJuz(info.juz);
                        setQuery('');
                      }}
                      className={`group flex cursor-pointer flex-col items-start justify-between rounded-2xl border-2 p-3 text-left transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 ${
                        hasSelected
                          ? 'border-emerald-brand bg-emerald-tint shadow-[0_4px_0_#b2e0cd]'
                          : isJuz30
                          ? 'border-[#8ed8bc] bg-[#edfbf5] shadow-[0_4px_0_#b8e5d3] hover:border-emerald-brand'
                          : allLocked
                          ? 'border-[#efe1b8] bg-surface/90 shadow-[0_3px_0_#efe6cb] hover:border-brass'
                          : 'border-line bg-surface shadow-[0_4px_0_#e5ece6] hover:border-emerald-brand/60'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`font-display tabular-nums inline-flex h-8 min-w-8 items-center justify-center rounded-xl px-2 text-xs font-extrabold ${
                            hasSelected || isJuz30
                              ? 'bg-emerald-brand text-white'
                              : allLocked
                              ? 'bg-brass-soft text-brass-deep'
                              : 'bg-sky-soft text-sky-brand'
                          }`}
                        >
                          Juz {info.juz}
                        </span>
                        {allLocked ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-brass" />
                        ) : (
                          <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-brand/70" />
                        )}
                      </div>

                      <div className="mt-2.5 w-full min-w-0">
                        <p className="font-display truncate text-xs font-bold leading-snug text-ink">
                          {getJuzRangeLabel(info)}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-ink-muted tabular-nums">
                          {entries.length} surah
                          {isJuz30 ? ' · Juz Amma' : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : showJuzDetail ? (
            activeJuzSurahs.length === 0 ? (
              <p className="font-display py-10 text-center text-sm font-medium text-ink-muted">
                Surah tidak ditemukan di Juz {activeJuz}.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeJuzSurahs.map(({ surah: s, fromAyah, toAyah, isPartial }) => {
                  const prog = progressMap[s.number];
                  const stars = prog ? (mode === 'susun' ? prog.susunStars : prog.artiStars) : 0;
                  const active = s.number === selectedSurah;
                  const unlocked = isSurahUnlocked(s.number, isPremium);

                  return (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => {
                        if (!unlocked) {
                          onClose();
                          onLockedSelect(`QS. ${s.name} tersedia di Paket Lengkap.`);
                          return;
                        }
                        onSelect(s.number);
                        onClose();
                      }}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 ${
                        active
                          ? 'border-emerald-brand bg-emerald-tint shadow-[0_4px_0_#b2e0cd]'
                          : unlocked
                          ? 'border-line bg-surface shadow-[0_4px_0_#e5ece6] hover:border-emerald-brand/60'
                          : 'border-[#efe1b8] bg-canvas/85 shadow-[0_3px_0_#efe6cb] opacity-90 hover:border-brass'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`font-display tabular-nums flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                            active
                              ? 'bg-emerald-brand text-white'
                              : unlocked
                              ? 'bg-sky-soft text-sky-brand'
                              : 'bg-brass-soft text-brass-deep'
                          }`}
                        >
                          {unlocked ? s.number : <Lock className="h-4 w-4 text-brass" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display block truncate text-sm font-bold text-ink">
                              {s.name}
                            </span>
                            {!unlocked && (
                              <span className="font-display shrink-0 rounded-md bg-brass-soft px-1.5 py-0.5 text-[10px] font-bold text-brass-deep">
                                Lengkap
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-ink-muted tabular-nums">
                            {isPartial
                              ? `Ayat ${fromAyah}–${toAyah} di Juz ${activeJuz} (total ${s.ayahCount})`
                              : `${s.ayahCount} ayat · Juz ${activeJuz}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`font-arabic-compact text-lg ${
                            unlocked ? 'text-emerald-brand' : 'text-ink-subtle'
                          }`}
                          dir="rtl"
                        >
                          {s.arabicName}
                        </span>
                        {stars > 0 && <StarRow count={stars} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : filteredSurahs.length === 0 ? (
            <p className="font-display py-10 text-center text-sm font-medium text-ink-muted">
              Surah tidak ditemukan, coba kata lain ya!
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredSurahs.map((s) => {
                const prog = progressMap[s.number];
                const stars = prog ? (mode === 'susun' ? prog.susunStars : prog.artiStars) : 0;
                const active = s.number === selectedSurah;
                const unlocked = isSurahUnlocked(s.number, isPremium);

                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => {
                      if (!unlocked) {
                        onClose();
                        onLockedSelect(`QS. ${s.name} tersedia di Paket Lengkap.`);
                        return;
                      }
                      onSelect(s.number);
                      onClose();
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 ${
                      active
                        ? 'border-emerald-brand bg-emerald-tint shadow-[0_4px_0_#b2e0cd]'
                        : unlocked
                        ? 'border-line bg-surface shadow-[0_4px_0_#e5ece6] hover:border-emerald-brand/60'
                        : 'border-[#efe1b8] bg-canvas/85 shadow-[0_3px_0_#efe6cb] opacity-90 hover:border-brass'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`font-display tabular-nums flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          active
                            ? 'bg-emerald-brand text-white'
                            : unlocked
                            ? 'bg-sky-soft text-sky-brand'
                            : 'bg-brass-soft text-brass-deep'
                        }`}
                      >
                        {unlocked ? s.number : <Lock className="h-4 w-4 text-brass" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display block truncate text-sm font-bold text-ink">
                            {s.name}
                          </span>
                          {!unlocked && (
                            <span className="font-display shrink-0 rounded-md bg-brass-soft px-1.5 py-0.5 text-[10px] font-bold text-brass-deep">
                              Lengkap
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          {s.ayahCount} ayat · Juz {s.juz}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span
                        className={`font-arabic-compact text-lg ${
                          unlocked ? 'text-emerald-brand' : 'text-ink-subtle'
                        }`}
                        dir="rtl"
                      >
                        {s.arabicName}
                      </span>
                      {stars > 0 && <StarRow count={stars} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
