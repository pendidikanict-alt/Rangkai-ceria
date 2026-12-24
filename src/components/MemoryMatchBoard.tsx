import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  RotateCcw,
  Star,
} from 'lucide-react';
import type { AyahItem, GameLevel, SurahMeta } from '../types';
import { shuffleArray } from '../utils/quranApi';
import {
  playAyahSolvedSound,
  playCorrectSound,
  playTapSound,
  playWrongSound,
} from '../utils/sound';
import CelebrationBurst from './CelebrationBurst';

interface MemoryMatchBoardProps {
  surahMeta: SurahMeta;
  allAyahs: AyahItem[];
  batchStart: number;
  level: GameLevel;
  soundEnabled: boolean;
  onFinish: (mistakes: number, hintsUsed: number, totalAttempts: number, count: number) => void;
}

interface MatchCard {
  id: string;
  pairId: number;
  kind: 'arabic' | 'arti';
  text: string;
  ayahNumber: number;
}

const PRAISE_WORDS = ['Cocok!', 'Hebat!', 'Maa Syaa Allah', 'Pintar!'];

/**
 * Picks a generous, clearly legible Arabic font size so harakat stay sharp
 * across both short and longer ayahs inside a compact card grid.
 */
function getArabicCardSize(text: string): string {
  const len = text.length;
  if (len <= 24) return 'text-[clamp(1.6rem,3.2vw,2.35rem)] leading-[1.95]';
  if (len <= 44) return 'text-[clamp(1.4rem,2.7vw,1.95rem)] leading-[1.9]';
  if (len <= 70) return 'text-[clamp(1.22rem,2.2vw,1.65rem)] leading-[1.85]';
  return 'text-[clamp(1.1rem,1.9vw,1.45rem)] leading-[1.8]';
}

export default function MemoryMatchBoard({
  surahMeta,
  allAyahs,
  batchStart,
  level,
  soundEnabled,
  onFinish,
}: MemoryMatchBoardProps) {
  const pairSource = useMemo(() => {
    const slice = allAyahs.slice(batchStart, batchStart + 6);
    return slice.slice(0, Math.min(slice.length, 6));
  }, [allAyahs, batchStart]);

  const [cards, setCards] = useState<MatchCard[]>([]);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [lastFlippedId, setLastFlippedId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [sparkKey, setSparkKey] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const initBoard = useCallback(() => {
    clearTimers();
    const deck: MatchCard[] = [];
    for (const a of pairSource) {
      deck.push({
        id: `ar-${a.numberInSurah}`,
        pairId: a.numberInSurah,
        kind: 'arabic',
        text: a.arabic,
        ayahNumber: a.numberInSurah,
      });
      deck.push({
        id: `id-${a.numberInSurah}`,
        pairId: a.numberInSurah,
        kind: 'arti',
        text: a.translation,
        ayahNumber: a.numberInSurah,
      });
    }
    setCards(shuffleArray(deck));
    setFlippedIds([]);
    setLastFlippedId(null);
    setMatchedPairs([]);
    setWrongIds([]);
    setBusy(false);
    setMistakes(0);
    setHintsUsed(0);
    setAttempts(0);
    setSparkKey(0);
    setFeedback(null);

    if (level === 1 && pairSource.length > 0) {
      // Gentle 1.8s preview for Petunjuk mode
      setPeeking(true);
      schedule(() => setPeeking(false), 1800);
    } else {
      setPeeking(false);
    }
  }, [pairSource, level, clearTimers, schedule]);

  useEffect(() => {
    initBoard();
  }, [initBoard, surahMeta.number, batchStart]);

  function handlePeek() {
    if (peeking || busy) return;
    playTapSound(soundEnabled);
    setHintsUsed((h) => h + 1);
    setPeeking(true);
    setLastFlippedId(null);
    setFeedback({ type: 'ok', text: 'Mengintip sebentar... ingat letak pasangannya ya!' });
    schedule(() => {
      setPeeking(false);
    }, 1800);
  }

  function handleFlip(card: MatchCard) {
    if (busy || peeking) return;
    if (matchedPairs.includes(card.pairId)) return;
    if (flippedIds.includes(card.id)) return;

    playTapSound(soundEnabled);
    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);
    setLastFlippedId(card.id);

    if (nextFlipped.length < 2) {
      setFeedback(null);
      return;
    }

    const first = cards.find((c) => c.id === nextFlipped[0]);
    const second = card;
    if (!first) return;

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setBusy(true);

    if (first.pairId === second.pairId && first.kind !== second.kind) {
      const nextMatched = [...matchedPairs, first.pairId];
      setMatchedPairs(nextMatched);
      setSparkKey((k) => k + 1);
      setFeedback({
        type: 'ok',
        text: `Pasangan Ayat ${first.ayahNumber} cocok! Hebat!`,
      });

      schedule(() => {
        setFlippedIds([]);
        setBusy(false);
        if (nextMatched.length === pairSource.length) {
          playAyahSolvedSound(soundEnabled);
          schedule(() => {
            onFinish(mistakes, hintsUsed, nextAttempts, pairSource.length);
          }, 320);
        } else {
          playCorrectSound(soundEnabled);
        }
      }, 480);
    } else {
      playWrongSound(soundEnabled);
      setMistakes((m) => m + 1);
      setWrongIds([first.id, second.id]);
      setFeedback({
        type: 'err',
        text: 'Belum cocok! Ingat posisi kartunya lalu coba lagi.',
      });

      schedule(() => {
        setFlippedIds([]);
        setWrongIds([]);
        setBusy(false);
      }, 950);
    }
  }

  const activePreviewCard = useMemo(() => {
    if (!lastFlippedId) return null;
    return cards.find((c) => c.id === lastFlippedId) ?? null;
  }, [cards, lastFlippedId]);

  const progressPct = Math.round(
    (matchedPairs.length / Math.max(1, pairSource.length)) * 100
  );

  // Use 4 columns on tablet/desktop (or 3 cols for 3 pairs) for maximum readable card width
  const desktopColsClass = pairSource.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4';

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-1 flex-col gap-1.5 overflow-hidden sm:gap-2">
      {/* Single Slim Merged Status & Action Bar (maximizes vertical room for cards) */}
      <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#cae2f5] bg-surface px-3 py-1.5 shadow-[0_3px_0_#dceaf5] sm:flex-nowrap sm:px-4">
        {sparkKey > 0 && (
          <CelebrationBurst
            key={`match-spark-${sparkKey}`}
            active={true}
            variant="micro"
            label={PRAISE_WORDS[sparkKey % PRAISE_WORDS.length]}
          />
        )}

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="font-display tabular-nums shrink-0 rounded-full bg-sky-tint px-2.5 py-0.5 text-[11px] font-bold text-on-sky-tint sm:text-xs">
            Cocok {matchedPairs.length}/{pairSource.length}
          </span>
          <div className="hidden h-2 w-20 shrink-0 overflow-hidden rounded-full border border-line bg-surface-muted sm:block md:w-28">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-brand to-[#4db8e8] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-display hidden truncate text-xs font-semibold text-ink-muted md:inline">
            Cocokkan ayat Arab dengan artinya
          </span>
          {mistakes > 0 && (
            <span className="font-display tabular-nums shrink-0 rounded-full bg-rose-tint px-2 py-0.5 text-[11px] font-bold text-on-rose-tint">
              {mistakes}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handlePeek}
            disabled={peeking || busy}
            className="font-display inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border-2 border-b-4 border-sunny-gold bg-sunny-tint px-2.5 text-xs font-bold text-on-sunny-tint transition-transform duration-150 hover:bg-[#ffe2c4] active:translate-y-0.5 disabled:opacity-40 sm:px-3"
          >
            <Eye className="h-3.5 w-3.5 text-brass-deep" />
            <span>Intip</span>
            {hintsUsed > 0 && <span className="tabular-nums opacity-75">({hintsUsed})</span>}
          </button>
          <button
            type="button"
            onClick={initBoard}
            className="font-display inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border-2 border-b-4 border-play-outline bg-play-surface-low px-2.5 text-xs font-bold text-ink transition-transform duration-150 hover:bg-[#ede8dc] active:translate-y-0.5 sm:px-3"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Ulang</span>
          </button>
        </div>
      </div>

      {/* Full-Screen Spacious Auto-Fit Cards Grid */}
      <div
        className={`grid min-h-0 flex-1 grid-cols-2 gap-1.5 auto-rows-fr sm:gap-2.5 ${desktopColsClass}`}
      >
        {cards.map((card, idx) => {
          const isMatched = matchedPairs.includes(card.pairId);
          const isFlipped = peeking || isMatched || flippedIds.includes(card.id);
          const isWrong = wrongIds.includes(card.id);

          if (!isFlipped) {
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleFlip(card)}
                className="toy-tile group flex h-full min-h-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#b4d6ef] bg-gradient-to-br from-[#e7f3fc] via-[#f2f9ff] to-[#e4f4ee] p-1.5 text-center transition-all hover:border-sky-brand sm:gap-1.5 sm:rounded-3xl sm:p-2.5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white shadow-[0_2px_0_#d1e5f4] transition-transform group-hover:scale-110 sm:h-10 sm:w-10">
                  <Star className="h-4 w-4 fill-brass text-brass sm:h-5 sm:w-5" />
                </span>
                <span className="font-display tabular-nums text-[11px] font-bold text-sky-brand sm:text-xs">
                  Kartu {idx + 1}
                </span>
              </button>
            );
          }

          return (
            <div
              key={card.id}
              className={`animate-card-pop relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border-2 transition-colors sm:rounded-3xl ${
                isMatched
                  ? 'border-play-primary bg-mint-tint text-on-mint-tint shadow-[0_3px_0_#88d9b4]'
                  : isWrong
                  ? 'animate-shake border-rose-err bg-rose-tint text-on-rose-tint shadow-[0_3px_0_#e7b4af]'
                  : card.kind === 'arabic'
                  ? 'border-[#6cb899] bg-[#fffdf6] text-[#0c261d] shadow-[0_3px_0_#c6e2d5]'
                  : 'border-[#e8c66d] bg-[#fffaf0] text-[#2c2208] shadow-[0_3px_0_#ebd598]'
              }`}
            >
              {/* Floating Corner Badge so Arabic text gets full card height */}
              <div className="pointer-events-none absolute inset-x-1.5 top-1 z-10 flex items-center justify-between">
                <span
                  className={`font-display rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-none sm:text-[10px] ${
                    isMatched
                      ? 'bg-play-primary text-white'
                      : card.kind === 'arabic'
                      ? 'bg-emerald-soft text-play-primary'
                      : 'bg-brass-soft text-brass-deep'
                  }`}
                >
                  {card.kind === 'arabic' ? 'Ayat' : 'Arti'}
                </span>
                {isMatched && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-play-primary" />
                )}
              </div>

              {/* Safe flex-col + my-auto wrapper prevents top clipping of Arabic harakat */}
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pt-5 pb-1.5 sm:px-3 sm:pt-5.5 sm:pb-2">
                {card.kind === 'arabic' ? (
                  <p
                    dir="rtl"
                    className={`font-arabic my-auto w-full whitespace-normal break-words text-center font-normal ${getArabicCardSize(
                      card.text
                    )}`}
                  >
                    {card.text}
                  </p>
                ) : (
                  <p className="my-auto w-full text-center text-[clamp(0.75rem,1.3vw,0.95rem)] font-semibold leading-snug">
                    {card.text}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Crystal-Clear Active Card Spotlight + Feedback Strip */}
      <div
        className={`flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-2xl border-2 px-3 py-1.5 transition-colors sm:min-h-12 ${
          feedback?.type === 'ok'
            ? 'border-play-primary/40 bg-mint-tint/60'
            : feedback?.type === 'err'
            ? 'border-rose-err/40 bg-rose-tint'
            : activePreviewCard?.kind === 'arabic'
            ? 'border-[#d6c99e] bg-[#fffdf6]'
            : activePreviewCard?.kind === 'arti'
            ? 'border-[#e8c66d]/70 bg-[#fffaf0]'
            : 'border-play-outline/60 bg-play-surface-low/80'
        }`}
      >
        {activePreviewCard && !feedback ? (
          activePreviewCard.kind === 'arabic' ? (
            <div className="flex w-full min-w-0 items-center justify-center gap-2.5">
              <span className="font-display shrink-0 rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-bold text-play-primary sm:text-[11px]">
                Bacaan
              </span>
              <p
                dir="rtl"
                className="font-arabic w-full whitespace-normal break-words text-center text-[clamp(1.45rem,2.9vw,2.05rem)] leading-[1.9] text-[#0c261d]"
              >
                {activePreviewCard.text}
              </p>
            </div>
          ) : (
            <div className="flex w-full min-w-0 items-center justify-center gap-2">
              <span className="font-display shrink-0 rounded-full bg-brass-soft px-2 py-0.5 text-[10px] font-bold text-brass-deep sm:text-[11px]">
                Arti
              </span>
              <p className="text-center text-xs font-semibold leading-snug text-[#2c2208] sm:text-sm">
                {activePreviewCard.text}
              </p>
            </div>
          )
        ) : feedback ? (
          <p
            className={`font-display flex items-center justify-center gap-1.5 truncate text-center text-xs font-bold sm:text-sm ${
              feedback.type === 'ok' ? 'text-play-primary' : 'text-rose-err'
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
          <span className="font-display text-xs font-medium text-ink-muted sm:text-sm">
            Pilih dua kartu yang berpasangan — teks akan tampil lebih besar di sini.
          </span>
        )}
      </div>
    </div>
  );
}
