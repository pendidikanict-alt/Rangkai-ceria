import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  RotateCcw,
  BookOpen,
  Languages,
  Clock,
  Play,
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
const PREVIEW_SECONDS = 4;
const PEEK_SECONDS = 4;

function useIsCompactScreen(): boolean {
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsCompact(e.matches);
    setIsCompact(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isCompact;
}

/**
 * Picks a generous, clearly legible Arabic font size so harakat stay sharp
 * across both short and longer ayahs inside a compact card grid.
 */
function getArabicCardSize(text: string, isCompact: boolean): string {
  const len = text.length;
  if (isCompact) {
    if (len <= 24) return 'text-[clamp(1.65rem,5.4vw,2.1rem)] leading-[1.95]';
    if (len <= 44) return 'text-[clamp(1.42rem,4.4vw,1.8rem)] leading-[1.9]';
    if (len <= 70) return 'text-[clamp(1.22rem,3.6vw,1.5rem)] leading-[1.85]';
    return 'text-[clamp(1.08rem,3vw,1.3rem)] leading-[1.8]';
  }
  if (len <= 24) return 'text-[clamp(1.65rem,3vw,2.35rem)] leading-[1.95]';
  if (len <= 44) return 'text-[clamp(1.42rem,2.6vw,1.95rem)] leading-[1.9]';
  if (len <= 70) return 'text-[clamp(1.24rem,2.1vw,1.65rem)] leading-[1.85]';
  return 'text-[clamp(1.12rem,1.85vw,1.45rem)] leading-[1.8]';
}

export default function MemoryMatchBoard({
  surahMeta,
  allAyahs,
  batchStart,
  level,
  soundEnabled,
  onFinish,
}: MemoryMatchBoardProps) {
  const isCompact = useIsCompactScreen();
  const isHintMode = level === 1;
  const maxPairs = isCompact ? 4 : 6;

  const pairSource = useMemo(() => {
    const slice = allAyahs.slice(batchStart, batchStart + maxPairs);
    return slice.slice(0, Math.min(slice.length, maxPairs));
  }, [allAyahs, batchStart, maxPairs]);

  // Used in Mode Mandiri (shuffled mixed deck with green/yellow card backs)
  const [cards, setCards] = useState<MatchCard[]>([]);
  // Used in Mode Petunjuk (always face-up: Arabic right column, Arti left column)
  const [arabicCards, setArabicCards] = useState<MatchCard[]>([]);
  const [artiCards, setArtiCards] = useState<MatchCard[]>([]);

  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [lastFlippedId, setLastFlippedId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [sparkKey, setSparkKey] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const timersRef = useRef<number[]>([]);
  const countdownIntervalRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const startPreviewTimer = useCallback(
    (seconds: number) => {
      if (countdownIntervalRef.current !== null) {
        window.clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      setPeeking(true);
      setCountdown(seconds);

      let remaining = seconds;
      countdownIntervalRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          if (countdownIntervalRef.current !== null) {
            window.clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setCountdown(0);
          setPeeking(false);
          setFeedback(null);
        } else {
          setCountdown(remaining);
        }
      }, 1000);
    },
    []
  );

  const endPreviewNow = useCallback(() => {
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    playTapSound(soundEnabled);
    setCountdown(0);
    setPeeking(false);
    setFeedback(null);
  }, [soundEnabled]);

  const initBoard = useCallback(() => {
    clearTimers();
    const arList: MatchCard[] = [];
    const idList: MatchCard[] = [];

    for (const a of pairSource) {
      arList.push({
        id: `ar-${a.numberInSurah}`,
        pairId: a.numberInSurah,
        kind: 'arabic',
        text: a.arabic,
        ayahNumber: a.numberInSurah,
      });
      idList.push({
        id: `id-${a.numberInSurah}`,
        pairId: a.numberInSurah,
        kind: 'arti',
        text: a.translation,
        ayahNumber: a.numberInSurah,
      });
    }

    setArabicCards(shuffleArray(arList));
    setArtiCards(shuffleArray(idList));
    setCards(shuffleArray([...arList, ...idList]));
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
    setCountdown(0);

    if (!isHintMode && pairSource.length > 0) {
      // Friendly ~4s preview with visible countdown before cards flip face-down
      startPreviewTimer(PREVIEW_SECONDS);
    } else {
      setPeeking(false);
    }
  }, [pairSource, isHintMode, clearTimers, startPreviewTimer]);

  useEffect(() => {
    initBoard();
  }, [initBoard, surahMeta.number, batchStart]);

  function handlePeek() {
    if (isHintMode || peeking || busy) return;
    playTapSound(soundEnabled);
    setHintsUsed((h) => h + 1);
    setLastFlippedId(null);
    setFeedback({
      type: 'ok',
      text: `Mengintip ${PEEK_SECONDS} detik... ingat letak kartu Ayat & Artinya ya!`,
    });
    startPreviewTimer(PEEK_SECONDS);
  }

  const allDeckCards = isHintMode ? [...arabicCards, ...artiCards] : cards;

  function handleSelectCard(card: MatchCard) {
    if (busy || peeking) return;
    if (matchedPairs.includes(card.pairId)) return;

    // Tapping an already selected card unselects it gently
    if (flippedIds.includes(card.id)) {
      playTapSound(soundEnabled);
      setFlippedIds((prev) => prev.filter((id) => id !== card.id));
      setLastFlippedId(null);
      setFeedback(null);
      return;
    }

    playTapSound(soundEnabled);

    if (flippedIds.length === 1) {
      const first = allDeckCards.find((c) => c.id === flippedIds[0]);
      // If child taps a second card of the SAME type (Ayat+Ayat or Arti+Arti),
      // gently switch selection instead of counting a mistake
      if (first && first.kind === card.kind) {
        setFlippedIds([card.id]);
        setLastFlippedId(card.id);
        setFeedback({
          type: 'ok',
          text:
            card.kind === 'arabic'
              ? 'Sekarang pilih kartu Arti (kuning) yang cocok!'
              : 'Sekarang pilih kartu Ayat (hijau) yang cocok!',
        });
        return;
      }
    }

    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);
    setLastFlippedId(card.id);

    if (nextFlipped.length < 2) {
      setFeedback(null);
      return;
    }

    const first = allDeckCards.find((c) => c.id === nextFlipped[0]);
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
        text: `Kartu Ayat ${first.ayahNumber} cocok! Hebat!`,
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
        text: isHintMode
          ? 'Belum pas! Baca lagi arti & ayatnya lalu coba cocokkan.'
          : 'Belum cocok! Ingat posisi kartunya lalu coba lagi.',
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
    return allDeckCards.find((c) => c.id === lastFlippedId) ?? null;
  }, [allDeckCards, lastFlippedId]);

  const firstSelectedKind = useMemo(() => {
    if (flippedIds.length !== 1) return null;
    return allDeckCards.find((c) => c.id === flippedIds[0])?.kind ?? null;
  }, [allDeckCards, flippedIds]);

  const progressPct = Math.round(
    (matchedPairs.length / Math.max(1, pairSource.length)) * 100
  );

  // Use 4 columns on tablet/desktop (or 3 cols for 3 pairs) in Mode Mandiri
  const desktopColsClass = pairSource.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4';

  function renderFaceUpCard(card: MatchCard, clickable: boolean) {
    const isMatched = matchedPairs.includes(card.pairId);
    const isSelected = flippedIds.includes(card.id);
    const isWrong = wrongIds.includes(card.id);
    const isSameKindDim =
      !isMatched && !isSelected && firstSelectedKind !== null && firstSelectedKind === card.kind;

    const Wrapper = clickable ? 'button' : 'div';

    return (
      <Wrapper
        key={card.id}
        {...(clickable
          ? {
              type: 'button' as const,
              onClick: () => handleSelectCard(card),
              disabled: isMatched || busy || peeking,
            }
          : {})}
        className={`animate-card-pop relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border-2 text-left transition-all sm:rounded-3xl ${
          clickable && !isMatched ? 'cursor-pointer hover:-translate-y-0.5' : ''
        } ${
          isMatched
            ? 'border-play-primary bg-mint-tint text-on-mint-tint shadow-[0_3px_0_#88d9b4]'
            : isWrong
            ? 'animate-shake border-rose-err bg-rose-tint text-on-rose-tint shadow-[0_3px_0_#e7b4af]'
            : isSelected
            ? card.kind === 'arabic'
              ? 'border-emerald-brand bg-[#eafaf3] text-[#0c261d] ring-3 ring-emerald-brand/30 shadow-[0_4px_0_#64bfa0]'
              : 'border-brass bg-[#fff4d4] text-[#2c2208] ring-3 ring-brass/35 shadow-[0_4px_0_#e3b84f]'
            : card.kind === 'arabic'
            ? 'border-[#6cb899] bg-[#fffdf6] text-[#0c261d] shadow-[0_3px_0_#c6e2d5]'
            : 'border-[#e8c66d] bg-[#fffaf0] text-[#2c2208] shadow-[0_3px_0_#ebd598]'
        } ${isSameKindDim ? 'opacity-65' : ''}`}
      >
        {/* Floating Corner Badge so Arabic text gets full card height */}
        <div className="pointer-events-none absolute inset-x-1.5 top-1 z-10 flex items-center justify-between">
          <span
            className={`font-display rounded-md px-1.5 py-0.5 text-[9px] font-bold leading-none sm:text-[10px] ${
              isMatched
                ? 'bg-play-primary text-white'
                : isSelected
                ? card.kind === 'arabic'
                  ? 'bg-emerald-brand text-white'
                  : 'bg-brass text-white'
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
                card.text,
                isCompact
              )}`}
            >
              {card.text}
            </p>
          ) : (
            <p className="my-auto w-full text-center text-[clamp(0.76rem,1.3vw,0.96rem)] font-semibold leading-snug">
              {card.text}
            </p>
          )}
        </div>
      </Wrapper>
    );
  }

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

          {peeking && countdown > 0 ? (
            <span className="font-display inline-flex shrink-0 items-center gap-1 rounded-full bg-brass-soft px-2.5 py-0.5 text-[11px] font-bold text-brass-deep sm:text-xs">
              <Clock className="h-3.5 w-3.5 text-brass" />
              <span className="tabular-nums">Menutup {countdown} dtk</span>
            </span>
          ) : (
            <span className="font-display hidden truncate text-xs font-semibold text-ink-muted md:inline">
              {isHintMode
                ? 'Mode Petunjuk: pasangkan Ayat (kanan) & Arti (kiri)'
                : 'Pilih 1 kartu Ayat (hijau) & 1 kartu Arti (kuning)'}
            </span>
          )}

          {mistakes > 0 && (
            <span className="font-display tabular-nums shrink-0 rounded-full bg-rose-tint px-2 py-0.5 text-[11px] font-bold text-on-rose-tint">
              {mistakes}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isHintMode && peeking && (
            <button
              type="button"
              onClick={endPreviewNow}
              className="font-display inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border-2 border-b-4 border-emerald-brand-deep bg-emerald-brand px-2.5 text-xs font-bold text-white transition-transform duration-150 hover:bg-emerald-brand-hover active:translate-y-0.5 sm:px-3"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Siap!</span>
            </button>
          )}
          {!isHintMode && !peeking && (
            <button
              type="button"
              onClick={handlePeek}
              disabled={busy}
              className="font-display inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border-2 border-b-4 border-sunny-gold bg-sunny-tint px-2.5 text-xs font-bold text-on-sunny-tint transition-transform duration-150 hover:bg-[#ffe2c4] active:translate-y-0.5 disabled:opacity-40 sm:px-3"
            >
              <Eye className="h-3.5 w-3.5 text-brass-deep" />
              <span>Intip {PEEK_SECONDS}d</span>
              {hintsUsed > 0 && <span className="tabular-nums opacity-75">({hintsUsed})</span>}
            </button>
          )}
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

      {/* Mode Petunjuk: Two-column open matching (Arti Left, Arabic Right) */}
      {isHintMode ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
          <div className="grid shrink-0 grid-cols-2 gap-2 px-0.5 sm:gap-3">
            <div className="flex items-center justify-center gap-1.5 rounded-xl bg-brass-soft/80 py-1 text-brass-deep">
              <Languages className="h-3.5 w-3.5" />
              <span className="font-display text-[11px] font-bold sm:text-xs">
                Arti Indonesia
              </span>
            </div>
            <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-soft/85 py-1 text-play-primary">
              <BookOpen className="h-3.5 w-3.5" />
              <span className="font-display text-[11px] font-bold sm:text-xs">
                Ayat Al-Qur&apos;an
              </span>
            </div>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-hidden sm:gap-3">
            {/* Left Column: Arti */}
            <div className="flex min-h-0 flex-col gap-1.5 sm:gap-2">
              {artiCards.map((card) => (
                <div key={card.id} className="flex min-h-0 flex-1">
                  {renderFaceUpCard(card, true)}
                </div>
              ))}
            </div>

            {/* Right Column: Ayat Arab */}
            <div className="flex min-h-0 flex-col gap-1.5 sm:gap-2">
              {arabicCards.map((card) => (
                <div key={card.id} className="flex min-h-0 flex-1">
                  {renderFaceUpCard(card, true)}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Mode Mandiri: Color-coded card backs (Green = Ayat, Yellow = Arti) + 4s preview */
        <div
          className={`grid min-h-0 flex-1 grid-cols-2 gap-1.5 auto-rows-fr sm:gap-2.5 ${desktopColsClass}`}
        >
          {cards.map((card) => {
            const isMatched = matchedPairs.includes(card.pairId);
            const isFlipped = peeking || isMatched || flippedIds.includes(card.id);

            if (!isFlipped) {
              const isArabic = card.kind === 'arabic';
              const isSameKindDim =
                firstSelectedKind !== null && firstSelectedKind === card.kind;

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectCard(card)}
                  className={`toy-tile group flex h-full min-h-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 p-1.5 text-center transition-all sm:gap-1.5 sm:rounded-3xl sm:p-2.5 ${
                    isArabic
                      ? 'border-[#6cb899] bg-gradient-to-br from-[#e3f6ee] via-[#f0fbf6] to-[#d6f0e5] hover:border-emerald-brand'
                      : 'border-[#e8c66d] bg-gradient-to-br from-[#fff3cc] via-[#fffaf0] to-[#ffecad] hover:border-brass'
                  } ${isSameKindDim ? 'opacity-55' : ''}`}
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white transition-transform group-hover:scale-110 sm:h-11 sm:w-11 ${
                      isArabic
                        ? 'text-emerald-brand shadow-[0_2px_0_#b9e0cf]'
                        : 'text-brass-deep shadow-[0_2px_0_#ebd494]'
                    }`}
                  >
                    {isArabic ? (
                      <BookOpen className="h-4.5 w-4.5 sm:h-5.5 sm:w-5.5" />
                    ) : (
                      <Languages className="h-4.5 w-4.5 sm:h-5.5 sm:w-5.5" />
                    )}
                  </span>
                  <span
                    className={`font-display text-xs font-extrabold sm:text-sm ${
                      isArabic ? 'text-play-primary' : 'text-brass-deep'
                    }`}
                  >
                    {isArabic ? 'Ayat' : 'Arti'}
                  </span>
                </button>
              );
            }

            return renderFaceUpCard(card, !isMatched && !peeking);
          })}
        </div>
      )}

      {/* Crystal-Clear Active Card Spotlight + Feedback Strip */}
      <div
        className={`flex min-h-11 shrink-0 items-center justify-center gap-2.5 rounded-2xl border-2 px-3 py-1.5 transition-colors sm:min-h-12 ${
          feedback?.type === 'ok'
            ? 'border-play-primary/40 bg-mint-tint/60'
            : feedback?.type === 'err'
            ? 'border-rose-err/40 bg-rose-tint'
            : peeking
            ? 'border-[#e8c66d] bg-brass-soft/80'
            : activePreviewCard?.kind === 'arabic'
            ? 'border-[#d6c99e] bg-[#fffdf6]'
            : activePreviewCard?.kind === 'arti'
            ? 'border-[#e8c66d]/70 bg-[#fffaf0]'
            : 'border-play-outline/60 bg-play-surface-low/80'
        }`}
      >
        {peeking && countdown > 0 ? (
          <p className="font-display flex items-center justify-center gap-2 text-center text-xs font-bold text-brass-deep sm:text-sm">
            <Clock className="h-4 w-4 shrink-0 text-brass" />
            <span>
              Hafalkan posisi kartu <span className="text-play-primary">Ayat (hijau)</span> &amp;{' '}
              <span>Arti (kuning)</span>! Menutup dalam{' '}
              <strong className="tabular-nums">{countdown} detik</strong>.
            </span>
          </p>
        ) : activePreviewCard && !feedback ? (
          activePreviewCard.kind === 'arabic' ? (
            <div className="flex w-full min-w-0 items-center justify-center gap-2.5">
              <span className="font-display shrink-0 rounded-full bg-emerald-soft px-2 py-0.5 text-[10px] font-bold text-play-primary sm:text-[11px]">
                Ayat dipilih
              </span>
              <p
                dir="rtl"
                className="font-arabic w-full whitespace-normal break-words text-center text-[clamp(1.35rem,2.7vw,1.95rem)] leading-[1.85] text-[#0c261d]"
              >
                {activePreviewCard.text}
              </p>
            </div>
          ) : (
            <div className="flex w-full min-w-0 items-center justify-center gap-2">
              <span className="font-display shrink-0 rounded-full bg-brass-soft px-2 py-0.5 text-[10px] font-bold text-brass-deep sm:text-[11px]">
                Arti dipilih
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
          <span className="font-display text-center text-xs font-medium text-ink-muted sm:text-sm">
            {isHintMode
              ? 'Ketuk 1 kartu Arti (kiri) lalu ketuk 1 kartu Ayat (kanan) yang cocok!'
              : 'Pasangkan 1 kartu hijau (Ayat) dengan 1 kartu kuning (Arti)!'}
          </span>
        )}
      </div>
    </div>
  );
}
