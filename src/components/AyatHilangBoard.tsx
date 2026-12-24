import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Puzzle,
  RotateCcw,
} from 'lucide-react';
import type { AyahItem, GameLevel, SurahMeta } from '../types';
import { LOCAL_SURAH_CONTENT } from '../data/surahs';
import {
  BASMALAH_TEXT,
  shouldShowSeparateBasmalah,
  shuffleArray,
  splitArabicWords,
} from '../utils/quranApi';
import {
  playAyahSolvedSound,
  playCorrectSound,
  playTapSound,
  playWrongSound,
} from '../utils/sound';
import AudioPlayButton from './AudioPlayButton';
import CelebrationBurst from './CelebrationBurst';

interface AyatHilangBoardProps {
  surahMeta: SurahMeta;
  allAyahs: AyahItem[];
  batchStart: number;
  sessionLimit: number;
  level: GameLevel;
  soundEnabled: boolean;
  isPremium?: boolean;
  onRequestUnlock?: (reason?: string) => void;
  onFinish: (mistakes: number, hintsUsed: number, totalAttempts: number, count: number) => void;
}

interface MissingWordOption {
  id: string;
  text: string;
}

const PRAISE_WORDS = ['Tepat!', 'Maa Syaa Allah', 'Hebat!', 'Pintar!', 'Sip!'];
const FALLBACK_SURAHS = [112, 113, 114, 108, 103, 110];

function pickHiddenIndices(wordCount: number): number[] {
  if (wordCount <= 1) return [0];
  if (wordCount <= 3) return [Math.floor(Math.random() * wordCount)];
  // Hide 2 words for longer ayahs, picking non-adjacent if possible
  const indices = shuffleArray(Array.from({ length: wordCount }, (_, i) => i));
  return indices.slice(0, 2).sort((a, b) => a - b);
}

function buildOptions(
  targetWords: string[],
  hiddenIndices: number[],
  allAyahs: AyahItem[],
  surahNumber: number
): MissingWordOption[] {
  const needed = hiddenIndices.map((idx) => targetWords[idx]);
  const used = new Set<string>(needed);

  const distractorPool: string[] = [];
  for (const a of allAyahs) {
    for (const w of splitArabicWords(a.arabic)) {
      if (!used.has(w)) distractorPool.push(w);
    }
  }

  if (distractorPool.length < 4) {
    for (const sNum of FALLBACK_SURAHS) {
      if (sNum === surahNumber) continue;
      for (const a of LOCAL_SURAH_CONTENT[sNum] || []) {
        for (const w of splitArabicWords(a.arabic)) {
          if (!used.has(w)) distractorPool.push(w);
        }
      }
    }
  }

  const uniqueDistractors = Array.from(new Set(distractorPool));
  const desiredCount = hiddenIndices.length === 1 ? 4 : 6;
  const neededDistractors = Math.max(2, desiredCount - needed.length);
  const pickedDistractors = shuffleArray(uniqueDistractors).slice(0, neededDistractors);

  const allTokens: MissingWordOption[] = [...needed, ...pickedDistractors].map((text, idx) => ({
    id: `opt-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  }));

  return shuffleArray(allTokens);
}

export default function AyatHilangBoard({
  surahMeta,
  allAyahs,
  batchStart,
  sessionLimit,
  level,
  soundEnabled,
  isPremium = true,
  onRequestUnlock,
  onFinish,
}: AyatHilangBoardProps) {
  const sessionAyahs = useMemo(
    () => allAyahs.slice(batchStart, batchStart + sessionLimit),
    [allAyahs, batchStart, sessionLimit]
  );

  const [ayahIdx, setAyahIdx] = useState(0);
  const [words, setWords] = useState<string[]>([]);
  const [hiddenIndices, setHiddenIndices] = useState<number[]>([]);
  const [filledMap, setFilledMap] = useState<Record<number, string>>({});
  const [options, setOptions] = useState<MissingWordOption[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [sparkKey, setSparkKey] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [solved, setSolved] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [attempts, setAttempts] = useState(0);

  const currentAyah = sessionAyahs[ayahIdx];

  useEffect(() => {
    setAyahIdx(0);
    setMistakes(0);
    setHintsUsed(0);
    setAttempts(0);
  }, [surahMeta.number, batchStart]);

  const initQuestion = useCallback(
    (ayah: AyahItem | undefined) => {
      if (!ayah) return;
      const wList = splitArabicWords(ayah.arabic);
      const hidden = pickHiddenIndices(wList.length);
      setWords(wList);
      setHiddenIndices(hidden);
      setFilledMap({});
      setOptions(buildOptions(wList, hidden, allAyahs, surahMeta.number));
      setWrongId(null);
      setWrongFlash(false);
      setSparkKey(0);
      setFeedback(null);
      setSolved(false);
    },
    [allAyahs, surahMeta.number]
  );

  useEffect(() => {
    initQuestion(currentAyah);
  }, [currentAyah, initQuestion]);

  if (!currentAyah) return null;

  const remainingHidden = hiddenIndices.filter((i) => filledMap[i] === undefined);
  const activeSlotIdx = remainingHidden[0];

  function handlePick(option: MissingWordOption) {
    if (solved || activeSlotIdx === undefined) return;
    setAttempts((prev) => prev + 1);

    const expectedWord = words[activeSlotIdx];
    if (option.text === expectedWord) {
      const nextFilled = { ...filledMap, [activeSlotIdx]: option.text };
      setFilledMap(nextFilled);
      setOptions((prev) => prev.filter((o) => o.id !== option.id));
      setWrongFlash(false);
      setWrongId(null);

      const doneNow = hiddenIndices.every((i) => nextFilled[i] !== undefined);
      if (doneNow) {
        playAyahSolvedSound(soundEnabled);
        setSolved(true);
        setFeedback({ type: 'ok', text: `Yeay! Kata yang hilang berhasil diisi!` });
      } else {
        playCorrectSound(soundEnabled);
        setSparkKey((k) => k + 1);
        setFeedback({ type: 'ok', text: 'Tepat! Yuk isi satu kata yang masih kosong.' });
      }
    } else {
      playWrongSound(soundEnabled);
      setMistakes((prev) => prev + 1);
      setWrongId(option.id);
      setWrongFlash(true);
      setFeedback({
        type: 'err',
        text: 'Hampir benar! Coba dengarkan bacaan ayatnya lalu pilih kata yang tepat.',
      });
      setTimeout(() => setWrongId(null), 420);
      setTimeout(() => setWrongFlash(false), 520);
    }
  }

  function handleHint() {
    if (solved || activeSlotIdx === undefined) return;
    const expectedWord = words[activeSlotIdx];
    const match = options.find((o) => o.text === expectedWord);
    if (!match) return;

    playTapSound(soundEnabled);
    setHintsUsed((prev) => prev + 1);
    setAttempts((prev) => prev + 1);
    const nextFilled = { ...filledMap, [activeSlotIdx]: match.text };
    setFilledMap(nextFilled);
    setOptions((prev) => prev.filter((o) => o.id !== match.id));
    setFeedback({ type: 'ok', text: 'Bantuan dipakai: satu kata kosong telah diisi.' });
    if (hiddenIndices.every((i) => nextFilled[i] !== undefined)) {
      setSolved(true);
    }
  }

  function handleNext() {
    if (ayahIdx + 1 < sessionAyahs.length) {
      playTapSound(soundEnabled);
      setAyahIdx((prev) => prev + 1);
    } else {
      onFinish(mistakes, hintsUsed, attempts, sessionAyahs.length);
    }
  }

  const progressPct = Math.round(
    ((ayahIdx + (solved ? 1 : 0)) / Math.max(1, sessionAyahs.length)) * 100
  );

  const isLong = words.length > 9;

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 overflow-hidden">
      <div className="shrink-0 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted sm:text-xs">
          <span className="font-display tabular-nums font-semibold">
            Ayat {currentAyah.numberInSurah} ({ayahIdx + 1}/{sessionAyahs.length})
          </span>
          <span className="font-display tabular-nums font-semibold">
            Keliru: {mistakes} · Bantuan: {hintsUsed}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full border border-line bg-surface-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7b67d8] to-[#a18ff0] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Surah name & separate Basmalah aligned on 1 clean row outside the quiz card */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
        <p className="font-display shrink-0 text-xs font-bold text-ink sm:text-sm">
          {surahMeta.name} · Ayat {currentAyah.numberInSurah}
        </p>
        {currentAyah.numberInSurah === 1 && shouldShowSeparateBasmalah(surahMeta.number) && (
          <p
            dir="rtl"
            className="font-arabic-compact shrink-0 whitespace-nowrap text-right text-[clamp(1.05rem,2.6vw,1.48rem)] leading-[1.75] text-play-primary"
          >
            {BASMALAH_TEXT}
          </p>
        )}
      </div>

      {/* Mushaf Card with Missing Word(s) */}
      <div
        className={`relative flex min-h-0 flex-[1.12] flex-col rounded-3xl border-2 bg-surface p-3.5 transition-colors sm:p-5 ${
          solved
            ? 'animate-correct-glow border-emerald-brand/60'
            : wrongFlash
            ? 'border-rose-err/60 shadow-[0_4px_0_#f0d4d1]'
            : 'border-[#dcd4f5] shadow-[0_4px_0_#e6e0f7]'
        }`}
      >
        {sparkKey > 0 && !solved && (
          <CelebrationBurst
            key={`hilang-spark-${sparkKey}`}
            active={true}
            variant="micro"
            label={PRAISE_WORDS[sparkKey % PRAISE_WORDS.length]}
          />
        )}
        <CelebrationBurst active={solved} variant="ayah" label="MasyaAllah! Lengkap!" />

        <div className="flex shrink-0 items-center justify-center gap-2 border-b-2 border-line pb-2.5 sm:justify-between">
          <div className="hidden items-center gap-2 sm:flex">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f1edfc] text-[#6d59c9]">
              <Puzzle className="h-4 w-4" />
            </span>
            <span className="font-display text-xs font-semibold text-ink-muted sm:text-sm">
              Lengkapi kata yang hilang
            </span>
          </div>
          <AudioPlayButton
            globalAyahNumber={currentAyah.globalNumber}
            showLoop={true}
            showRecorder={true}
            isPremium={isPremium}
            onRequestUnlock={onRequestUnlock}
            variant="playroom"
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto py-2">
          <div
            dir="rtl"
            className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5"
          >
            {words.map((w, idx) => {
              const isHidden = hiddenIndices.includes(idx);
              const filled = filledMap[idx];
              const isActiveSlot = idx === activeSlotIdx && !solved;

              if (!isHidden) {
                return (
                  <span
                    key={`word-${idx}`}
                    className={`font-arabic break-words px-1 leading-[1.95] text-ink ${
                      isLong
                        ? 'text-[clamp(1.6rem,3.2vw,2.35rem)]'
                        : 'text-[clamp(1.9rem,4.2vw,2.85rem)]'
                    }`}
                  >
                    {w}
                  </span>
                );
              }

              if (filled) {
                return (
                  <span
                    key={`filled-${idx}`}
                    className={`animate-slot-settle font-arabic whitespace-normal break-words rounded-2xl border-2 border-emerald-brand/55 bg-emerald-tint px-4 py-1.5 leading-[1.75] text-emerald-brand shadow-[0_3px_0_#b5e3d1] ${
                      isLong
                        ? 'text-[clamp(1.5rem,3vw,2.2rem)]'
                        : 'text-[clamp(1.8rem,4vw,2.7rem)]'
                    }`}
                  >
                    {filled}
                  </span>
                );
              }

              return (
                <span
                  key={`blank-${idx}`}
                  className={`inline-flex min-w-[74px] items-center justify-center rounded-2xl border-2 border-dashed px-3.5 py-1.5 transition-colors sm:min-w-[88px] ${
                    isActiveSlot && wrongFlash
                      ? 'animate-shake border-rose-err bg-rose-soft/60 text-rose-err'
                      : isActiveSlot
                      ? 'border-[#6d59c9] bg-[#f1edfc] text-[#6d59c9]'
                      : 'border-line-strong bg-canvas text-ink-subtle'
                  }`}
                >
                  {level === 1 ? (
                    <span className="font-arabic select-none text-2xl text-ink/10 blur-[1.2px] sm:text-3xl">
                      {w}
                    </span>
                  ) : (
                    <span className="font-display text-xl font-bold sm:text-2xl">؟</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Word Choice Bank */}
      <div className="flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-line bg-surface p-3.5 shadow-[0_4px_0_#e4ebe5] sm:p-5">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2">
          <p className="font-display text-xs font-bold text-ink sm:text-sm">
            {solved ? 'Ayat Lengkap Terbaca!' : 'Pilih kata yang hilang'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleHint}
              disabled={solved}
              className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#f0d998] bg-brass-soft px-3 py-1 text-xs font-semibold text-brass-deep disabled:opacity-40"
            >
              <Lightbulb className="h-3.5 w-3.5 text-brass" />
              <span>Bantuan</span>
            </button>
            <button
              type="button"
              onClick={() => initQuestion(currentAyah)}
              className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Acak</span>
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto py-1">
          {!solved ? (
            <div dir="rtl" className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePick(opt)}
                  className={`font-arabic cursor-pointer whitespace-normal break-words rounded-2xl border-2 px-5 py-2.5 leading-[1.75] text-[clamp(1.65rem,3.5vw,2.45rem)] ${
                    wrongId === opt.id
                      ? 'animate-shake border-rose-err bg-rose-soft text-rose-err shadow-[0_3px_0_#e7b4af]'
                      : 'toy-tile border-[#d5cdf0] bg-canvas text-ink hover:border-[#6d59c9] hover:bg-[#f4f1fd]'
                  }`}
                >
                  {opt.text}
                </button>
              ))}
            </div>
          ) : (
            <div className="animate-card-pop w-full max-w-2xl rounded-2xl border-2 border-[#f2dda4] bg-brass-soft/80 px-4 py-3 text-center">
              <p className="font-display text-xs font-bold text-brass-deep">Artinya</p>
              <p className="mt-1 text-sm font-medium leading-relaxed text-ink">
                “{currentAyah.translation}”
              </p>
            </div>
          )}
        </div>

        {/* Fixed Docked Feedback & Action Bar */}
        <div className="mt-2 flex h-10 shrink-0 items-center justify-between gap-3 border-t-2 border-line pt-2">
          {solved ? (
            <div className="font-display flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-emerald-brand sm:text-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span className="truncate">MasyaAllah! Ayat lengkap sempurna!</span>
            </div>
          ) : feedback ? (
            <p
              className={`font-display flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold sm:text-sm ${
                feedback.type === 'ok'
                  ? 'text-emerald-brand'
                  : `${wrongFlash ? 'animate-shake' : ''} text-rose-err`
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{feedback.text}</span>
            </p>
          ) : (
            <span className="font-display truncate text-xs text-ink-subtle sm:text-sm">
              {level === 1 ? `Petunjuk: “${currentAyah.translation}”` : 'Ketuk kata untuk mengisi kotak bertanda tanya'}
            </span>
          )}

          {solved && (
            <button
              type="button"
              onClick={handleNext}
              className="toy-btn-primary font-display inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover sm:text-sm"
            >
              <span>{ayahIdx + 1 < sessionAyahs.length ? 'Lanjut' : 'Lihat Hasil'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
