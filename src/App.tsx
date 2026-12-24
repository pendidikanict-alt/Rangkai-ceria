import { useEffect, useState } from 'react';
import type { AppRoute, AppState, ArabicFontId, CheckInClaimResult, GameLevel, SusunSubMode } from './types';
import {
  addPlayerProfile,
  claimDailyCheckIn,
  deletePlayerProfile,
  getActiveProfile,
  getArabicFontFamily,
  loadAppState,
  recordMutasyabihatAnswer,
  recordSurahSession,
  renamePlayerProfile,
  resetToDemoMode,
  saveAppState,
  setProfileArabicFont,
  setProfileLastSurah,
  toggleProfileSound,
  unlockPremium,
} from './utils/storage';
import { isArabicFontUnlocked, isSubModeUnlocked, isSurahUnlocked } from './utils/access';
import Header from './components/Header';
import PremiumLockModal from './components/PremiumLockModal';
import HomeView from './views/HomeView';
import SusunAyatView from './views/SusunAyatView';
import TebakArtiView from './views/TebakArtiView';
import ProgressView from './views/ProgressView';

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [route, setRoute] = useState<AppRoute>('home');
  const [lockModal, setLockModal] = useState<{ open: boolean; reason?: string }>({ open: false });

  // Deep-link launch params for smooth menu transitions
  const [susunParams, setSusunParams] = useState<{
    surah: number;
    subMode: SusunSubMode;
    level: GameLevel;
    key: number;
  }>({ surah: 113, subMode: 'kata', level: 2, key: 0 });

  const [artiParams, setArtiParams] = useState<{
    surah: number;
    level: GameLevel;
    key: number;
  }>({ surah: 112, level: 2, key: 0 });

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  const isPremium = Boolean(appState.isPremium);
  const activeProfile = getActiveProfile(appState);
  const preferredFont: ArabicFontId = activeProfile.arabicFont || 'madinah';
  const activeArabicFont: ArabicFontId = isArabicFontUnlocked(preferredFont, isPremium)
    ? preferredFont
    : 'madinah';

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--active-arabic-font', getArabicFontFamily(activeArabicFont));
    root.setAttribute('data-arabic-font', activeArabicFont);
  }, [activeArabicFont]);

  const rawLastSurah = activeProfile.lastSurahNumber || 113;
  const lastSurah = isSurahUnlocked(rawLastSurah, isPremium) ? rawLastSurah : 113;

  function openUnlock(reason?: string) {
    setLockModal({ open: true, reason });
  }

  function navigate(nextRoute: AppRoute) {
    if (nextRoute === 'susun-ayat') {
      setSusunParams((prev) => ({
        ...prev,
        surah: lastSurah,
        key: prev.key + 1,
      }));
    } else if (nextRoute === 'tebak-arti') {
      setArtiParams((prev) => ({
        ...prev,
        surah: lastSurah,
        key: prev.key + 1,
      }));
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function rememberSurah(surahNumber: number) {
    setAppState((prev) => setProfileLastSurah(prev, surahNumber));
  }

  function startSusun(surahNumber: number, subMode: SusunSubMode, level: GameLevel) {
    if (!isSubModeUnlocked(subMode, isPremium)) {
      openUnlock('Mode permainan ini tersedia di Paket Lengkap.');
      return;
    }
    if (!isSurahUnlocked(surahNumber, isPremium)) {
      openUnlock('Surah ini tersedia di Paket Lengkap. Yuk coba 6 surah gratis dulu!');
      return;
    }
    if (subMode !== 'mutasyabihat') {
      rememberSurah(surahNumber);
    }
    setSusunParams((prev) => ({ surah: surahNumber, subMode, level, key: prev.key + 1 }));
    navigate('susun-ayat');
  }

  function startArti(surahNumber: number, level: GameLevel) {
    if (!isSurahUnlocked(surahNumber, isPremium)) {
      openUnlock('Surah ini tersedia di Paket Lengkap. Yuk coba 6 surah gratis dulu!');
      return;
    }
    rememberSurah(surahNumber);
    setArtiParams((prev) => ({ surah: surahNumber, level, key: prev.key + 1 }));
    navigate('tebak-arti');
  }

  function handleClaimCheckIn(): CheckInClaimResult {
    const result = claimDailyCheckIn(appState);
    if (result.claimed) {
      setAppState(result.state);
    }
    return result;
  }

  const isGameRoute = route === 'susun-ayat' || route === 'tebak-arti';

  return (
    <div
      className={`flex flex-col bg-canvas text-ink ${
        isGameRoute ? 'fixed inset-0 h-[100dvh] w-full overflow-hidden' : 'min-h-screen overflow-x-clip'
      }`}
    >
      {!isGameRoute && (
        <Header
          route={route}
          onNavigate={navigate}
          profiles={appState.profiles}
          activeProfile={activeProfile}
          isPremium={isPremium}
          lastSurah={lastSurah}
          onStartSusun={startSusun}
          onStartArti={startArti}
          onSelectProfile={(id) =>
            setAppState((prev) => ({ ...prev, activeProfileId: id }))
          }
          onAddProfile={(name) =>
            setAppState((prev) => addPlayerProfile(prev, name))
          }
          onRenameProfile={(id, name) =>
            setAppState((prev) => renamePlayerProfile(prev, id, name))
          }
          onDeleteProfile={(id) =>
            setAppState((prev) => deletePlayerProfile(prev, id))
          }
          onSelectArabicFont={(fontId) =>
            setAppState((prev) => setProfileArabicFont(prev, fontId))
          }
          onRequestUnlock={openUnlock}
        />
      )}

      <main
        className={`mx-auto w-full flex-1 ${
          isGameRoute
            ? 'flex min-h-0 max-w-[1320px] flex-col overflow-hidden px-2.5 sm:px-5'
            : 'max-w-6xl px-4 sm:px-8'
        }`}
      >
        {route === 'home' && (
          <HomeView
            key="view-home"
            profile={activeProfile}
            isPremium={isPremium}
            lastSurah={lastSurah}
            onNavigate={navigate}
            onStartSusun={startSusun}
            onStartArti={startArti}
            onRequestUnlock={openUnlock}
            onClaimCheckIn={handleClaimCheckIn}
          />
        )}

        {route === 'susun-ayat' && (
          <SusunAyatView
            key={`view-susun-${susunParams.key}`}
            profile={activeProfile}
            isPremium={isPremium}
            initialSurah={susunParams.surah}
            initialSubMode={susunParams.subMode}
            initialLevel={susunParams.level}
            onBackToMenu={() => navigate('home')}
            onToggleSound={() => setAppState((prev) => toggleProfileSound(prev))}
            onSelectSurah={rememberSurah}
            onCompleteSurah={(surahNumber, level, stars, accuracy, count, isPerfect) =>
              setAppState((prev) =>
                recordSurahSession(prev, surahNumber, 'susun', level, stars, accuracy, count, isPerfect)
              )
            }
            onMutasyabihatAnswer={(isCorrect) =>
              setAppState((prev) => recordMutasyabihatAnswer(prev, isCorrect))
            }
            onOpenAwards={() => navigate('progress')}
            onRequestUnlock={openUnlock}
          />
        )}

        {route === 'tebak-arti' && (
          <TebakArtiView
            key={`view-arti-${artiParams.key}`}
            profile={activeProfile}
            isPremium={isPremium}
            initialSurah={artiParams.surah}
            initialLevel={artiParams.level}
            onBackToMenu={() => navigate('home')}
            onToggleSound={() => setAppState((prev) => toggleProfileSound(prev))}
            onSelectSurah={rememberSurah}
            onCompleteSurah={(surahNumber, level, stars, accuracy, count, isPerfect) =>
              setAppState((prev) =>
                recordSurahSession(prev, surahNumber, 'arti', level, stars, accuracy, count, isPerfect)
              )
            }
            onOpenAwards={() => navigate('progress')}
            onRequestUnlock={openUnlock}
          />
        )}

        {route === 'progress' && (
          <ProgressView
            key="view-progress"
            profiles={appState.profiles}
            activeProfile={activeProfile}
            isPremium={isPremium}
            activatedCode={appState.activatedCode}
            onSelectProfile={(id) =>
              setAppState((prev) => ({ ...prev, activeProfileId: id }))
            }
            onAddProfile={(name) =>
              setAppState((prev) => addPlayerProfile(prev, name))
            }
            onRenameProfile={(id, name) =>
              setAppState((prev) => renamePlayerProfile(prev, id, name))
            }
            onDeleteProfile={(id) =>
              setAppState((prev) => deletePlayerProfile(prev, id))
            }
            onPlaySurah={(surah, mode, subMode = 'kata', level = 1) => {
              if (mode === 'susun') startSusun(surah, subMode, level);
              else startArti(surah, level);
            }}
            onSelectArabicFont={(fontId) =>
              setAppState((prev) => setProfileArabicFont(prev, fontId))
            }
            onRequestUnlock={openUnlock}
            onResetToDemo={() => setAppState((prev) => resetToDemoMode(prev))}
          />
        )}
      </main>

      {!isGameRoute && (
        <footer className="no-print border-t-2 border-line bg-canvas/80 pb-20 md:pb-0">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-6 text-xs text-ink-subtle sm:flex-row sm:items-center sm:px-8">
            <p>
              <strong className="font-display font-semibold text-emerald-brand">
                Rangkai Ayat Ceria
              </strong>{' '}
              — Teman bermain &amp; murojaah Al-Qur&apos;an. Tetap rujuk mushaf dan bimbingan guru
              mengaji.
            </p>
            <p className="shrink-0">Acuan Mushaf Uthmani &amp; Terjemahan Indonesia</p>
          </div>
        </footer>
      )}

      <PremiumLockModal
        open={lockModal.open}
        reason={lockModal.reason}
        soundEnabled={activeProfile.soundEnabled}
        onClose={() => setLockModal({ open: false })}
        onUnlock={(code) => setAppState((prev) => unlockPremium(prev, code))}
      />
    </div>
  );
}
