import type {
  AppState,
  ArabicFontId,
  AwardCard,
  CheckInClaimResult,
  CheckInDayItem,
  CheckInReward,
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

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayKey(): string {
  return localDateKey();
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateKey(d);
}

export const DAILY_CHECKIN_REWARDS: CheckInReward[] = [
  { day: 1, bonusStars: 1, label: 'Awal Semangat', isMilestone: false },
  { day: 2, bonusStars: 1, label: 'Lanjut Murojaah', isMilestone: false },
  { day: 3, bonusStars: 2, label: 'Konsisten!', isMilestone: true },
  { day: 4, bonusStars: 2, label: 'Makin Kuat', isMilestone: false },
  { day: 5, bonusStars: 2, label: 'Rajin Sekali', isMilestone: false },
  { day: 6, bonusStars: 3, label: 'Hampir Puncak', isMilestone: false },
  { day: 7, bonusStars: 5, label: 'Juara Pekanan', isMilestone: true },
];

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
    bonusStars: 0,
    lastCheckInDate: null,
    checkInCycleDay: 0,
    checkInHistory: [],
  };
}

function createDefaultState(): AppState {
  const first = createProfile('profile-default', 'Pemain');

  return {
    activeProfileId: first.id,
    profiles: [first],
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
      isPremium: false,
      activatedCode: undefined,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    const safeLocal = {
      activeProfileId: state.activeProfileId,
      profiles: state.profiles,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safeLocal));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveProfile(state: AppState): PlayerProfile {
  return state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
}

function updateStreak(profile: PlayerProfile): { streakDays: number; lastActiveDate: string } {
  const today = todayKey();
  if (profile.lastActiveDate === today || profile.lastCheckInDate === today) {
    return { streakDays: Math.max(1, profile.streakDays), lastActiveDate: today };
  }
  const yesterday = yesterdayKey();
  if (profile.lastActiveDate === yesterday || profile.lastCheckInDate === yesterday) {
    return { streakDays: profile.streakDays + 1, lastActiveDate: today };
  }
  return { streakDays: 1, lastActiveDate: today };
}

export function getCheckInStatus(profile: PlayerProfile): {
  alreadyClaimedToday: boolean;
  currentStreak: number;
  bonusStarsTotal: number;
  currentCycleDay: number;
  nextReward: CheckInReward;
  tomorrowReward: CheckInReward;
  days: CheckInDayItem[];
} {
  const today = todayKey();
  const yesterday = yesterdayKey();
  const alreadyClaimedToday = profile.lastCheckInDate === today;

  const isActiveToday = profile.lastActiveDate === today || alreadyClaimedToday;
  const isActiveYesterday =
    profile.lastActiveDate === yesterday || profile.lastCheckInDate === yesterday;
  const streakAlive = isActiveToday || isActiveYesterday;
  const currentStreak = streakAlive ? profile.streakDays : 0;

  let currentCycleDay = 1;
  if (alreadyClaimedToday) {
    const saved = profile.checkInCycleDay || ((Math.max(1, currentStreak) - 1) % 7) + 1;
    currentCycleDay = Math.min(7, Math.max(1, saved));
  } else if (profile.lastCheckInDate === yesterday && (profile.checkInCycleDay ?? 0) > 0) {
    currentCycleDay = ((profile.checkInCycleDay as number) % 7) + 1;
  } else if (isActiveToday && currentStreak > 0) {
    // Player already practiced today without claiming check-in yet — align cycle day with streak
    currentCycleDay = ((currentStreak - 1) % 7) + 1;
  } else if (isActiveYesterday && currentStreak > 0) {
    currentCycleDay = (currentStreak % 7) + 1;
  } else {
    currentCycleDay = 1;
  }

  const nextReward = DAILY_CHECKIN_REWARDS[currentCycleDay - 1];
  const tomorrowReward = DAILY_CHECKIN_REWARDS[currentCycleDay % 7];

  const days: CheckInDayItem[] = DAILY_CHECKIN_REWARDS.map((reward) => {
    let status: CheckInDayItem['status'] = 'upcoming';
    if (alreadyClaimedToday) {
      status = reward.day <= currentCycleDay ? 'claimed' : 'upcoming';
    } else if (reward.day < currentCycleDay) {
      status = 'claimed';
    } else if (reward.day === currentCycleDay) {
      status = 'today';
    }
    return {
      ...reward,
      status,
    };
  });

  return {
    alreadyClaimedToday,
    currentStreak,
    bonusStarsTotal: profile.bonusStars ?? 0,
    currentCycleDay,
    nextReward,
    tomorrowReward,
    days,
  };
}

export function claimDailyCheckIn(state: AppState): CheckInClaimResult {
  const active = getActiveProfile(state);
  const status = getCheckInStatus(active);

  if (status.alreadyClaimedToday) {
    return {
      state,
      claimed: false,
      bonusStarsAwarded: 0,
      newStreakDays: active.streakDays,
      dayInCycle: status.currentCycleDay,
      isMilestone: status.nextReward.isMilestone,
      label: status.nextReward.label,
    };
  }

  const today = todayKey();
  const yesterday = yesterdayKey();

  let newStreakDays = 1;
  if (active.lastActiveDate === today) {
    // Already practiced today; keep streak intact and reward the check-in bonus
    newStreakDays = Math.max(1, active.streakDays);
  } else if (active.lastCheckInDate === yesterday || active.lastActiveDate === yesterday) {
    newStreakDays = active.streakDays + 1;
  }

  const reward = status.nextReward;
  const existingHistory = Array.isArray(active.checkInHistory) ? active.checkInHistory : [];
  const nextHistory = [today, ...existingHistory.filter((d) => d !== today)].slice(0, 14);

  const nextState: AppState = {
    ...state,
    profiles: state.profiles.map((p) =>
      p.id === active.id
        ? {
            ...p,
            streakDays: newStreakDays,
            lastActiveDate: today,
            lastCheckInDate: today,
            checkInCycleDay: reward.day,
            bonusStars: (p.bonusStars ?? 0) + reward.bonusStars,
            checkInHistory: nextHistory,
          }
        : p
    ),
  };

  return {
    state: nextState,
    claimed: true,
    bonusStarsAwarded: reward.bonusStars,
    newStreakDays,
    dayInCycle: reward.day,
    isMilestone: reward.isMilestone,
    label: reward.label,
  };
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
    ...state,
    activeProfileId: id,
    profiles: [...state.profiles, created],
  };
}

export function renamePlayerProfile(
  state: AppState,
  profileId: string,
  newName: string
): AppState {
  const trimmed = newName.trim().slice(0, 24);
  if (!trimmed) return state;
  return {
    ...state,
    profiles: state.profiles.map((p) => (p.id === profileId ? { ...p, name: trimmed } : p)),
  };
}

export function deletePlayerProfile(state: AppState, profileId: string): AppState {
  if (state.profiles.length <= 1) return state;
  const remaining = state.profiles.filter((p) => p.id !== profileId);
  return {
    ...state,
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
  const surahStars = entries.reduce((sum, item) => sum + item.susunStars + item.artiStars, 0);
  const bonusStars = profile.bonusStars ?? 0;
  const totalStars = surahStars + bonusStars;
  const surahsCompleted = entries.filter((item) => item.susunStars > 0 || item.artiStars > 0).length;
  const level2Mastered = entries.filter((item) => item.bestLevel === 2).length;
  const perfectSurahs = entries.filter((item) => (item.perfectCount ?? 0) > 0).length;
  const avgAccuracy =
    entries.length > 0
      ? Math.round(entries.reduce((sum, item) => sum + item.bestAccuracy, 0) / entries.length)
      : 0;

  return {
    surahStars,
    bonusStars,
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
      description: 'Menyelesaikan minimal satu surah pada mode Susun Ayat atau Rangkai Arti.',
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
      description: 'Menyelesaikan surah pada Level 2 (Mode Mandiri) tanpa petunjuk.',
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
      description: 'Menyelesaikan 1 surah penuh dengan 0 keliru dan 0 bantuan.',
      requirementText: '1 surah sempurna',
      unlocked: stats.perfectSurahs >= 1,
      progressText: `${Math.min(stats.perfectSurahs, 1)} / 1`,
    },
    {
      id: 'streak-7',
      title: 'Istiqomah 7 Hari',
      description: 'Menjaga semangat murojaah dan absen harian selama 7 hari berturut-turut.',
      requirementText: '7 hari streak',
      unlocked: profile.streakDays >= 7,
      progressText: `${Math.min(profile.streakDays, 7)} / 7`,
    },
  ];
}
