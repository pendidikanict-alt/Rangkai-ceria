export type AppRoute = 'home' | 'susun-ayat' | 'tebak-arti' | 'progress';

export type SusunSubMode =
  | 'kata'
  | 'urutan'
  | 'lanjutan'
  | 'hilang'
  | 'pasangan'
  | 'mutasyabihat';

export type GameLevel = 1 | 2; // 1 = Mode Petunjuk (bantuan), 2 = Mandiri (tanpa petunjuk)

export type ArabicFontId = 'madinah' | 'amiri' | 'scheherazade' | 'noto';

export interface AyahItem {
  numberInSurah: number;
  globalNumber?: number;
  arabic: string;
  translation: string;
}

export interface SurahMeta {
  number: number;
  name: string;
  arabicName: string;
  translation: string;
  ayahCount: number;
  juz: number;
  revelation: 'Makkiyah' | 'Madaniyah';
  featured?: boolean;
}

export interface MutasyabihatChoice {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  continuation?: string;
}

export interface MutasyabihatQuestion {
  id: string;
  promptArabic: string;
  promptTranslation: string;
  correctSurah: string;
  correctAyah: number;
  correctSurahNumber: number;
  clueTitle: string;
  differenceNote: string;
  pairArabic: string;
  pairSource: string;
  options: MutasyabihatChoice[];
  juzGroup: string;
}

export interface SurahProgress {
  surahNumber: number;
  susunStars: number; // 0..3
  artiStars: number; // 0..3
  bestLevel: GameLevel;
  bestAccuracy: number; // 0..100
  attempts: number;
  perfectCount?: number;
  lastPlayed: string; // ISO date string
}

export interface PlayerProfile {
  id: string;
  name: string;
  createdAt: string;
  streakDays: number;
  lastActiveDate: string | null;
  totalAyahSolved: number;
  totalMutasyabihatSolved: number;
  mutasyabihatCorrect: number;
  surahProgress: Record<number, SurahProgress>;
  soundEnabled: boolean;
  arabicFont?: ArabicFontId;
  lastSurahNumber?: number;
  bonusStars?: number;
  lastCheckInDate?: string | null;
  checkInCycleDay?: number;
  checkInHistory?: string[];
}

export interface CheckInReward {
  day: number; // 1..7
  bonusStars: number;
  label: string;
  isMilestone: boolean;
}

export interface CheckInDayItem extends CheckInReward {
  status: 'claimed' | 'today' | 'upcoming';
}

export interface CheckInClaimResult {
  state: AppState;
  claimed: boolean;
  bonusStarsAwarded: number;
  newStreakDays: number;
  dayInCycle: number;
  isMilestone: boolean;
  label: string;
}

export interface AppState {
  activeProfileId: string;
  profiles: PlayerProfile[];
  isPremium?: boolean;
  activatedCode?: string;
}

export interface AwardCard {
  id: string;
  title: string;
  description: string;
  requirementText: string;
  unlocked: boolean;
  progressText: string;
}
