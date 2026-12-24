import type { ArabicFontId, SusunSubMode } from '../types';

/**
 * Daftar surah yang terbuka gratis pada Mode Demo:
 * Al-Fatihah (1), Al-Asr (103), Al-Kautsar (108),
 * Al-Ikhlas (112), Al-Falaq (113), An-Nas (114)
 */
export const FREE_SURAH_NUMBERS: number[] = [1, 103, 108, 112, 113, 114];

/**
 * Mode permainan gratis di dalam halaman Susun Ayat.
 * Mode lainnya terbuka di Paket Lengkap setelah lisensi terverifikasi di server.
 */
export const FREE_SUB_MODES: SusunSubMode[] = ['kata'];

export function isSurahUnlocked(surahNumber: number, isPremium: boolean): boolean {
  if (isPremium) return true;
  return FREE_SURAH_NUMBERS.includes(surahNumber);
}

export function isSubModeUnlocked(subMode: SusunSubMode, isPremium: boolean): boolean {
  if (isPremium) return true;
  return FREE_SUB_MODES.includes(subMode);
}

export function isArabicFontUnlocked(fontId: ArabicFontId, isPremium: boolean): boolean {
  if (isPremium) return true;
  return fontId === 'madinah' || fontId === 'amiri';
}

export function normalizeActivationCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}
