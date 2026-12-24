import { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { ALL_SURAHS, getSurahMeta } from '../data/surahs';
import BatchRangeSelector from '../components/BatchRangeSelector';
import type { AyahItem, GameLevel, PlayerProfile } from '../types';
import {
  BASMALAH_TEXT,
  fetchSurahAyahs,
  shouldShowSeparateBasmalah,
  shuffleArray,
  splitTranslationChunks,
} from '../utils/quranApi';
import { FREE_SURAH_NUMBERS } from '../utils/access';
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

interface TebakArtiViewProps {
  profile: PlayerProfile;
  isPremium: boolean;
  initialSurah: number;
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
  onOpenAwards: () => void;
  onRequestUnlock: (reason?: string) => void;
}

interface PhraseToken {
  id: string;
  text: string;
}

const SESSION_LIMIT = 7;
const PRAISE_WORDS = ['Tepat!', 'Maa Syaa Allah', 'Hebat!', 'Pintar!', 'Sip!'];

export default function TebakArtiView({
  profile,
  isPremium,
  initialSurah,
  initialLevel,
  onBackToMenu,
  onToggleSound,
  onSelectSurah,
  onCompleteSurah,
  onOpenAwards,
  onRequestUnlock,
}: TebakArtiViewProps) {
  const [surahNumber, setSurahNumber] = useState(initialSurah);
  const [level, setLevel] = useState<GameLevel>(initialLevel);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [allAyahs, setAllAyahs] = useState<AyahItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [batchStart, setBatchStart] = useState(0);

  const [ayahIndex, setAyahIndex] = useState(0);
  const [targetChunks, setTargetChunks] = useState<string[]>([]);
  const [bankChunks, setBankChunks] = useState<PhraseToken[]>([]);
  const [placedChunks, setPlacedChunks] = useState<PhraseToken[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [solved, setSolved] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [totalPlacements, setTotalPlacements] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [sparkKey, setSparkKey] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);

  const surahMeta = useMemo(() => getSurahMeta(surahNumber), [surahNumber]);
  const sessionAyahs = useMemo(
    () => allAyahs.slice(batchStart, batchStart + SESSION_LIMIT),
    [allAyahs, batchStart]
  );
  const currentAyah = sessionAyahs[ayahIndex];

  useEffect(() => {
    setSurahNumber(initialSurah);
    setLevel(initialLevel);
  }, [initialSurah, initialLevel]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setBatchStart(0);
    setAyahIndex(0);
    setMistakes(0);
    setHintsUsed(0);
    setTotalPlacements(0);
    setSessionDone(false);

    fetchSurahAyahs(surahNumber)
      .then((data) => {
        if (!active) return;
        setAllAyahs(data);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (!active) return;
        setErrorMsg(err.message || 'Gagal memuat ayat.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [surahNumber]);

  const initBoard = useCallback((ayah: AyahItem | undefined) => {
    if (!ayah) return;
    const chunks = splitTranslationChunks(ayah.translation);
    const tokens: PhraseToken[] = chunks.map((text, idx) => ({
      id: `${ayah.numberInSurah}-p-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      text,
    }));
    setTargetChunks(chunks);
    setBankChunks(shuffleArray(tokens));
    setPlacedChunks([]);
    setWrongId(null);
    setFeedback(null);
    setSolved(false);
    setSparkKey(0);
    setWrongFlash(false);
  }, []);

  useEffect(() => {
    initBoard(currentAyah);
  }, [currentAyah, initBoard]);

  function handlePick(token: PhraseToken) {
    if (solved) return;
    const expectedIdx = placedChunks.length;
    const expectedText = targetChunks[expectedIdx];
    setTotalPlacements((prev) => prev + 1);

    if (token.text === expectedText) {
      const nextPlaced = [...placedChunks, token];
      setPlacedChunks(nextPlaced);
      setBankChunks((prev) => prev.filter((item) => item.id !== token.id));
      setWrongFlash(false);

      if (nextPlaced.length === targetChunks.length) {
        playAyahSolvedSound(profile.soundEnabled);
        setSolved(true);
        setFeedback({ type: 'ok', text: `Yeay! Arti ayat ${currentAyah.numberInSurah} lengkap!` });
      } else {
        playCorrectSound(profile.soundEnabled);
        setSparkKey((k) => k + 1);
        setFeedback({ type: 'ok', text: 'Tepat! Lanjutkan potongan arti berikutnya.' });
      }
    } else {
      playWrongSound(profile.soundEnabled);
      setMistakes((prev) => prev + 1);
      setWrongId(token.id);
      setWrongFlash(true);
      setFeedback({
        type: 'err',
        text: `Hampir pas! Yuk cari bagian ke-${expectedIdx + 1}.`,
      });
      setTimeout(() => setWrongId(null), 420);
      setTimeout(() => setWrongFlash(false), 520);
    }
  }

  function handleHint() {
    if (solved) return;
    const expectedIdx = placedChunks.length;
    const expectedText = targetChunks[expectedIdx];
    const match = bankChunks.find((b) => b.text === expectedText);
    if (!match) return;

    playTapSound(profile.soundEnabled);
    setHintsUsed((prev) => prev + 1);
    setTotalPlacements((prev) => prev + 1);
    const nextPlaced = [...placedChunks, match];
    setPlacedChunks(nextPlaced);
    setBankChunks((prev) => prev.filter((b) => b.id !== match.id));
    setFeedback({ type: 'ok', text: `Bantuan digunakan untuk bagian ke-${expectedIdx + 1}.` });
    if (nextPlaced.length === targetChunks.length) setSolved(true);
  }

  function handleNext() {
    if (ayahIndex + 1 < sessionAyahs.length) {
      setAyahIndex((prev) => prev + 1);
      playTapSound(profile.soundEnabled);
    } else {
      const accuracy = Math.max(
        50,
        Math.round((Math.max(1, totalPlacements - mistakes) / Math.max(1, totalPlacements)) * 100)
      );
      const isPerfect = mistakes === 0 && hintsUsed === 0;
      const stars = isPerfect ? 3 : accuracy >= 92 && hintsUsed <= 1 ? 3 : accuracy >= 75 ? 2 : 1;
      setSessionDone(true);
      if (isPerfect) {
        playMumtazFanfare(profile.soundEnabled);
      } else {
        playCompleteSound(profile.soundEnabled);
      }
      onCompleteSurah(surahNumber, level, stars, accuracy, sessionAyahs.length, isPerfect);
    }
  }

  function handleReplay() {
    setSessionDone(false);
    setAyahIndex(0);
    setMistakes(0);
    setHintsUsed(0);
    setTotalPlacements(0);
    initBoard(sessionAyahs[0]);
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

  const finalAccuracy = Math.max(
    50,
    Math.round((Math.max(1, totalPlacements - mistakes) / Math.max(1, totalPlacements)) * 100)
  );
  const finalStars = finalAccuracy >= 92 && hintsUsed <= 1 ? 3 : finalAccuracy >= 75 ? 2 : 1;

  const isLongArabic = (currentAyah?.arabic.length ?? 0) > 95;

  return (
    <div className="animate-page-enter flex h-full min-h-0 flex-1 flex-col gap-2 overflow-hidden py-2 sm:py-2.5">
      {/* Dedicated Playroom Single Top Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-line pb-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onBackToMenu}
            className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-emerald-tint/60 sm:px-3 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 text-emerald-brand" />
            <span>Menu</span>
          </button>

          <span className="font-display inline-flex items-center rounded-xl border-2 border-[#f0d17f] bg-brass-soft px-2.5 py-1 text-xs font-bold text-brass-deep sm:px-3 sm:text-sm">
            Tebak Arti
          </span>

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-brass-soft/45 sm:gap-2 sm:px-3 sm:text-sm"
          >
            <span>
              QS. {surahMeta.name} ({surahMeta.number})
            </span>
            <span className="font-arabic-compact hidden text-sm text-brass-deep sm:inline" dir="rtl">
              {surahMeta.arabicName}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-subtle" />
          </button>

          <BatchRangeSelector
            totalAyahs={allAyahs.length}
            sessionLimit={SESSION_LIMIT}
            batchStart={batchStart}
            surahName={surahMeta.name}
            variant="default"
            onSelectBatch={(start, offset = 0) => {
              setBatchStart(start);
              setAyahIndex(offset);
              setSessionDone(false);
            }}
          />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border-2 border-line bg-surface-muted p-0.5">
            <button
              type="button"
              onClick={() => setLevel(2)}
              className={`font-display cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-all sm:px-3 ${
                level === 2
                  ? 'bg-emerald-brand text-white shadow-[0_2px_0_var(--color-emerald-brand-deep)]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Kotak Kosong
            </button>
            <button
              type="button"
              onClick={() => setLevel(1)}
              className={`font-display cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-all sm:px-3 ${
                level === 1
                  ? 'bg-surface text-emerald-brand shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Bayangan
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!profile.soundEnabled) playCorrectSound(true);
              onToggleSound();
            }}
            aria-label={profile.soundEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            className={`toy-btn-white flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 transition-all sm:h-9 sm:w-9 ${
              profile.soundEnabled
                ? 'border-[#8bc5eb] bg-sky-soft text-sky-brand'
                : 'border-line-strong bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {profile.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-2 border-line bg-surface text-ink-muted shadow-[0_6px_0_#e4ebe5]">
          <Loader2 className="h-7 w-7 animate-spin text-brass" />
          <p className="font-display mt-3 text-sm font-semibold">
            Memuat ayat QS. {surahMeta.name}...
          </p>
        </div>
      )}

      {!loading && errorMsg && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-3xl border-2 border-rose-err/30 bg-surface p-6 text-center shadow-[0_6px_0_#f0d4d1]">
          <p className="font-display text-sm font-semibold text-rose-err">{errorMsg}</p>
          <button
            type="button"
            onClick={() => setSurahNumber(112)}
            className="toy-btn-primary font-display mt-4 cursor-pointer rounded-2xl bg-emerald-brand px-5 py-2.5 text-xs font-semibold text-white"
          >
            Kembali ke Al-Ikhlas
          </button>
        </div>
      )}

      {!loading && !errorMsg && sessionDone && (
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          <SessionVictoryCard
            title={`Selesai · Arti QS. ${surahMeta.name}`}
            subtitle="Pemahaman makna ayat membantu menguatkan hafalan jangka panjang."
            stars={finalStars}
            accuracy={finalAccuracy}
            ayahCount={sessionAyahs.length}
            hintsUsed={hintsUsed}
            level={level}
            isPerfect={mistakes === 0 && hintsUsed === 0}
            onReplay={handleReplay}
            onNextLevel={() => {
              setLevel(2);
              handleReplay();
            }}
            onNextSurah={handleNextSurah}
            onOpenAwards={onOpenAwards}
          />
        </div>
      )}

      {!loading && !errorMsg && !sessionDone && currentAyah && (
        <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 overflow-hidden">
          {/* Slim Progress Bar */}
          <div className="shrink-0 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-ink-muted sm:text-xs">
              <span className="tabular-nums font-medium">
                Ayat {currentAyah.numberInSurah} · {ayahIndex + 1} dari {sessionAyahs.length}
              </span>
              <span className="tabular-nums">
                Keliru: {mistakes} · Bantuan: {hintsUsed}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-line bg-surface-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brass to-[#f5bc4a] transition-all duration-300"
                style={{
                  width: `${Math.round(((ayahIndex + (solved ? 1 : 0)) / sessionAyahs.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Surah name & separate Basmalah aligned on 1 clean row outside the answer box */}
          <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
            <p className="font-display shrink-0 text-xs font-bold text-ink sm:text-sm">
              {surahMeta.name} · Ayat {currentAyah.numberInSurah}
            </p>
            {currentAyah.numberInSurah === 1 && shouldShowSeparateBasmalah(surahNumber) && (
              <p
                dir="rtl"
                className="font-arabic-compact shrink-0 whitespace-nowrap text-right text-[clamp(1.05rem,2.6vw,1.48rem)] leading-[1.75] text-play-primary"
              >
                {BASMALAH_TEXT}
              </p>
            )}
          </div>

          {/* Upper Card: Arabic Display + Translation Slots */}
          <div
            className={`relative flex min-h-0 flex-[1.1] flex-col rounded-3xl border-2 bg-surface p-3.5 transition-colors sm:p-5 ${
              solved
                ? 'animate-correct-glow border-emerald-brand/60'
                : wrongFlash
                ? 'border-rose-err/60 shadow-[0_5px_0_#f0d4d1]'
                : 'border-[#f2e1b5] shadow-[0_5px_0_#ede0bd]'
            }`}
          >
            {sparkKey > 0 && !solved && (
              <CelebrationBurst
                key={`arti-spark-${sparkKey}`}
                active={true}
                variant="micro"
                label={PRAISE_WORDS[sparkKey % PRAISE_WORDS.length]}
              />
            )}
            <CelebrationBurst active={solved} variant="ayah" label="Maa Syaa Allah" />

            <div className="flex shrink-0 items-center justify-center border-b-2 border-line pb-2 sm:justify-between">
              <span className="font-display hidden text-xs font-semibold text-ink-muted sm:inline">
                Dengarkan &amp; susun arti ayat
              </span>
              <AudioPlayButton
                globalAyahNumber={currentAyah.globalNumber}
                showLoop={true}
                showRecorder={true}
                isPremium={isPremium}
                onRequestUnlock={onRequestUnlock}
                variant="playroom"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pt-2.5 sm:pt-3">
              <div className="flex min-h-full flex-col justify-between gap-2.5">
                <div className="my-auto">
                  <p
                    dir="rtl"
                    className={`font-arabic w-full whitespace-normal break-words text-center leading-[2.0] text-ink ${
                      isLongArabic
                        ? 'text-[clamp(1.5rem,3vw,2.15rem)]'
                        : 'text-[clamp(1.75rem,3.8vw,2.65rem)]'
                    }`}
                  >
                    {currentAyah.arabic}
                  </p>
                </div>

                <div className="border-t-2 border-line pt-2.5">
                  <p className="font-display text-[11px] font-semibold text-brass-deep sm:text-xs">
                    Susunan Arti Ayat
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {targetChunks.map((chunk, idx) => {
                      const placed = placedChunks[idx];
                      const isNext = idx === placedChunks.length && !solved;

                      if (placed) {
                        return (
                          <div
                            key={placed.id}
                            className="animate-slot-settle rounded-xl border-2 border-brass/50 bg-brass-soft px-3 py-1.5 text-[clamp(0.78rem,1.45vw,0.95rem)] font-semibold text-ink shadow-[0_3px_0_#ebd18d]"
                          >
                            {placed.text}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={`t-slot-${idx}`}
                          className={`flex min-w-[82px] items-center justify-center rounded-xl border-2 border-dashed px-3 py-1.5 text-xs transition-colors sm:text-sm ${
                            isNext && wrongFlash
                              ? 'animate-shake border-rose-err bg-rose-soft/60'
                              : isNext
                              ? 'border-brass bg-brass-soft/35'
                              : 'border-line-strong bg-canvas/80'
                          }`}
                        >
                          {level === 1 ? (
                            <span className="select-none text-ink/12 blur-[1.2px]">{chunk}</span>
                          ) : (
                            <span className="font-display tabular-nums text-xs font-semibold text-ink-subtle">
                              Bagian {idx + 1}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Lower Card: Shuffled Translation Bank */}
          <div className="flex min-h-0 flex-1 flex-col rounded-3xl border-2 border-line bg-surface p-3.5 shadow-[0_5px_0_#e4ebe5] sm:p-4">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2.5">
              <p className="font-display text-xs font-bold text-ink sm:text-sm">
                Ketuk potongan arti secara berurutan
              </p>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={solved}
                  className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#f0d998] bg-brass-soft px-3 py-1 text-xs font-semibold text-brass-deep disabled:opacity-40"
                >
                  <Lightbulb className="h-3.5 w-3.5 text-brass" />
                  <span>Bantuan</span>
                </button>
                <button
                  type="button"
                  onClick={() => initBoard(currentAyah)}
                  className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Acak</span>
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {bankChunks.length > 0 ? (
                <div className="flex flex-wrap gap-2 sm:gap-2.5">
                  {bankChunks.map((token) => (
                    <button
                      key={token.id}
                      type="button"
                      onClick={() => handlePick(token)}
                      className={`cursor-pointer rounded-2xl border-2 px-3.5 py-2 text-left text-[clamp(0.8rem,1.5vw,0.98rem)] font-semibold sm:px-4 ${
                        wrongId === token.id
                          ? 'animate-shake border-rose-err bg-rose-soft text-rose-err shadow-[0_3px_0_#e7b4af]'
                          : 'toy-tile border-[#e4d5ad] bg-canvas text-ink hover:border-brass hover:bg-brass-soft/50'
                      }`}
                    >
                      {token.text}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex h-full min-h-[72px] items-center justify-center">
                  <div className="animate-card-pop w-full rounded-2xl border-2 border-emerald-brand/30 bg-emerald-tint/50 px-4 py-3 text-center">
                    <div className="font-display flex items-center justify-center gap-2 text-sm font-bold text-emerald-brand sm:text-base">
                      <CheckCircle2 className="h-5 w-5 shrink-0" />
                      <span>Maa Syaa Allah! Arti ayat berhasil disusun!</span>
                    </div>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-ink sm:text-sm">
                      “{currentAyah.translation}”
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Docked Non-Jumping Feedback & Action Row */}
            <div className="mt-2 flex h-10 shrink-0 items-center justify-between gap-3 border-t-2 border-line pt-2">
              {solved ? (
                <>
                  <span className="font-display truncate text-xs font-semibold text-emerald-brand sm:text-sm">
                    Siap lanjut ke ayat berikutnya?
                  </span>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="toy-btn-primary font-display inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover sm:text-sm"
                  >
                    <span>
                      {ayahIndex + 1 < sessionAyahs.length ? 'Ayat Berikutnya' : 'Lihat Hasil'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              ) : feedback ? (
                <p
                  className={`font-display flex items-center gap-1.5 truncate text-xs font-semibold sm:text-sm ${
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
                <p className="font-display truncate text-xs font-medium text-ink-subtle sm:text-sm">
                  Pilih potongan arti yang cocok untuk bagian berikutnya ya!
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
          mode="arti"
          isPremium={isPremium}
          onLockedSelect={onRequestUnlock}
        />
      )}
    </div>
  );
}
