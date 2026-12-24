import type {
  AppState,
  ArabicFontId,
  AwardCard,
  GameLevel,
  PlayerProfile,
  SurahProgress,
} from '../types';

export const ARABIC_FONT_OPTIONS: {
  id: ArabicFontId;
  label: string;
  tag: string;
  description: string;
  cssFamily: string;
}[] = [
  {
    id: 'madinah',
    label: 'Mushaf Madinah',
    tag: 'Standar Resmi',
    description: 'Font asli KFGQPC Uthmanic Hafs standar cetakan Mushaf Madinah.',
    cssFamily: '"UthmanicHafs", "Amiri", "Traditional Arabic", serif',
  },
  {
    id: 'amiri',
    label: 'Amiri',
    tag: 'Klasik Mushaf',
    description: 'Anggun ala mushaf cetak klasik dengan harakat lengkap.',
    cssFamily: '"Amiri", "Traditional Arabic", serif',
  },
  {
    id: 'scheherazade',
    label: 'Scheherazade New',
    tag: 'Ramah Anak',
    description: 'Bentuk huruf sederhana & jarak harakat sangat rapi, mudah dibaca anak.',
    cssFamily: '"Scheherazade New", "Amiri", serif',
  },
  {
    id: 'noto',
    label: 'Noto Naskh',
    tag: 'Tajam di HP',
    description: 'Gaya bersih, modern, dan sangat jelas di layar kecil.',
    cssFamily: '"Noto Naskh Arabic", "Amiri", serif',
  },
];

export function getArabicFontFamily(fontId?: ArabicFontId): string {
  const found = ARABIC_FONT_OPTIONS.find((opt) => opt.id === fontId);
  return found ? found.cssFamily : ARABIC_FONT_OPTIONS[0].cssFamily;
}

const FONT_MIGRATION_KEY = 'mushaf_play_font_madinah_v1';

const STORAGE_KEY = 'mushaf_play_state_v1';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createProfile(id: string, name: string): PlayerProfile {
  return {
    id,
    name: name.trim() || 'Pemain',
    createdAt: new Date().toISOString(),
    streakDays: 0,
    lastActiveDate: null,
    totalAyahSolved: 0,
    totalMutasyabihatSolved: 0,
    mutasyabihatCorrect: 0,
    surahProgress: {},
    soundEnabled: true,
    arabicFont: 'madinah',
  };
}

function createDefaultState(): AppState {
  const first: PlayerProfile = {
    id: 'profile-aisyah',
    name: 'Aisyah',
    createdAt: new Date().toISOString(),
    streakDays: 3,
    lastActiveDate: todayKey(),
    totalAyahSolved: 11,
    totalMutasyabihatSolved: 4,
    mutasyabihatCorrect: 4,
    soundEnabled: true,
    arabicFont: 'madinah',
    surahProgress: {
      112: {
        surahNumber: 112,
        susunStars: 3,
        artiStars: 3,
        bestLevel: 2,
        bestAccuracy: 100,
        attempts: 2,
        lastPlayed: new Date().toISOString(),
      },
      108: {
        surahNumber: 108,
        susunStars: 3,
        artiStars: 2,
        bestLevel: 1,
        bestAccuracy: 92,
        attempts: 1,
        lastPlayed: new Date().toISOString(),
      },
      113: {
        surahNumber: 113,
        susunStars: 2,
        artiStars: 0,
        bestLevel: 1,
        bestAccuracy: 85,
        attempts: 1,
        lastPlayed: new Date().toISOString(),
      },
    },
  };

  const second = createProfile('profile-umar', 'Umar');

  return {
    activeProfileId: first.id,
    profiles: [first, second],
    isPremium: false,
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as AppState;
    if (!Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      return createDefaultState();
    }
    if (!parsed.profiles.some((p) => p.id === parsed.activeProfileId)) {
      parsed.activeProfileId = parsed.profiles[0].id;
    }
    const needsMadinahDefault = !localStorage.getItem(FONT_MIGRATION_KEY);
    if (needsMadinahDefault) {
      localStorage.setItem(FONT_MIGRATION_KEY, '1');
    }
    return {
      ...parsed,
      profiles: needsMadinahDefault
        ? parsed.profiles.map((p) =>
            !p.arabicFont || p.arabicFont === 'amiri'
              ? { ...p, arabicFont: 'madinah' as ArabicFontId }
              : p
          )
        : parsed.profiles,
      isPremium: Boolean(parsed.isPremium),
    };
  } catch {
    return createDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveProfile(state: AppState): PlayerProfile {
  return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
}

function updateStreak(profile: PlayerProfile): { streakDays: number; lastActiveDate: string } {
  const today = todayKey();
  if (profile.lastActiveDate === today) {
    return { streakDays: Math.max(1, profile.streakDays), lastActiveDate: today };
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (profile.lastActiveDate === yesterday) {
    return { streakDays: profile.streakDays + 1, lastActiveDate: today };
  }
  return { streakDays: 1, lastActiveDate: today };
}

export function recordSurahSession(
  state: AppState,
  surahNumber: number,
  mode: 'susun' | 'arti',
  level: GameLevel,
  stars: number,
  accuracy: number,
  ayahsSolvedCount: number,
  isPerfect = false
): AppState {
  const active = getActiveProfile(state);
  const existing: SurahProgress = active.surahProgress[surahNumber] || {
    surahNumber,
    susunStars: 0,
    artiStars: 0,
    bestLevel: level,
    bestAccuracy: 0,
    attempts: 0,
    perfectCount: 0,
    lastPlayed: new Date().toISOString(),
  };

  const updatedProgress: SurahProgress = {
    ...existing,
    susunStars: mode === 'susun' ? Math.max(existing.susunStars, stars) : existing.susunStars,
    artiStars: mode === 'arti' ? Math.max(existing.artiStars, stars) : existing.artiStars,
    bestLevel: Math.max(existing.bestLevel, level) as GameLevel,
    bestAccuracy: Math.max(existing.bestAccuracy, accuracy),
    attempts: existing.attempts + 1,
    perfectCount: (existing.perfectCount ?? 0) + (isPerfect ? 1 : 0),
    lastPlayed: new Date().toISOString(),
  };

  const streak = updateStreak(active);

  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id
        ? {
            ...p,
            streakDays: streak.streakDays,
            lastActiveDate: streak.lastActiveDate,
            lastSurahNumber: surahNumber,
            totalAyahSolved: p.totalAyahSolved + ayahsSolvedCount,
            surahProgress: {
              ...p.surahProgress,
              [surahNumber]: updatedProgress,
            },
          }
        : p
    ),
  };
}

export function recordMutasyabihatAnswer(state: AppState, isCorrect: boolean): AppState {
  const active = getActiveProfile(state);
  const streak = updateStreak(active);
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id
        ? {
            ...p,
            streakDays: streak.streakDays,
            lastActiveDate: streak.lastActiveDate,
            totalMutasyabihatSolved: p.totalMutasyabihatSolved + 1,
            mutasyabihatCorrect: p.mutasyabihatCorrect + (isCorrect ? 1 : 0),
          }
        : p
    ),
  };
}

export function addPlayerProfile(state: AppState, name: string): AppState {
  const id = `profile-${Date.now()}`;
  const created = createProfile(id, name);
  return {
    activeProfileId: id,
    profiles: [...state.profiles, created],
  };
}

export function deletePlayerProfile(state: AppState, profileId: string): AppState {
  if (state.profiles.length <= 1) return state;
  const remaining = state.profiles.filter((p) => p.id !== profileId);
  return {
    activeProfileId: state.activeProfileId === profileId ? remaining[0].id : state.activeProfileId,
    profiles: remaining,
  };
}

export function toggleProfileSound(state: AppState): AppState {
  const active = getActiveProfile(state);
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id ? { ...p, soundEnabled: !p.soundEnabled } : p
    ),
  };
}

export function setProfileArabicFont(state: AppState, arabicFont: ArabicFontId): AppState {
  const active = getActiveProfile(state);
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id ? { ...p, arabicFont } : p
    ),
  };
}

export function setProfileLastSurah(state: AppState, lastSurahNumber: number): AppState {
  const active = getActiveProfile(state);
  if (active.lastSurahNumber === lastSurahNumber) return state;
  return {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id ? { ...p, lastSurahNumber } : p
    ),
  };
}

export function unlockPremium(state: AppState, activatedCode: string): AppState {
  return {
    ...state,
    isPremium: true,
    activatedCode,
  };
}

export function resetToDemoMode(state: AppState): AppState {
  return {
    ...state,
    isPremium: false,
    activatedCode: undefined,
  };
}

export function computeProfileStats(profile: PlayerProfile) {
  const entries = Object.values(profile.surahProgress);
  const totalStars = entries.reduce((sum, item) => sum + item.susunStars + item.artiStars, 0);
  const surahsCompleted = entries.filter((item) => item.susunStars > 0 || item.artiStars > 0).length;
  const level2Mastered = entries.filter((item) => item.bestLevel === 2).length;
  const perfectSurahs = entries.filter((item) => (item.perfectCount ?? 0) > 0).length;
  const avgAccuracy =
    entries.length > 0
      ? Math.round(entries.reduce((sum, item) => sum + item.bestAccuracy, 0) / entries.length)
      : 0;

  return {
    totalStars,
    surahsCompleted,
    level2Mastered,
    perfectSurahs,
    avgAccuracy,
  };
}

export function computeAwards(profile: PlayerProfile): AwardCard[] {
  const stats = computeProfileStats(profile);

  return [
    {
      id: 'first-surah',
      title: 'Langkah Pertama',
      description: 'Menyelesaikan minimal satu surah pada mode Susun Ayat atau Tebak Arti.',
      requirementText: '1 surah selesai',
      unlocked: stats.surahsCompleted >= 1,
      progressText: `${Math.min(stats.surahsCompleted, 1)} / 1`,
    },
    {
      id: 'stars-10',
      title: 'Pengumpul Bintang',
      description: 'Meraih 10 bintang dari latihan murojaah rutin.',
      requirementText: '10 bintang',
      unlocked: stats.totalStars >= 10,
      progressText: `${Math.min(stats.totalStars, 10)} / 10`,
    },
    {
      id: 'level-2-master',
      title: 'Hafidz Mandiri',
      description: 'Menyelesaikan surah pada Level 2 tanpa bantuan bayangan.',
      requirementText: '1 surah Level 2',
      unlocked: stats.level2Mastered >= 1,
      progressText: `${Math.min(stats.level2Mastered, 1)} / 1`,
    },
    {
      id: 'mutasyabihat-pro',
      title: 'Penjaga Ayat Serupa',
      description: 'Menjawab benar 5 soal latihan ayat mutasyabihat.',
      requirementText: '5 jawaban benar',
      unlocked: profile.mutasyabihatCorrect >= 5,
      progressText: `${Math.min(profile.mutasyabihatCorrect, 5)} / 5`,
    },
    {
      id: 'surah-5',
      title: 'Penjelajah Juz Amma',
      description: 'Menyelesaikan 5 surah berbeda dengan penuh konsistensi.',
      requirementText: '5 surah selesai',
      unlocked: stats.surahsCompleted >= 5,
      progressText: `${Math.min(stats.surahsCompleted, 5)} / 5`,
    },
    {
      id: 'mumtaz-perfect',
      title: 'Penghafal Teliti (Mumtaz)',
      description: 'Menyelesaikan 1 surah penuh tanpa salah dan tanpa bantuan sama sekali.',
      requirementText: '1 surah sempurna',
      unlocked: stats.perfectSurahs >= 1,
      progressText: `${Math.min(stats.perfectSurahs, 1)} / 1`,
    },
  ];
}
