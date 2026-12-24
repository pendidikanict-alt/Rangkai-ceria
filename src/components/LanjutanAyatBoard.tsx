import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  Link2,
  Sparkles,
} from 'lucide-react';
import type { AyahItem, GameLevel, SurahMeta } from '../types';
import { LOCAL_SURAH_CONTENT } from '../data/surahs';
import {
  BASMALAH_TEXT,
  shouldShowSeparateBasmalah,
  shuffleArray,
} from '../utils/quranApi';
import {
  playAyahSolvedSound,
  playTapSound,
  playWrongSound,
} from '../utils/sound';
import AudioPlayButton from './AudioPlayButton';
import CelebrationBurst from './CelebrationBurst';

interface LanjutanAyatBoardProps {
  surahMeta: SurahMeta;
  allAyahs: AyahItem[];
  batchStart: number;
  sessionLimit: number;
  level: GameLevel;
  soundEnabled: boolean;
  onFinish: (mistakes: number, hintsUsed: number, totalAttempts: number, count: number) => void;
}

interface ChoiceItem {
  id: string;
  ayah: AyahItem;
  isCorrect: boolean;
  isExternal?: boolean;
  sourceLabel?: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const PRAISE_LABELS = [
  'MasyaAllah! Lanjutannya Pas!',
  'Hebat! Hafalanmu Kuat!',
  'Maa Syaa Allah!',
  'Pintar! Terus Semangat!',
];

const EXTERNAL_DISTRACTOR_SURAHS = [112, 113, 114, 108, 103, 110, 109];

function buildChoices(
  correctAyah: AyahItem,
  promptAyah: AyahItem,
  allAyahs: AyahItem[],
  surahNumber: number
): ChoiceItem[] {
  const sameSurahPool = allAyahs.filter(
    (a) =>
      a.numberInSurah !== correctAyah.numberInSurah &&
      a.numberInSurah !== promptAyah.numberInSurah
  );

  const selectedDistractors: ChoiceItem[] = shuffleArray(sameSurahPool)
    .slice(0, 3)
    .map((ayah) => ({
      id: `local-${ayah.numberInSurah}`,
      ayah,
      isCorrect: false,
      isExternal: false,
    }));

  // For very short surahs (e.g. Al-Kautsar / Al-Asr / Al-Ikhlas), borrow distinct ayahs cleanly
  if (selectedDistractors.length < 3) {
    const usedTexts = new Set<string>([
      correctAyah.arabic,
      promptAyah.arabic,
      ...selectedDistractors.map((d) => d.ayah.arabic),
    ]);

    const fallbackPool: { ayah: AyahItem; label: string }[] = [];
    for (const sNum of EXTERNAL_DISTRACTOR_SURAHS) {
      if (sNum === surahNumber) continue;
      const list = LOCAL_SURAH_CONTENT[sNum] || [];
      for (const a of list) {
        if (!usedTexts.has(a.arabic)) {
          fallbackPool.push({ ayah: a, label: `QS. ${sNum}:${a.numberInSurah}` });
        }
      }
    }

    for (const item of shuffleArray(fallbackPool)) {
      if (selectedDistractors.length >= 3) break;
      if (usedTexts.has(item.ayah.arabic)) continue;
      usedTexts.add(item.ayah.arabic);
      selectedDistractors.push({
        id: `ext-${item.label}`,
        ayah: item.ayah,
        isCorrect: false,
        isExternal: true,
        sourceLabel: item.label,
      });
    }
  }

  const allOptions: ChoiceItem[] = [
    {
      id: `ok-${correctAyah.numberInSurah}`,
      ayah: correctAyah,
      isCorrect: true,
    },
    ...selectedDistractors,
  ];

  return shuffleArray(allOptions);
}

export default function LanjutanAyatBoard({
  surahMeta,
  allAyahs,
  batchStart,
  sessionLimit,
  level,
  soundEnabled,
  onFinish,
}: LanjutanAyatBoardProps) {
  // Build prompt/next pairs from the current batch
  const pairs = useMemo(() => {
    const maxStart = Math.max(0, allAyahs.length - 1);
    const list: { prompt: AyahItem; next: AyahItem }[] = [];
    for (let i = batchStart; i < Math.min(batchStart + sessionLimit, maxStart); i++) {
      const prompt = allAyahs[i];
      const next = allAyahs[i + 1];
      if (prompt && next) {
        list.push({ prompt, next });
      }
    }
    return list;
  }, [allAyahs, batchStart, sessionLimit]);

  const [qIndex, setQIndex] = useState(0);
  const [choices, setChoices] = useState<ChoiceItem[]>([]);
  const [solved, setSolved] = useState(false);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [lastWrongId, setLastWrongId] = useState<string | null>(null);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [hintUsedThisQ, setHintUsedThisQ] = useState(false);

  const currentPair = pairs[qIndex];

  // Reset when surah/batch changes
  useEffect(() => {
    setQIndex(0);
    setMistakes(0);
    setHintsUsed(0);
    setAttempts(0);
  }, [surahMeta.number, batchStart]);

  const setupQuestion = useCallback(
    (pair: { prompt: AyahItem; next: AyahItem } | undefined) => {
      if (!pair) return;
      setChoices(buildChoices(pair.next, pair.prompt, allAyahs, surahMeta.number));
      setSolved(false);
      setWrongIds([]);
      setEliminatedIds([]);
      setLastWrongId(null);
      setWrongFlash(false);
      setFeedback(null);
      setHintUsedThisQ(false);
    },
    [allAyahs, surahMeta.number]
  );

  useEffect(() => {
    setupQuestion(currentPair);
  }, [currentPair, setupQuestion]);

  if (!currentPair) {
    return (
      <div className="rounded-3xl border-2 border-line bg-surface p-8 text-center shadow-[0_6px_0_#e4ebe5]">
        <p className="font-display text-sm font-semibold text-ink-muted">
          Bagian ini tidak memiliki pasangan lanjutan ayat. Pilih rentang ayat sebelumnya ya!
        </p>
      </div>
    );
  }

  function handleSelect(choice: ChoiceItem) {
    if (solved || eliminatedIds.includes(choice.id)) return;
    setAttempts((prev) => prev + 1);

    if (choice.isCorrect) {
      playAyahSolvedSound(soundEnabled);
      setSolved(true);
      setWrongFlash(false);
      setLastWrongId(null);
      setFeedback({
        type: 'ok',
        text: `Benar! Setelah ayat ${currentPair.prompt.numberInSurah} adalah ayat ${currentPair.next.numberInSurah}.`,
      });
    } else {
      playWrongSound(soundEnabled);
      setMistakes((prev) => prev + 1);
      setWrongIds((prev) => (prev.includes(choice.id) ? prev : [...prev, choice.id]));
      setLastWrongId(choice.id);
      setWrongFlash(true);
      setFeedback({
        type: 'err',
        text: 'Belum pas, coba dengarkan lagi ayat di atas lalu pilih lanjutan lainnya!',
      });
      setTimeout(() => setLastWrongId(null), 420);
      setTimeout(() => setWrongFlash(false), 520);
    }
  }

  function handleHint() {
    if (solved || hintUsedThisQ) return;
    const wrongActive = choices.filter(
      (c) => !c.isCorrect && !wrongIds.includes(c.id) && !eliminatedIds.includes(c.id)
    );
    if (wrongActive.length === 0) return;

    playTapSound(soundEnabled);
    const toRemove = shuffleArray(wrongActive)
      .slice(0, Math.min(2, wrongActive.length))
      .map((c) => c.id);
    setEliminatedIds((prev) => [...prev, ...toRemove]);
    setHintsUsed((prev) => prev + 1);
    setHintUsedThisQ(true);
    setFeedback({
      type: 'ok',
      text: 'Bantuan dipakai: pilihan yang kurang tepat dikurangi.',
    });
  }

  function handleNext() {
    if (qIndex + 1 < pairs.length) {
      playTapSound(soundEnabled);
      setQIndex((prev) => prev + 1);
    } else {
      onFinish(mistakes, hintsUsed, attempts, pairs.length);
    }
  }

  const progressPct = Math.round(((qIndex + (solved ? 1 : 0)) / Math.max(1, pairs.length)) * 100);

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 overflow-hidden">
      {/* Slim Progress Row */}
      <div className="shrink-0 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted sm:text-xs">
          <span className="font-display tabular-nums font-semibold">
            Ayat {currentPair.prompt.numberInSurah} → {currentPair.next.numberInSurah} · Soal{' '}
            {qIndex + 1}/{pairs.length}
          </span>
          <span className="font-display tabular-nums font-semibold">
            Keliru: {mistakes} · Bantuan: {hintsUsed}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full border border-line bg-surface-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-coral to-[#f1947c] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Surah name & separate Basmalah aligned on 1 clean row outside the prompt card */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
        <p className="font-display shrink-0 text-xs font-bold text-ink sm:text-sm">
          {surahMeta.name} · Ayat {currentPair.prompt.numberInSurah}
        </p>
        {currentPair.prompt.numberInSurah === 1 && shouldShowSeparateBasmalah(surahMeta.number) && (
          <p
            dir="rtl"
            className="font-arabic-compact shrink-0 whitespace-nowrap text-right text-[clamp(1.05rem,2.6vw,1.48rem)] leading-[1.75] text-play-primary"
          >
            {BASMALAH_TEXT}
          </p>
        )}
      </div>

      {/* Prompt Card */}
      <div
        className={`relative flex min-h-0 flex-[1.05] flex-col rounded-3xl border-2 bg-surface p-3 transition-colors sm:p-4 ${
          solved
            ? 'animate-correct-glow border-emerald-brand/60'
            : wrongFlash
            ? 'border-rose-err/60 shadow-[0_4px_0_#f0d4d1]'
            : 'border-[#f3d1cd] shadow-[0_4px_0_#f0ddd9]'
        }`}
      >
        <CelebrationBurst
          active={solved}
          variant="ayah"
          label={PRAISE_LABELS[qIndex % PRAISE_LABELS.length]}
        />

        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-line pb-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-soft text-coral">
              <Link2 className="h-4 w-4" />
            </span>
            <span className="font-display text-xs font-semibold text-ink-muted sm:text-sm">
              Pilih lanjutan ayatnya
            </span>
          </div>
          <AudioPlayButton globalAyahNumber={currentPair.prompt.globalNumber} variant="playroom" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-y-auto py-2">
          {/* Given Ayah */}
          <div className="rounded-2xl border-2 border-[#efe3dc] bg-canvas/70 px-4 py-2.5">
            <p
              dir="rtl"
              className="font-arabic w-full whitespace-normal break-words text-center text-[clamp(1.55rem,3.5vw,2.4rem)] leading-[1.95] text-ink"
            >
              {currentPair.prompt.arabic}
            </p>
            {(level === 1 || solved) && (
              <p className="mt-1 text-center text-xs leading-snug text-ink-muted sm:text-sm">
                “{currentPair.prompt.translation}”
              </p>
            )}
          </div>

          {/* Connector pill */}
          <div className="flex shrink-0 justify-center">
            <span className="font-display inline-flex items-center gap-1 rounded-xl border-2 border-[#f3d1cd] bg-rose-soft px-2.5 py-0.5 text-[11px] font-bold text-coral">
              <Sparkles className="h-3 w-3" />
              <span>Ayat {currentPair.next.numberInSurah} adalah...</span>
            </span>
          </div>

          {/* Target Continuation Slot */}
          <div
            className={`min-h-[60px] rounded-2xl border-2 px-4 py-2 transition-all ${
              solved
                ? 'animate-slot-settle border-emerald-brand/60 bg-emerald-tint shadow-[0_3px_0_#b5e3d1]'
                : wrongFlash
                ? 'animate-shake border-dashed border-rose-err bg-rose-soft/60'
                : 'flex items-center justify-center border-dashed border-coral/60 bg-rose-soft/25'
            }`}
          >
            {solved ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display inline-flex items-center gap-1 text-xs font-bold text-emerald-brand">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Ayat {currentPair.next.numberInSurah}</span>
                  </span>
                  <AudioPlayButton globalAyahNumber={currentPair.next.globalNumber} />
                </div>
                <p
                  dir="rtl"
                  className="font-arabic w-full whitespace-normal break-words text-center text-[clamp(1.45rem,3vw,2.15rem)] leading-[1.95] text-ink"
                >
                  {currentPair.next.arabic}
                </p>
              </div>
            ) : (
              <p className="font-display text-center text-xs font-semibold text-ink-subtle sm:text-sm">
                Pilih lanjutan ayat {currentPair.next.numberInSurah} dari 4 kotak di bawah!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Choices Bank */}
      <div className="flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-line bg-surface p-3 shadow-[0_4px_0_#e4ebe5] sm:p-4">
        <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
          <p className="font-display text-xs font-bold text-ink sm:text-sm">
            Pilihan Lanjutan Ayat
          </p>
          <button
            type="button"
            onClick={handleHint}
            disabled={solved || hintUsedThisQ}
            className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#f0d998] bg-brass-soft px-3 py-1 text-xs font-semibold text-brass-deep disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Lightbulb className="h-3.5 w-3.5 text-brass" />
            <span>50/50</span>
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 sm:auto-rows-fr sm:gap-2.5">
          {choices.map((choice, idx) => {
            const isEliminated = eliminatedIds.includes(choice.id);
            const isWrong = wrongIds.includes(choice.id);
            const isShaking = lastWrongId === choice.id;

            let cardStyle =
              'toy-tile border-[#e6d6d0] bg-canvas text-ink hover:border-coral hover:bg-rose-soft/35';
            if (solved && choice.isCorrect) {
              cardStyle =
                'border-emerald-brand bg-emerald-tint text-emerald-brand shadow-[0_3px_0_#b2e0cd]';
            } else if (solved) {
              cardStyle = 'border-line bg-canvas/50 text-ink-subtle opacity-55';
            } else if (isEliminated) {
              cardStyle =
                'border-dashed border-line bg-canvas/40 text-ink-subtle opacity-35 cursor-not-allowed';
            } else if (isWrong) {
              cardStyle = `${isShaking ? 'animate-shake' : ''} border-rose-err/60 bg-rose-soft text-rose-err shadow-[0_3px_0_#e7b4af]`;
            }

            return (
              <button
                key={choice.id}
                type="button"
                disabled={solved || isEliminated}
                onClick={() => handleSelect(choice)}
                className={`flex h-full min-h-[64px] cursor-pointer flex-col justify-center gap-1 rounded-2xl border-2 px-3.5 py-2 text-right transition-all ${cardStyle} disabled:cursor-default`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`font-display flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                      solved && choice.isCorrect
                        ? 'bg-emerald-brand text-white'
                        : isWrong && !solved
                        ? 'bg-rose-err text-white'
                        : 'border border-[#f0d1cd] bg-surface text-coral'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>
                  {solved && choice.isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-brand" />
                  )}
                  {isWrong && !solved && (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-err" />
                  )}
                </div>

                <p
                  dir="rtl"
                  className="font-arabic-compact w-full whitespace-normal break-words text-right text-[clamp(1.3rem,2.6vw,1.8rem)] leading-[1.85]"
                >
                  {choice.ayah.arabic}
                </p>
              </button>
            );
          })}
        </div>

        {/* Fixed Docked Feedback & Action Bar */}
        <div className="mt-2 flex h-10 shrink-0 items-center justify-between gap-3 border-t-2 border-line pt-2">
          {feedback ? (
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
            <span className="font-display text-xs text-ink-subtle sm:text-sm">
              Ketuk salah satu kotak A–D di atas ya!
            </span>
          )}

          {solved && (
            <button
              type="button"
              onClick={handleNext}
              className="toy-btn-primary font-display inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover sm:text-sm"
            >
              <span>{qIndex + 1 < pairs.length ? 'Lanjut' : 'Lihat Hasil'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
