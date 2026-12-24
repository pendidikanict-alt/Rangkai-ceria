import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Puzzle,
  ListOrdered,
  Link2,
  HelpCircle,
  LayoutGrid,
  Sparkles,
  Check,
  Shuffle,
} from 'lucide-react';
import { ALL_SURAHS, getSurahMeta } from '../data/surahs';
import BatchRangeSelector from '../components/BatchRangeSelector';
import { MUTASYABIHAT_QUESTIONS } from '../data/mutasyabihat';
import type { AyahItem, GameLevel, PlayerProfile, SusunSubMode } from '../types';
import { FREE_SURAH_NUMBERS } from '../utils/access';
import {
  BASMALAH_TEXT,
  fetchSurahAyahs,
  shouldShowSeparateBasmalah,
  shuffleArray,
  splitArabicWords,
} from '../utils/quranApi';
import {
  playAyahSolvedSound,
  playCompleteSound,
  playCorrectSound,
  playMumtazFanfare,
  playTapSound,
  playWrongSound,
} from '../utils/sound';
import AudioPlayButton from '../components/AudioPlayButton';
import SurahPicker from '../components/SurahPicker';
import SessionVictoryCard from '../components/SessionVictoryCard';
import CelebrationBurst from '../components/CelebrationBurst';
import LanjutanAyatBoard from '../components/LanjutanAyatBoard';
import AyatHilangBoard from '../components/AyatHilangBoard';
import MemoryMatchBoard from '../components/MemoryMatchBoard';

interface SusunAyatViewProps {
  profile: PlayerProfile;
  isPremium: boolean;
  initialSurah: number;
  initialSubMode: SusunSubMode;
  initialLevel: GameLevel;
  onBackToMenu: () => void;
  onToggleSound: () => void;
  onSelectSurah?: (surahNumber: number) => void;
  onCompleteSurah: (
    surahNumber: number,
    level: GameLevel,
    stars: number,
    accuracy: number,
    ayahsCount: number,
    isPerfect?: boolean
  ) => void;
  onMutasyabihatAnswer: (isCorrect: boolean) => void;
  onOpenAwards: () => void;
  onRequestUnlock: (reason?: string) => void;
}

interface WordToken {
  id: string;
  text: string;
  targetIndex: number;
}

const SESSION_LIMIT = 7;
const PRAISE_WORDS = ['Tepat!', 'Maa Syaa Allah', 'Hebat!', 'Pintar!', 'Sip!'];
const PASTEL_TILE_CLASSES = [
  'bg-mint-tint text-on-mint-tint border-play-primary/50 hover:bg-[#aafad0]',
  'bg-sunny-tint text-on-sunny-tint border-sunny-gold hover:bg-[#ffe2c4]',
  'bg-lavender-tint text-on-lavender-tint border-play-outline hover:bg-[#e6dcff]',
  'bg-sky-tint text-on-sky-tint border-sky-rim hover:bg-[#d5e9ff]',
] as const;

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function toArabicDigits(num: number): string {
  return String(num)
    .split('')
    .map((d) => ARABIC_DIGITS[Number(d)] ?? d)
    .join('');
}

export default function SusunAyatView({
  profile,
  isPremium,
  initialSurah,
  initialSubMode,
  initialLevel,
  onBackToMenu,
  onToggleSound,
  onSelectSurah,
  onCompleteSurah,
  onMutasyabihatAnswer,
  onOpenAwards,
  onRequestUnlock,
}: SusunAyatViewProps) {
  const [subMode, setSubMode] = useState<SusunSubMode>(initialSubMode);
  const [surahNumber, setSurahNumber] = useState<number>(initialSurah);
  const [level, setLevel] = useState<GameLevel>(initialLevel);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Loaded ayahs state
  const [allAyahs, setAllAyahs] = useState<AyahItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchStart, setBatchStart] = useState(0);

  // Mode: Susun Kata state
  const [ayahIndex, setAyahIndex] = useState(0);
  const [targetWords, setTargetWords] = useState<string[]>([]);
  const [bankWords, setBankWords] = useState<WordToken[]>([]);
  const [placedWords, setPlacedWords] = useState<WordToken[]>([]);
  const [wrongTokenId, setWrongTokenId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [ayahSolved, setAyahSolved] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [totalPlacements, setTotalPlacements] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [solvedAyahNums, setSolvedAyahNums] = useState<number[]>([]);
  const autoAdvanceRef = useRef<number | null>(null);
  const activeAyahRef = useRef<HTMLSpanElement | null>(null);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceRef.current !== null) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }
  }, []);

  useEffect(() => clearAutoAdvance, [clearAutoAdvance]);

  // Mode: Susun Urutan Ayat state
  const [orderPool, setOrderPool] = useState<AyahItem[]>([]);
  const [orderPlaced, setOrderPlaced] = useState<AyahItem[]>([]);
  const [wrongOrderNum, setWrongOrderNum] = useState<number | null>(null);

  // Mode: Mutasyabihat state
  const [mutIndex, setMutIndex] = useState(0);
  const [mutSelected, setMutSelected] = useState<number | null>(null);
  const [mutStreak, setMutStreak] = useState(0);
  const [mutScore, setMutScore] = useState(0);

  // Per-tap celebration & warning visual states
  const [sparkKey, setSparkKey] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [lanjutanCount, setLanjutanCount] = useState(0);

  const surahMeta = useMemo(() => getSurahMeta(surahNumber), [surahNumber]);

  const sessionAyahs = useMemo(() => {
    return allAyahs.slice(batchStart, batchStart + SESSION_LIMIT);
  }, [allAyahs, batchStart]);

  const currentAyah = sessionAyahs[ayahIndex];

  // Fetch surah ayahs
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    clearAutoAdvance();
    setBatchStart(0);
    setAyahIndex(0);
    setSessionDone(false);
    setSolvedAyahNums([]);
    setMistakes(0);
    setHintsUsed(0);
    setTotalPlacements(0);

    fetchSurahAyahs(surahNumber)
      .then((data) => {
        if (!active) return;
        setAllAyahs(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setErrorMsg(err.message || 'Tidak dapat memuat ayat surah ini.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [surahNumber]);

  // Setup Kata board when currentAyah changes
  const initKataBoard = useCallback((ayah: AyahItem | undefined) => {
    if (!ayah) return;
    const words = splitArabicWords(ayah.arabic);
    const tokens: WordToken[] = words.map((text, idx) => ({
      id: `${ayah.numberInSurah}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      targetIndex: idx,
    }));
    setTargetWords(words);
    setBankWords(shuffleArray(tokens));
    setPlacedWords([]);
    setWrongTokenId(null);
    setFeedback(null);
    setAyahSolved(false);
    setSparkKey(0);
    setWrongFlash(false);
  }, []);

  // Setup Urutan board when sessionAyahs change
  const initOrderBoard = useCallback((ayahs: AyahItem[]) => {
    const slice = ayahs.slice(0, Math.min(ayahs.length, 6));
    setOrderPool(shuffleArray(slice));
    setOrderPlaced([]);
    setWrongOrderNum(null);
    setFeedback(null);
  }, []);

  useEffect(() => {
    clearAutoAdvance();
    if (subMode === 'kata') {
      initKataBoard(currentAyah);
      // Gently bring active ayah into view inside the Mushaf sheet on compact viewports
      window.requestAnimationFrame(() => {
        activeAyahRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    } else if (subMode === 'urutan') {
      initOrderBoard(sessionAyahs);
      setSessionDone(false);
      setMistakes(0);
      setHintsUsed(0);
      setTotalPlacements(0);
    }
  }, [subMode, currentAyah, sessionAyahs, initKataBoard, initOrderBoard, clearAutoAdvance]);

  // Sync props if user clicked a different mode from Home
  useEffect(() => {
    setSurahNumber(initialSurah);
    setSubMode(initialSubMode);
    setLevel(initialLevel);
  }, [initialSurah, initialSubMode, initialLevel]);

  function finishSession(finalMistakes: number, finalHints: number, finalPlacements: number, count: number) {
    const accuracy = Math.max(
      50,
      Math.round(((Math.max(1, finalPlacements - finalMistakes)) / Math.max(1, finalPlacements)) * 100)
    );
    const isPerfect = finalMistakes === 0 && finalHints === 0;
    const stars = isPerfect ? 3 : accuracy >= 92 && finalHints <= 1 ? 3 : accuracy >= 75 ? 2 : 1;
    setSessionDone(true);
    if (isPerfect) {
      playMumtazFanfare(profile.soundEnabled);
    } else {
      playCompleteSound(profile.soundEnabled);
    }
    onCompleteSurah(surahNumber, level, stars, accuracy, count, isPerfect);
  }

  function completeActiveKataAyah(
    ayahNum: number,
    nextMistakes: number,
    nextHints: number,
    nextPlacements: number
  ) {
    const updatedSolved = solvedAyahNums.includes(ayahNum)
      ? solvedAyahNums
      : [...solvedAyahNums, ayahNum];
    setSolvedAyahNums(updatedSolved);
    setAyahSolved(true);
    clearAutoAdvance();

    const nextUnsolvedIdx = sessionAyahs.findIndex(
      (a, idx) => idx > ayahIndex && !updatedSolved.includes(a.numberInSurah)
    );
    const fallbackUnsolvedIdx = sessionAyahs.findIndex(
      (a) => !updatedSolved.includes(a.numberInSurah)
    );
    const targetNextIdx = nextUnsolvedIdx !== -1 ? nextUnsolvedIdx : fallbackUnsolvedIdx;

    if (targetNextIdx !== -1) {
      setFeedback({
        type: 'ok',
        text: `MasyaAllah! Ayat ${ayahNum} terisi — lanjut otomatis...`,
      });
      autoAdvanceRef.current = window.setTimeout(() => {
        autoAdvanceRef.current = null;
        setAyahIndex(targetNextIdx);
      }, 950);
    } else {
      setFeedback({
        type: 'ok',
        text: 'MasyaAllah! Seluruh lembar mushaf lengkap terisi!',
      });
      autoAdvanceRef.current = window.setTimeout(() => {
        autoAdvanceRef.current = null;
        finishSession(nextMistakes, nextHints, nextPlacements, sessionAyahs.length);
      }, 1150);
    }
  }

  function handleWordPick(token: WordToken) {
    if (ayahSolved || !currentAyah) return;
    const expectedIndex = placedWords.length;
    const expectedText = targetWords[expectedIndex];
    const nextPlacements = totalPlacements + 1;
    setTotalPlacements(nextPlacements);

    if (token.text === expectedText) {
      const nextPlaced = [...placedWords, token];
      const nextBank = bankWords.filter((w) => w.id !== token.id);
      setPlacedWords(nextPlaced);
      setBankWords(nextBank);
      setWrongTokenId(null);
      setWrongFlash(false);

      if (nextPlaced.length === targetWords.length) {
        playAyahSolvedSound(profile.soundEnabled);
        completeActiveKataAyah(currentAyah.numberInSurah, mistakes, hintsUsed, nextPlacements);
      } else {
        playCorrectSound(profile.soundEnabled);
        setSparkKey((k) => k + 1);
        setFeedback({ type: 'ok', text: 'Tepat! Kata otomatis mengisi mushaf.' });
      }
    } else {
      playWrongSound(profile.soundEnabled);
      setMistakes((prev) => prev + 1);
      setWrongTokenId(token.id);
      setWrongFlash(true);
      setFeedback({
        type: 'err',
        text: `Hampir benar! Cari kata ke-${expectedIndex + 1} dari kanan.`,
      });
      setTimeout(() => setWrongTokenId(null), 420);
      setTimeout(() => setWrongFlash(false), 520);
    }
  }

  function handleKataHint() {
    if (ayahSolved || !currentAyah) return;
    const expectedIndex = placedWords.length;
    const expectedText = targetWords[expectedIndex];
    const match = bankWords.find((w) => w.text === expectedText);
    if (!match) return;

    playTapSound(profile.soundEnabled);
    const nextHints = hintsUsed + 1;
    const nextPlacements = totalPlacements + 1;
    setHintsUsed(nextHints);
    setTotalPlacements(nextPlacements);
    const nextPlaced = [...placedWords, match];
    setPlacedWords(nextPlaced);
    setBankWords(bankWords.filter((w) => w.id !== match.id));

    if (nextPlaced.length === targetWords.length) {
      playAyahSolvedSound(profile.soundEnabled);
      completeActiveKataAyah(currentAyah.numberInSurah, mistakes, nextHints, nextPlacements);
    } else {
      setFeedback({ type: 'ok', text: `Bantuan: kata ke-${expectedIndex + 1} terisi di mushaf.` });
    }
  }

  function handleNextAyah() {
    clearAutoAdvance();
    if (ayahIndex + 1 < sessionAyahs.length) {
      setAyahIndex((prev) => prev + 1);
      playTapSound(profile.soundEnabled);
    } else {
      finishSession(mistakes, hintsUsed, totalPlacements, sessionAyahs.length);
    }
  }

  function handleOrderPick(ayah: AyahItem) {
    const targetSlice = sessionAyahs.slice(0, Math.min(sessionAyahs.length, 6));
    const expected = targetSlice[orderPlaced.length];
    if (!expected) return;

    const nextPlacements = totalPlacements + 1;
    setTotalPlacements(nextPlacements);

    if (ayah.numberInSurah === expected.numberInSurah) {
      const nextPlaced = [...orderPlaced, ayah];
      setOrderPlaced(nextPlaced);
      setOrderPool((prev) => prev.filter((item) => item.numberInSurah !== ayah.numberInSurah));
      setSparkKey((k) => k + 1);
      setWrongFlash(false);
      setFeedback({ type: 'ok', text: `Benar! Itu adalah ayat ke-${ayah.numberInSurah}.` });

      if (nextPlaced.length === targetSlice.length) {
        playAyahSolvedSound(profile.soundEnabled);
        setTimeout(() => {
          finishSession(mistakes, hintsUsed, nextPlacements, targetSlice.length);
        }, 560);
      } else {
        playCorrectSound(profile.soundEnabled);
      }
    } else {
      playWrongSound(profile.soundEnabled);
      setMistakes((prev) => prev + 1);
      setWrongOrderNum(ayah.numberInSurah);
      setWrongFlash(true);
      setFeedback({
        type: 'err',
        text: `Urutan belum tepat. Cari lanjutan ayat ke-${expected.numberInSurah}.`,
      });
      setTimeout(() => setWrongOrderNum(null), 420);
      setTimeout(() => setWrongFlash(false), 520);
    }
  }

  function handleReplaySession() {
    clearAutoAdvance();
    setSessionDone(false);
    setAyahIndex(0);
    setSolvedAyahNums([]);
    setMistakes(0);
    setHintsUsed(0);
    setTotalPlacements(0);
    if (subMode === 'kata') initKataBoard(sessionAyahs[0]);
    if (subMode === 'urutan') initOrderBoard(sessionAyahs);
  }

  function handleNextSurah() {
    if (!isPremium) {
      const idx = FREE_SURAH_NUMBERS.indexOf(surahNumber);
      const next = FREE_SURAH_NUMBERS[(idx + 1) % FREE_SURAH_NUMBERS.length];
      setSurahNumber(next);
      onSelectSurah?.(next);
      return;
    }
    const idx = ALL_SURAHS.findIndex((s) => s.number === surahNumber);
    const next = ALL_SURAHS[(idx + 1) % ALL_SURAHS.length];
    setSurahNumber(next.number);
    onSelectSurah?.(next.number);
  }

  // Computed stats for Victory Card
  const finalAccuracy = Math.max(
    50,
    Math.round((Math.max(1, totalPlacements - mistakes) / Math.max(1, totalPlacements)) * 100)
  );
  const finalStars = finalAccuracy >= 92 && hintsUsed <= 1 ? 3 : finalAccuracy >= 75 ? 2 : 1;

  // Mutasyabihat current question
  const currentMut = MUTASYABIHAT_QUESTIONS[mutIndex];

  function handleMutSelect(idx: number) {
    if (mutSelected !== null) return;
    setMutSelected(idx);
    const chosen = currentMut.options[idx];
    const isRight =
      chosen.surahNumber === currentMut.correctSurahNumber &&
      chosen.ayahNumber === currentMut.correctAyah;

    if (isRight) {
      playAyahSolvedSound(profile.soundEnabled);
      setMutStreak((s) => s + 1);
      setMutScore((s) => s + 1);
      setSparkKey((k) => k + 1);
    } else {
      playWrongSound(profile.soundEnabled);
      setMutStreak(0);
    }
    onMutasyabihatAnswer(isRight);
  }

  function handleNextMut() {
    playTapSound(profile.soundEnabled);
    setMutSelected(null);
    setMutIndex((prev) => (prev + 1) % MUTASYABIHAT_QUESTIONS.length);
  }

  const orderTargets = sessionAyahs.slice(0, Math.min(sessionAyahs.length, 6));
  const isLongKata = targetWords.length > 9;
  const wordSizeClass = isLongKata
    ? 'text-[clamp(1.22rem,2.4vw,1.8rem)]'
    : 'text-[clamp(1.4rem,2.85vw,2.1rem)]';

  const activeModeMeta: Record<
    SusunSubMode,
    { label: string; Icon: typeof Puzzle; badge: string }
  > = {
    kata: {
      label: 'Susun Kata',
      Icon: Puzzle,
      badge: 'border-[#b4e2cf] bg-emerald-tint text-emerald-brand-deep',
    },
    urutan: {
      label: 'Urutan Ayat',
      Icon: ListOrdered,
      badge: 'border-[#b4d7f2] bg-sky-soft text-sky-deep',
    },
    lanjutan: {
      label: 'Sambung Ayat',
      Icon: Link2,
      badge: 'border-[#f2c4bf] bg-rose-soft text-[#b84b42]',
    },
    hilang: {
      label: 'Lengkapi Kata',
      Icon: HelpCircle,
      badge: 'border-[#cfc5f5] bg-[#f2eefe] text-[#503ca8]',
    },
    pasangan: {
      label: 'Balik Kartu Ayat',
      Icon: LayoutGrid,
      badge: 'border-[#a8dfd6] bg-[#e6f8f5] text-[#0b6e61]',
    },
    mutasyabihat: {
      label: 'Ayat Serupa',
      Icon: Sparkles,
      badge: 'border-[#f0d17f] bg-brass-soft text-brass-deep',
    },
  };
  const ModeIcon = activeModeMeta[subMode].Icon;

  return (
    <div className="animate-page-enter flex h-full min-h-0 flex-1 flex-col gap-1.5 overflow-hidden py-1.5 sm:gap-2 sm:py-2">
      {/* Unified Slim Playroom Top Bar (Single crisp row on sm+, neat 2-line grid on phone) */}
      <div className="flex shrink-0 flex-col gap-1 border-b-2 border-play-outline/60 pb-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <div className="flex min-w-0 items-center justify-between gap-1.5 sm:justify-start">
          <button
            type="button"
            onClick={onBackToMenu}
            className="font-display inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border-2 border-b-[3px] border-play-outline bg-play-surface-low px-2.5 text-xs font-bold text-ink transition-transform duration-150 hover:bg-[#ede8dc] active:translate-y-0.5 sm:h-9 sm:px-3"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-play-primary sm:h-4 sm:w-4" />
            <span>Menu</span>
          </button>

          <div className="font-display hidden h-9 shrink-0 items-center gap-1.5 rounded-full bg-play-primary px-3 text-xs font-bold text-white sm:inline-flex">
            <ModeIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{activeModeMeta[subMode].label}</span>
          </div>

          {subMode !== 'mutasyabihat' ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="font-display inline-flex h-8 min-w-0 cursor-pointer items-center gap-1 rounded-full border-2 border-b-[3px] border-play-primary/40 bg-mint-tint px-2.5 text-xs font-bold text-on-mint-tint transition-transform duration-150 hover:bg-[#aafad0] active:translate-y-0.5 sm:h-9 sm:px-3"
            >
              <span className="truncate">
                QS. {surahMeta.name} ({surahMeta.number})
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            </button>
          ) : (
            <div className="font-display inline-flex h-8 min-w-0 items-center gap-2 rounded-full border-2 border-b-[3px] border-sky-rim bg-sky-tint px-3 text-xs font-bold text-on-sky-tint sm:h-9">
              <span className="tabular-nums truncate">
                Soal {mutIndex + 1}/{MUTASYABIHAT_QUESTIONS.length} · Benar {mutScore}
              </span>
            </div>
          )}

          {/* Mobile Speaker Button */}
          <button
            type="button"
            onClick={() => {
              if (!profile.soundEnabled) playCorrectSound(true);
              onToggleSound();
            }}
            aria-label={profile.soundEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            aria-pressed={profile.soundEnabled}
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-b-[3px] transition-transform duration-150 active:translate-y-0.5 sm:hidden ${
              profile.soundEnabled
                ? 'border-sky-rim bg-sky-tint text-on-sky-tint'
                : 'border-play-outline bg-play-surface-low text-ink-subtle'
            }`}
          >
            {profile.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex min-w-0 items-center justify-between gap-1.5 sm:justify-end">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <div className="font-display inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-play-primary px-2.5 text-[11px] font-bold text-white sm:hidden">
              <ModeIcon className="h-3 w-3 shrink-0" />
              <span>{activeModeMeta[subMode].label}</span>
            </div>

            {subMode !== 'mutasyabihat' && (
              <BatchRangeSelector
                totalAyahs={allAyahs.length}
                sessionLimit={SESSION_LIMIT}
                batchStart={batchStart}
                surahName={surahMeta.name}
                variant="playroom"
                onSelectBatch={(start, offset = 0) => {
                  clearAutoAdvance();
                  setBatchStart(start);
                  setAyahIndex(offset);
                  setSolvedAyahNums([]);
                  setSessionDone(false);
                }}
              />
            )}

            {subMode === 'mutasyabihat' && (
              <span className="font-display tabular-nums truncate rounded-full bg-sunny-tint px-2.5 py-0.5 text-[11px] font-bold text-on-sunny-tint sm:text-xs">
                {currentMut.juzGroup} · Beruntun: {mutStreak}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {subMode !== 'mutasyabihat' && (
              <div
                role="tablist"
                aria-label="Mode kotak bantuan"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full border-2 border-play-outline bg-play-surface-low p-0.5"
              >
                <button
                  role="tab"
                  aria-selected={level === 2}
                  type="button"
                  onClick={() => setLevel(2)}
                  className={`font-display h-6 cursor-pointer whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition-colors sm:h-7 sm:text-xs ${
                    level === 2 ? 'bg-play-primary text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Mandiri
                </button>
                <button
                  role="tab"
                  aria-selected={level === 1}
                  type="button"
                  onClick={() => setLevel(1)}
                  className={`font-display h-6 cursor-pointer whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold transition-colors sm:h-7 sm:text-xs ${
                    level === 1 ? 'bg-play-primary text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Petunjuk
                </button>
              </div>
            )}

            {/* Desktop Speaker Button */}
            <button
              type="button"
              onClick={() => {
                if (!profile.soundEnabled) playCorrectSound(true);
                onToggleSound();
              }}
              aria-label={profile.soundEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
              aria-pressed={profile.soundEnabled}
              className={`hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-b-[3px] transition-transform duration-150 active:translate-y-0.5 sm:inline-flex ${
                profile.soundEnabled
                  ? 'border-sky-rim bg-sky-tint text-on-sky-tint hover:bg-[#d5e9ff]'
                  : 'border-play-outline bg-play-surface-low text-ink-subtle hover:text-ink'
              }`}
            >
              {profile.soundEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Loading / Error State */}
      {subMode !== 'mutasyabihat' && loading && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-2 border-line bg-surface text-ink-muted shadow-[0_6px_0_#e4ebe5]">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-brand" />
          <p className="font-display mt-3 text-sm font-semibold">
            Memuat ayat QS. {surahMeta.name}...
          </p>
        </div>
      )}

      {subMode !== 'mutasyabihat' && !loading && errorMsg && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-2 border-rose-err/30 bg-surface p-6 text-center shadow-[0_6px_0_#f0d4d1]">
          <p className="font-display text-sm font-semibold text-rose-err">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setSurahNumber(113)}
            className="toy-btn-primary font-display mt-4 cursor-pointer rounded-2xl bg-emerald-brand px-5 py-2.5 text-xs font-semibold text-white"
          >
            Kembali ke Juz 30 Luring
          </button>
        </div>
      )}

      {/* Completed State */}
      {subMode !== 'mutasyabihat' && !loading && !errorMsg && sessionDone && (
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <SessionVictoryCard
            title={`Selesai · QS. ${surahMeta.name}`}
            subtitle={
              level === 2
                ? 'MasyaAllah, kamu menyelesaikannya secara mandiri tanpa petunjuk.'
                : 'Bagus sekali! Hafalan letak ayat semakin kuat dan tertata.'
            }
            stars={finalStars}
            accuracy={finalAccuracy}
            ayahCount={
              subMode === 'urutan'
                ? orderTargets.length
                : subMode === 'lanjutan' || subMode === 'hilang' || subMode === 'pasangan'
                ? lanjutanCount
                : sessionAyahs.length
            }
            hintsUsed={hintsUsed}
            level={level}
            isPerfect={mistakes === 0 && hintsUsed === 0}
            onReplay={handleReplaySession}
            onNextLevel={() => {
              setLevel(2);
              handleReplaySession();
            }}
            onNextSurah={handleNextSurah}
            onOpenAwards={onOpenAwards}
          />
        </div>
      )}

      {/* SUB-MODE 1: LEMBAR MUSHAF OTOMATIS + BALOK KATA PASTEL */}
      {subMode === 'kata' && !loading && !errorMsg && !sessionDone && currentAyah && (
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-2 overflow-hidden md:grid md:grid-cols-12 md:gap-3">
          {/* RIGHT (on desktop/tablet) / TOP (on phone): AUTHENTIC FLOWING MUSHAF PAGE */}
          <article
            className={`relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border-2 border-b-4 bg-[#fffdf6] p-2 ring-2 ring-inset ring-[#ecdba9]/65 transition-colors sm:p-3.5 md:order-2 md:col-span-7 md:h-full md:flex-none ${
              ayahSolved && solvedAyahNums.length === sessionAyahs.length
                ? 'animate-correct-glow border-play-primary'
                : wrongFlash
                ? 'border-rose-err'
                : 'border-play-primary/35'
            }`}
          >
            {sparkKey > 0 && !ayahSolved && (
              <CelebrationBurst
                key={`spark-${sparkKey}`}
                active={true}
                variant="micro"
                label={PRAISE_WORDS[sparkKey % PRAISE_WORDS.length]}
              />
            )}
            <CelebrationBurst
              active={ayahSolved}
              variant="ayah"
              label={
                solvedAyahNums.length === sessionAyahs.length
                  ? 'MasyaAllah! Mushaf Lengkap!'
                  : `Ayat ${currentAyah.numberInSurah} Selesai!`
              }
            />

            {/* Ornate Surah Cartouche Banner (Surah name & Basmalah aligned on 1 row) */}
            <header className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-2xl border-2 border-[#e3d2a4] bg-gradient-to-r from-[#f8f1dc] via-[#fffaf0] to-[#f8f1dc] px-3 py-1.5 sm:px-4">
              <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
                <span className="font-display tabular-nums shrink-0 rounded-full bg-play-primary px-2 py-0.5 text-[11px] font-bold text-white">
                  {solvedAyahNums.length}/{sessionAyahs.length}
                </span>
                <span className="font-display truncate text-xs font-bold text-on-sunny-tint sm:text-sm">
                  {surahMeta.name}
                </span>
              </div>

              {batchStart === 0 && shouldShowSeparateBasmalah(surahNumber) ? (
                <span
                  dir="rtl"
                  className="font-arabic-compact shrink-0 whitespace-nowrap text-right text-[clamp(1.05rem,2.3vw,1.45rem)] leading-[1.75] text-play-primary"
                >
                  {BASMALAH_TEXT}
                </span>
              ) : (
                <span
                  dir="rtl"
                  className="font-arabic-compact shrink-0 text-[clamp(1.18rem,2.3vw,1.55rem)] leading-[1.5] text-play-primary"
                >
                  سُورَةُ {surahMeta.arabicName}
                </span>
              )}
            </header>

            {/* Scroll-fallback Flowing Mushaf Text Body */}
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1.5 py-1 sm:px-3">

              {/* Continuous Right-to-Left Mushaf Ayah Flow */}
              <div
                dir="rtl"
                className="my-auto text-center leading-[2.95] sm:leading-[3.3]"
              >
                {sessionAyahs.map((ayah, idx) => {
                  const isSolved = solvedAyahNums.includes(ayah.numberInSurah);
                  const isActive = idx === ayahIndex;
                  const words = splitArabicWords(ayah.arabic);

                  // Render completed ayah in full crisp Mushaf ink
                  if (isSolved && !isActive) {
                    return (
                      <span
                        key={ayah.numberInSurah}
                        onClick={() => {
                          clearAutoAdvance();
                          setAyahIndex(idx);
                        }}
                        title={`Ayat ${ayah.numberInSurah} (selesai — ketuk untuk ulangi)`}
                        className="mx-0.5 inline cursor-pointer rounded-lg px-0.5 py-0.5 transition-colors hover:bg-mint-tint/45"
                      >
                        <span className="font-arabic text-[clamp(1.5rem,3.2vw,2.25rem)] leading-[2.3] text-[#17362b] break-words">
                          {ayah.arabic}
                        </span>{' '}
                        <span className="font-arabic-compact mx-1 inline-flex items-center justify-center align-middle text-[clamp(1.05rem,1.9vw,1.35rem)] font-bold leading-none text-play-primary">
                          ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                        </span>{' '}
                      </span>
                    );
                  }

                  // Render active ayah being filled word-by-word right inside the Mushaf
                  if (isActive) {
                    return (
                      <span
                        key={ayah.numberInSurah}
                        ref={activeAyahRef}
                        className={`mx-0.5 inline rounded-2xl px-2 py-1.5 [box-decoration-break:clone] [-webkit-box-decoration-break:clone] transition-colors sm:px-2.5 sm:py-2 ${
                          ayahSolved
                            ? 'bg-mint-tint/55 ring-1 ring-play-primary/35'
                            : 'bg-mint-tint/30 ring-1 ring-dashed ring-play-primary/45'
                        }`}
                      >
                        {words.map((word, wIdx) => {
                          const placed = placedWords[wIdx];
                          const isNext = wIdx === placedWords.length && !ayahSolved;

                          if (placed) {
                            return (
                              <span
                                key={`active-w-${ayah.numberInSurah}-${wIdx}`}
                                className="animate-slot-settle font-arabic mx-0.5 inline-block break-words text-[clamp(1.5rem,3.2vw,2.25rem)] leading-[2] text-on-mint-tint"
                              >
                                {placed.text}
                              </span>
                            );
                          }

                          if (isNext) {
                            return (
                              <span
                                key={`active-s-${ayah.numberInSurah}-${wIdx}`}
                                className={`mx-1 inline-flex min-h-[1.85rem] min-w-[3.1rem] items-center justify-center rounded-xl border-2 border-dashed px-2.5 py-1 align-middle transition-colors sm:min-h-[2.1rem] sm:min-w-[3.6rem] ${
                                  wrongFlash
                                    ? 'animate-shake border-rose-err bg-rose-tint'
                                    : 'border-play-primary bg-white shadow-[0_2px_0_rgba(0,105,72,0.18)]'
                                }`}
                              >
                                {level === 1 ? (
                                  <span className="font-arabic select-none text-[clamp(1.35rem,2.8vw,1.95rem)] leading-[1.7] text-ink/18 blur-[1.1px]">
                                    {word}
                                  </span>
                                ) : (
                                  <span
                                    className={`font-display tabular-nums text-xs font-bold leading-none sm:text-sm ${
                                      wrongFlash ? 'text-rose-err' : 'text-play-primary'
                                    }`}
                                  >
                                    {wIdx + 1}
                                  </span>
                                )}
                              </span>
                            );
                          }

                          return (
                            <span
                              key={`active-f-${ayah.numberInSurah}-${wIdx}`}
                              className="mx-0.5 inline-flex min-h-[1.65rem] min-w-[2.4rem] items-center justify-center rounded-xl border border-dashed border-play-outline/90 bg-white/70 px-2 py-1 align-middle sm:min-h-[1.9rem] sm:min-w-[2.9rem]"
                            >
                              {level === 1 ? (
                                <span className="font-arabic select-none text-[clamp(1.25rem,2.6vw,1.8rem)] leading-[1.65] text-ink/12 blur-[1.3px]">
                                  {word}
                                </span>
                              ) : (
                                <span className="font-display tabular-nums text-[10px] font-semibold leading-none text-ink-subtle/75 sm:text-xs">
                                  {wIdx + 1}
                                </span>
                              )}
                            </span>
                          );
                        })}{' '}
                        <span
                          className={`font-arabic-compact mx-1 inline-flex items-center justify-center align-middle text-[clamp(1.05rem,1.9vw,1.35rem)] font-bold leading-none ${
                            ayahSolved || isSolved ? 'text-play-primary' : 'text-play-primary/70'
                          }`}
                        >
                          ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                        </span>{' '}
                      </span>
                    );
                  }

                  // Render future unsolved ayah silhouette directly in its Mushaf spot
                  return (
                    <span
                      key={ayah.numberInSurah}
                      onClick={() => {
                        clearAutoAdvance();
                        setAyahIndex(idx);
                      }}
                      title={`Lompat ke Ayat ${ayah.numberInSurah}`}
                      className="mx-0.5 inline cursor-pointer rounded-lg px-0.5 transition-opacity hover:opacity-100"
                    >
                      {level === 1 ? (
                        <span className="font-arabic select-none break-words text-[clamp(1.35rem,2.8vw,1.95rem)] leading-[2.1] text-ink/14 blur-[1.4px]">
                          {ayah.arabic}
                        </span>
                      ) : (
                        words.map((_, wIdx) => (
                          <span
                            key={`future-${ayah.numberInSurah}-${wIdx}`}
                            className="mx-0.5 inline-block h-5 w-8 rounded-full border border-dashed border-[#dfd3b3] bg-[#f7f1e0]/80 align-middle sm:h-6 sm:w-10"
                          />
                        ))
                      )}{' '}
                      <span className="font-arabic-compact mx-1 inline-flex items-center justify-center align-middle text-[clamp(1rem,1.8vw,1.25rem)] font-bold leading-none text-[#b5a479]">
                        ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                      </span>{' '}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Subtle Mushaf Page Footer */}
            <footer className="mt-1.5 flex shrink-0 items-center justify-between gap-2 border-t border-[#eadbb2] pt-1.5 text-[11px] text-ink-muted">
              <span className="truncate font-medium">
                {level === 1
                  ? 'Mode Petunjuk · ketuk balok untuk mengisi'
                  : 'Ketuk nomor ayat di mushaf untuk berpindah cepat'}
              </span>
              <span className="font-display tabular-nums shrink-0 font-bold text-play-primary">
                {solvedAyahNums.length === sessionAyahs.length
                  ? 'Selesai!'
                  : `Aktif: Ayat ${currentAyah.numberInSurah}`}
              </span>
            </footer>
          </article>

          {/* LEFT (on desktop/tablet) / BOTTOM (on phone): TACTILE PASTEL WORD BANK */}
          <section className="@container flex max-h-[54%] min-h-0 min-w-0 shrink-0 flex-col gap-2 overflow-hidden rounded-3xl border-2 border-b-4 border-play-outline bg-surface p-2.5 sm:p-3.5 md:order-1 md:col-span-5 md:h-full md:max-h-none md:flex-none">
            {/* Row 1: Clean Aligned Ayah Selector Pills + Optional Mistake Counter */}
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto py-0.5">
                {sessionAyahs.map((a, idx) => {
                  const done = solvedAyahNums.includes(a.numberInSurah);
                  const active = idx === ayahIndex;
                  return (
                    <button
                      key={a.numberInSurah}
                      type="button"
                      onClick={() => {
                        clearAutoAdvance();
                        setAyahIndex(idx);
                      }}
                      title={`Ayat ${a.numberInSurah}`}
                      className={`font-display tabular-nums flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-b-[3px] px-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'border-play-primary-dark bg-play-primary text-white'
                          : done
                          ? 'border-play-primary/50 bg-mint-tint text-on-mint-tint'
                          : 'border-play-outline bg-play-surface-low text-ink-muted hover:text-ink'
                      }`}
                    >
                      {done && !active ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : (
                        a.numberInSurah
                      )}
                    </button>
                  );
                })}
              </div>

              {mistakes > 0 && (
                <span
                  title="Salah ketuk"
                  className="font-display tabular-nums inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-[#f0c0ba] bg-rose-tint px-2.5 text-[11px] font-bold text-on-rose-tint"
                >
                  <span>Salah</span>
                  <span>{mistakes}</span>
                </span>
              )}
            </div>

            {/* Row 2: Single-Row Symmetric Action Bar (Audio left · Bantuan & Acak right) */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-play-outline/35 pt-2">
              <AudioPlayButton
                globalAyahNumber={currentAyah.globalNumber}
                showLoop={true}
                showRecorder={true}
                isPremium={isPremium}
                onRequestUnlock={onRequestUnlock}
                variant="playroom"
              />

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  onClick={handleKataHint}
                  disabled={ayahSolved}
                  title="Bantuan isi 1 kata berikutnya"
                  aria-label="Bantuan isi 1 kata berikutnya"
                  className="font-display inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] border-sunny-gold bg-sunny-tint px-2 text-[11px] font-bold text-on-sunny-tint transition-transform duration-150 hover:bg-[#ffe2c4] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 sm:h-9 sm:px-2.5 sm:text-xs @[420px]:px-3"
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0 text-brass-deep" />
                  <span className="hidden @[420px]:inline">Bantuan</span>
                  {hintsUsed > 0 && (
                    <span className="tabular-nums opacity-80">{hintsUsed}</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAutoAdvance();
                    initKataBoard(currentAyah);
                  }}
                  title="Acak ulang balok kata"
                  aria-label="Acak ulang balok kata"
                  className="font-display inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] border-play-outline bg-play-surface-low px-2 text-[11px] font-bold text-ink transition-transform duration-150 hover:bg-[#ede8dc] active:translate-y-0.5 sm:h-9 sm:px-2.5 sm:text-xs @[420px]:px-3"
                >
                  <Shuffle className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden @[420px]:inline">Acak</span>
                </button>
              </div>
            </div>

            {/* Balanced Pastel Wooden-Block Word Tiles */}
            <div className="play-scroll min-h-0 flex-1 overflow-y-auto border-t border-play-outline/35 pt-2 pb-1 pr-0.5">
              {bankWords.length > 0 ? (
                <div
                  dir="rtl"
                  className="flex flex-wrap content-start justify-center gap-1.5 sm:gap-2"
                >
                  {bankWords.map((token) => {
                    const colorClass =
                      PASTEL_TILE_CLASSES[token.targetIndex % PASTEL_TILE_CLASSES.length];
                    const widthClass =
                      bankWords.length === 1
                        ? 'w-full max-w-[14rem]'
                        : bankWords.length === 2 || bankWords.length === 4
                        ? 'flex-[1_1_calc(50%-0.375rem)]'
                        : 'min-w-[29%] flex-[1_1_29%]';
                    return (
                      <button
                        key={token.id}
                        type="button"
                        onClick={() => handleWordPick(token)}
                        className={`${widthClass} flex min-h-11 cursor-pointer items-center justify-center rounded-2xl border-2 border-b-4 px-2.5 py-1.5 text-center transition-transform duration-150 active:translate-y-0.5 sm:min-h-[3.25rem] sm:px-3 sm:py-2 ${
                          wrongTokenId === token.id
                            ? 'animate-shake border-rose-err bg-rose-tint text-on-rose-tint'
                            : colorClass
                        }`}
                      >
                        <span
                          className={`font-arabic w-full whitespace-normal break-words leading-[1.55] ${wordSizeClass}`}
                        >
                          {token.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-full min-h-[64px] items-center justify-center">
                  <div className="animate-card-pop w-full rounded-2xl border-2 border-play-primary/35 bg-mint-tint/55 px-3 py-2 text-center">
                    <div className="font-display flex items-center justify-center gap-1.5 text-xs font-bold text-on-mint-tint sm:text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-play-primary" />
                      <span>Ayat {currentAyah.numberInSurah} lengkap di mushaf!</span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium leading-snug text-ink">
                      <span className="font-display font-bold text-play-primary">Artinya: </span>
                      {currentAyah.translation}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Docked Calm Feedback & Quick Skip/Next Row */}
            <div className="flex h-7 shrink-0 items-center justify-between gap-2 border-t border-play-outline/35 pt-1.5 sm:h-8">
              {ayahSolved ? (
                <>
                  <span className="font-display truncate text-xs font-bold text-play-primary">
                    {feedback?.text || `Ayat ${currentAyah.numberInSurah} selesai!`}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextAyah}
                    className="font-display inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border-2 border-b-[3px] border-play-primary-dark bg-play-primary px-3 text-xs font-bold text-white transition-transform duration-150 hover:bg-emerald-brand-hover active:translate-y-0.5"
                  >
                    <span>
                      {ayahIndex + 1 < sessionAyahs.length ? 'Lanjut' : 'Hasil'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : feedback ? (
                <p
                  className={`font-display flex items-center gap-1.5 truncate text-xs font-bold ${
                    feedback.type === 'ok'
                      ? 'text-play-primary'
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
                <p className="font-display truncate text-[11px] font-medium text-ink-muted sm:text-xs">
                  Ketuk balok kata → otomatis terisi di mushaf!
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* SUB-MODE 2: SUSUN URUTAN AYAT */}
      {subMode === 'urutan' && !loading && !errorMsg && !sessionDone && (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-hidden lg:grid-cols-2">
            {/* Target Mushaf Column */}
            <div className="relative flex min-h-0 flex-col rounded-3xl border-2 border-[#cbe5da] bg-surface p-3.5 shadow-[0_5px_0_#dceee6] sm:p-4">
              {sparkKey > 0 && (
                <CelebrationBurst
                  key={`order-spark-${sparkKey}`}
                  active={true}
                  variant="micro"
                  label={PRAISE_WORDS[sparkKey % PRAISE_WORDS.length]}
                />
              )}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-line pb-2">
                <h2 className="font-display shrink-0 text-sm font-bold text-ink sm:text-base">
                  QS. {surahMeta.name} ({orderPlaced.length}/{orderTargets.length})
                </h2>
                {batchStart === 0 && shouldShowSeparateBasmalah(surahNumber) ? (
                  <p
                    dir="rtl"
                    className="font-arabic-compact shrink-0 whitespace-nowrap text-right text-[clamp(1.02rem,2.2vw,1.42rem)] leading-[1.75] text-play-primary"
                  >
                    {BASMALAH_TEXT}
                  </p>
                ) : (
                  <span className="font-display tabular-nums text-xs font-semibold text-emerald-brand">
                    {orderPlaced.length} / {orderTargets.length} ayat
                  </span>
                )}
              </div>

              <div className="mt-2.5 min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">

                {orderTargets.map((target, idx) => {
                  const placed = orderPlaced[idx];
                  const isNext = idx === orderPlaced.length;
                  return (
                    <div
                      key={target.numberInSurah}
                      className={`rounded-2xl border-2 px-3 py-2 transition-colors sm:px-3.5 sm:py-2.5 ${
                        placed
                          ? 'animate-slot-settle border-emerald-brand/50 bg-emerald-tint shadow-[0_3px_0_#b5e3d1]'
                          : isNext && wrongFlash
                          ? 'animate-shake border-dashed border-rose-err bg-rose-soft/60'
                          : isNext
                          ? 'border-dashed border-emerald-brand bg-emerald-tint/25'
                          : 'border-dashed border-line-strong bg-canvas/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <span className="font-display tabular-nums shrink-0 rounded-lg bg-sky-soft px-2 py-0.5 text-[11px] font-bold text-sky-brand sm:text-xs">
                          Ayat {target.numberInSurah}
                        </span>
                        {placed ? (
                          <p
                            dir="rtl"
                            className="font-arabic-compact min-w-0 flex-1 whitespace-normal break-words text-right text-[clamp(1.32rem,2.5vw,1.82rem)] leading-[1.85] text-ink"
                          >
                            {placed.arabic}
                          </p>
                        ) : level === 1 ? (
                          <p className="text-right text-[11px] text-ink-subtle blur-[0.8px] sm:text-xs">
                            Petunjuk: “{target.translation}”
                          </p>
                        ) : (
                          <p className="font-display text-[11px] font-medium text-ink-subtle sm:text-xs">
                            Kotak kosong · pilih ayat ke-{target.numberInSurah}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shuffled Pool Column */}
            <div className="flex min-h-0 flex-col rounded-3xl border-2 border-line bg-surface p-3.5 shadow-[0_5px_0_#e4ebe5] sm:p-4">
              <div className="flex shrink-0 items-center justify-between border-b-2 border-line pb-2">
                <h2 className="font-display text-sm font-bold text-ink sm:text-base">
                  Ketuk Urutan Ayat yang Tepat
                </h2>
                <button
                  type="button"
                  onClick={() => initOrderBoard(sessionAyahs)}
                  className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Acak</span>
                </button>
              </div>

              <div className="mt-2.5 min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
                {orderPool.map((item) => (
                  <button
                    key={item.numberInSurah}
                    type="button"
                    onClick={() => handleOrderPick(item)}
                    className={`w-full cursor-pointer rounded-2xl border-2 px-3.5 py-2.5 text-right sm:px-4 sm:py-3 ${
                      wrongOrderNum === item.numberInSurah
                        ? 'animate-shake border-rose-err bg-rose-soft text-rose-err shadow-[0_3px_0_#e7b4af]'
                        : 'toy-tile border-[#c9dcd2] bg-canvas text-ink hover:border-emerald-brand hover:bg-emerald-tint/50'
                    }`}
                  >
                    <p
                      dir="rtl"
                      className="font-arabic-compact w-full whitespace-normal break-words text-[clamp(1.32rem,2.6vw,1.85rem)] leading-[1.85]"
                    >
                      {item.arabic}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Docked Non-Jumping Feedback Strip */}
          <div className="flex h-9 shrink-0 items-center rounded-2xl border-2 border-line bg-surface px-4">
            {feedback ? (
              <p
                className={`font-display flex items-center gap-1.5 truncate text-xs font-semibold sm:text-sm ${
                  feedback.type === 'ok' ? 'text-emerald-brand' : 'text-rose-err'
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
              <p className="font-display truncate text-xs font-medium text-ink-subtle sm:text-sm">
                Pilih ayat pertama sampai terakhir sesuai urutan di mushaf.
              </p>
            )}
          </div>
        </div>
      )}

      {/* SUB-MODE 3: SAMBUNG AYAT BERIKUTNYA */}
      {subMode === 'lanjutan' && !loading && !errorMsg && !sessionDone && allAyahs.length > 0 && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <LanjutanAyatBoard
            surahMeta={surahMeta}
            allAyahs={allAyahs}
            batchStart={batchStart}
            sessionLimit={SESSION_LIMIT}
            level={level}
            soundEnabled={profile.soundEnabled}
            onFinish={(finalMistakes, finalHints, finalAttempts, count) => {
              setMistakes(finalMistakes);
              setHintsUsed(finalHints);
              setTotalPlacements(finalAttempts);
              setLanjutanCount(count);
              finishSession(finalMistakes, finalHints, finalAttempts, count);
            }}
          />
        </div>
      )}

      {/* SUB-MODE 4: LENGKAPI KATA AYAT */}
      {subMode === 'hilang' && !loading && !errorMsg && !sessionDone && allAyahs.length > 0 && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <AyatHilangBoard
            surahMeta={surahMeta}
            allAyahs={allAyahs}
            batchStart={batchStart}
            sessionLimit={SESSION_LIMIT}
            level={level}
            soundEnabled={profile.soundEnabled}
            isPremium={isPremium}
            onRequestUnlock={onRequestUnlock}
            onFinish={(finalMistakes, finalHints, finalAttempts, count) => {
              setMistakes(finalMistakes);
              setHintsUsed(finalHints);
              setTotalPlacements(finalAttempts);
              setLanjutanCount(count);
              finishSession(finalMistakes, finalHints, finalAttempts, count);
            }}
          />
        </div>
      )}

      {/* SUB-MODE 5: BALIK KARTU AYAT */}
      {subMode === 'pasangan' && !loading && !errorMsg && !sessionDone && allAyahs.length > 0 && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <MemoryMatchBoard
            surahMeta={surahMeta}
            allAyahs={allAyahs}
            batchStart={batchStart}
            level={level}
            soundEnabled={profile.soundEnabled}
            onFinish={(finalMistakes, finalHints, finalAttempts, count) => {
              setMistakes(finalMistakes);
              setHintsUsed(finalHints);
              setTotalPlacements(finalAttempts);
              setLanjutanCount(count);
              finishSession(finalMistakes, finalHints, finalAttempts, count);
            }}
          />
        </div>
      )}

      {/* SUB-MODE 6: MUTASYABIHAT / TEBAK SURAH */}
      {subMode === 'mutasyabihat' && (
        <div className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden">
          <div className="relative flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-[#cae2f5] bg-surface p-4 shadow-[0_5px_0_#dceaf5] sm:p-6">
            {mutSelected !== null &&
              currentMut.options[mutSelected]?.surahNumber === currentMut.correctSurahNumber &&
              currentMut.options[mutSelected]?.ayahNumber === currentMut.correctAyah && (
                <CelebrationBurst
                  key={`mut-spark-${mutIndex}`}
                  active={true}
                  variant="ayah"
                  label="MasyaAllah! Tepat!"
                />
              )}

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="flex min-h-full flex-col justify-center gap-3.5 sm:gap-5">
                <div className="space-y-2 text-center">
                  <p className="font-display text-xs font-bold text-sky-brand sm:text-sm">
                    {currentMut.clueTitle}
                  </p>
                  <p
                    dir="rtl"
                    className="font-arabic w-full whitespace-normal break-words text-center text-[clamp(1.65rem,3.6vw,2.5rem)] leading-[2.0] text-ink"
                  >
                    {currentMut.promptArabic}
                  </p>
                  <p className="text-xs text-ink-muted sm:text-sm">
                    “{currentMut.promptTranslation}”
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                  {currentMut.options.map((opt, idx) => {
                    const isSelected = mutSelected === idx;
                    const isRight =
                      opt.surahNumber === currentMut.correctSurahNumber &&
                      opt.ayahNumber === currentMut.correctAyah;
                    const showResult = mutSelected !== null;

                    let btnStyle =
                      'toy-tile border-[#c9ddf0] bg-canvas text-ink hover:border-sky-brand hover:bg-sky-soft/60';
                    if (showResult && isRight) {
                      btnStyle =
                        'border-emerald-brand bg-emerald-tint text-emerald-brand shadow-[0_3px_0_#b2e0cd]';
                    } else if (showResult && isSelected && !isRight) {
                      btnStyle =
                        'animate-shake border-rose-err bg-rose-soft text-rose-err shadow-[0_3px_0_#e7b4af]';
                    } else if (showResult) {
                      btnStyle = 'border-line bg-canvas/50 text-ink-subtle opacity-65';
                    }

                    return (
                      <button
                        key={`${opt.surahNumber}-${opt.ayahNumber}-${idx}`}
                        type="button"
                        disabled={showResult}
                        onClick={() => handleMutSelect(idx)}
                        className={`flex cursor-pointer items-center justify-between rounded-2xl border-2 px-4 py-3 text-left transition-all sm:px-5 sm:py-3.5 ${btnStyle} disabled:cursor-default`}
                      >
                        <div>
                          <p className="font-display text-sm font-bold sm:text-base">
                            QS. {opt.surahName}
                          </p>
                          <p className="tabular-nums text-[11px] opacity-80 sm:text-xs">
                            Surah {opt.surahNumber} · Ayat {opt.ayahNumber}
                          </p>
                        </div>
                        {showResult && isRight && <CheckCircle2 className="h-5 w-5 shrink-0" />}
                        {showResult && isSelected && !isRight && (
                          <AlertCircle className="h-5 w-5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {mutSelected !== null && (
                  <div className="animate-card-pop rounded-2xl border-2 border-[#f2dda4] bg-brass-soft/65 p-3.5 sm:p-4">
                    <p className="font-display text-xs font-bold text-brass-deep sm:text-sm">
                      Perbandingan Ayat Serupa
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink sm:text-sm">
                      {currentMut.differenceNote}
                    </p>
                    <div className="mt-2.5 border-t-2 border-[#ecd79e] pt-2.5">
                      <p className="font-display text-[11px] font-semibold text-ink-muted sm:text-xs">
                        Pembanding · {currentMut.pairSource}
                      </p>
                      <p
                        dir="rtl"
                        className="font-arabic-compact mt-0.5 w-full whitespace-normal break-words text-right text-[clamp(1.3rem,2.5vw,1.75rem)] leading-[1.85] text-ink"
                      >
                        {currentMut.pairArabic}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Docked Non-Jumping Action Row */}
            <div className="mt-2 flex h-10 shrink-0 items-center justify-between gap-3 border-t-2 border-line pt-2">
              {mutSelected !== null ? (
                <>
                  <span
                    className={`font-display truncate text-xs font-semibold sm:text-sm ${
                      currentMut.options[mutSelected]?.surahNumber ===
                        currentMut.correctSurahNumber &&
                      currentMut.options[mutSelected]?.ayahNumber === currentMut.correctAyah
                        ? 'text-emerald-brand'
                        : 'text-rose-err'
                    }`}
                  >
                    {currentMut.options[mutSelected]?.surahNumber ===
                      currentMut.correctSurahNumber &&
                    currentMut.options[mutSelected]?.ayahNumber === currentMut.correctAyah
                      ? 'MasyaAllah, tepat sekali!'
                      : 'Simak perbandingannya di atas ya.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleNextMut}
                    className="toy-btn-primary font-display inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover sm:text-sm"
                  >
                    <span>Soal Berikutnya</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <p className="font-display truncate text-xs font-medium text-ink-subtle sm:text-sm">
                  Pilih surah dan ayat yang paling tepat ya!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {pickerOpen && (
        <SurahPicker
          selectedSurah={surahNumber}
          onSelect={(num) => {
            setSurahNumber(num);
            onSelectSurah?.(num);
          }}
          onClose={() => setPickerOpen(false)}
          progressMap={profile.surahProgress}
          mode="susun"
          isPremium={isPremium}
          onLockedSelect={onRequestUnlock}
        />
      )}
    </div>
  );
}
