import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppRoute,
  AppState,
  ArabicFontId,
  CheckInClaimResult,
  GameLevel,
  PlayerProfile,
  SusunSubMode,
} from './types';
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
  saveAppState,
  setProfileArabicFont,
  setProfileLastSurah,
  toggleProfileSound,
} from './utils/storage';
import { isArabicFontUnlocked, isSubModeUnlocked, isSurahUnlocked } from './utils/access';
import {
  buildWhatsappUrl,
  DEFAULT_STORE_SETTINGS,
  deactivateLicense,
  fetchLicenseStatus,
  fetchStoreSettings,
  loadCloudSync,
  saveCloudSync,
  type LicenseStatus,
  type StoreSettings,
} from './utils/api';
import Header from './components/Header';
import PremiumLockModal from './components/PremiumLockModal';
import AdminPanelModal from './components/AdminPanelModal';
import LegalPrivacyModal from './components/LegalPrivacyModal';
import OfflineIndicator from './components/OfflineIndicator';
import HomeView from './views/HomeView';
import SusunAyatView from './views/SusunAyatView';
import TebakArtiView from './views/TebakArtiView';
import ProgressView from './views/ProgressView';

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [route, setRoute] = useState<AppRoute>('home');
  const [lockModal, setLockModal] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [adminOpen, setAdminOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<{ open: boolean; tab: 'privacy' | 'terms' }>({
    open: false,
    tab: 'privacy',
  });

  // Server-authoritative license & store settings
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>({ active: false });
  const [syncState, setSyncState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const skipNextAutoSyncRef = useRef(true);
  const syncTimerRef = useRef<number | null>(null);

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

  // Verify license & fetch store settings from backend on startup
  useEffect(() => {
    let active = true;
    fetchStoreSettings()
      .then((settings) => {
        if (active) setStoreSettings(settings);
      })
      .catch(() => {
        // Keep safe defaults offline
      });

    fetchLicenseStatus()
      .then((status) => {
        if (!active) return;
        setLicenseStatus(status);
        if (status.lastSyncAt) setLastSyncAt(status.lastSyncAt);
      })
      .catch(() => {
        // Keep demo mode if backend cannot be reached
      });

    return () => {
      active = false;
    };
  }, []);

  const isPremium = Boolean(licenseStatus.active);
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

  const performCloudSave = useCallback(async (stateToSave: AppState) => {
    setSyncState('saving');
    try {
      const res = await saveCloudSync({
        activeProfileId: stateToSave.activeProfileId,
        profiles: stateToSave.profiles,
      });
      setLastSyncAt(res.updatedAt);
      setSyncState('saved');
    } catch (err) {
      setSyncState('error');
      throw err;
    }
  }, []);

  // Debounced auto-sync to cloud for licensed families / schools
  useEffect(() => {
    if (!isPremium) return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      performCloudSave(appState).catch(() => {
        // Silent retry on next state update or manual sync
      });
    }, 1800);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [appState.profiles, appState.activeProfileId, isPremium, performCloudSave]);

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

  async function handleManualSyncLoad() {
    const res = await loadCloudSync();
    if (!res.hasBackup || !res.payload || !Array.isArray(res.payload.profiles) || res.payload.profiles.length === 0) {
      throw new Error('Belum ada backup progres tersimpan di cloud.');
    }
    skipNextAutoSyncRef.current = true;
    const restoredProfiles = res.payload.profiles;
    const nextActiveId = restoredProfiles.some((p) => p.id === res.payload?.activeProfileId)
      ? (res.payload.activeProfileId as string)
      : restoredProfiles[0].id;
    setAppState((prev) => ({
      ...prev,
      activeProfileId: nextActiveId,
      profiles: restoredProfiles,
    }));
    if (res.updatedAt) setLastSyncAt(res.updatedAt);
    setSyncState('saved');
  }

  async function handleDeactivateDevice() {
    try {
      await deactivateLicense();
    } finally {
      setLicenseStatus({ active: false });
      setLastSyncAt(null);
      setSyncState('idle');
    }
  }

  const isGameRoute = route === 'susun-ayat' || route === 'tebak-arti';
  const footerWaHref = buildWhatsappUrl(
    storeSettings.whatsappNumber,
    'Assalamu’alaikum, saya butuh bantuan terkait Rangkai Ayat Ceria.'
  );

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
            licenseStatus={licenseStatus}
            syncState={syncState}
            lastSyncAt={lastSyncAt}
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
            onManualSyncSave={() => performCloudSave(appState)}
            onManualSyncLoad={handleManualSyncLoad}
            onDeactivateDevice={handleDeactivateDevice}
          />
        )}
      </main>

      {!isGameRoute && (
        <footer className="no-print border-t-2 border-line bg-canvas/80 pb-20 md:pb-0">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-5 py-6 text-xs text-ink-subtle sm:flex-row sm:items-center sm:px-8">
            <div className="space-y-1">
              <p>
                <strong className="font-display font-semibold text-emerald-brand">
                  Rangkai Ayat Ceria
                </strong>{' '}
                — Teman bermain &amp; murojaah Al-Qur&apos;an. Tetap rujuk mushaf dan bimbingan guru
                mengaji.
              </p>
              <p>{storeSettings.brandNote}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-semibold shrink-0">
              <button
                type="button"
                onClick={() => setLegalModal({ open: true, tab: 'privacy' })}
                className="cursor-pointer transition-colors hover:text-emerald-brand"
              >
                Privasi
              </button>
              <button
                type="button"
                onClick={() => setLegalModal({ open: true, tab: 'terms' })}
                className="cursor-pointer transition-colors hover:text-emerald-brand"
              >
                Syarat
              </button>
              {footerWaHref && (
                <a
                  href={footerWaHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-emerald-brand"
                >
                  CS WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="cursor-pointer opacity-70 transition-opacity hover:opacity-100 hover:text-emerald-brand"
              >
                Admin
              </button>
            </div>
          </div>
        </footer>
      )}

      <OfflineIndicator />

      <PremiumLockModal
        open={lockModal.open}
        reason={lockModal.reason}
        soundEnabled={activeProfile.soundEnabled}
        storeSettings={storeSettings}
        onClose={() => setLockModal({ open: false })}
        onActivated={(status, cloudBackup) => {
          setLicenseStatus(status);
          if (status.lastSyncAt) setLastSyncAt(status.lastSyncAt);
          if (cloudBackup && Array.isArray(cloudBackup.profiles) && cloudBackup.profiles.length > 0) {
            const restored = cloudBackup.profiles as PlayerProfile[];
            const nextId = restored.some((p) => p.id === cloudBackup.activeProfileId)
              ? (cloudBackup.activeProfileId as string)
              : restored[0].id;
            skipNextAutoSyncRef.current = true;
            setAppState((prev) => ({
              ...prev,
              activeProfileId: nextId,
              profiles: restored,
            }));
          } else {
            skipNextAutoSyncRef.current = false;
          }
        }}
      />

      <AdminPanelModal
        open={adminOpen}
        storeSettings={storeSettings}
        onClose={() => setAdminOpen(false)}
        onSettingsUpdated={(updated) => setStoreSettings(updated)}
      />

      <LegalPrivacyModal
        open={legalModal.open}
        tab={legalModal.tab}
        storeSettings={storeSettings}
        onClose={() => setLegalModal({ open: false, tab: legalModal.tab })}
        onSwitchTab={(tab) => setLegalModal({ open: true, tab })}
      />
    </div>
  );
}
