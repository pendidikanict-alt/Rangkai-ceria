import type { ArabicFontId, SusunSubMode } from '../types';

/**
 * Daftar surah yang terbuka gratis pada Mode Demo:
 * Al-Fatihah (1), Al-Asr (103), Al-Kautsar (108),
 * Al-Ikhlas (112), Al-Falaq (113), An-Nas (114)
 */
export const FREE_SURAH_NUMBERS: number[] = [1, 103, 108, 112, 113, 114];

/**
 * Mode permainan gratis di dalam halaman Susun Ayat.
 * Mode lainnya (Urutan, Sambung Ayat, Lengkapi Kata, Balik Kartu Ayat, Ayat Serupa)
 * tampil dengan gembok emas dan terbuka di Paket Lengkap.
 */
export const FREE_SUB_MODES: SusunSubMode[] = ['kata'];

/**
 * Kode aktivasi contoh (Tahap 1 - client-side demo).
 * Pada Tahap 2, verifikasi kode dilakukan melalui server & database.
 */
export const DEMO_ACTIVATION_CODES: string[] = [
  'CERIA-DEMO-2026',
  'RANGKAI-FULL',
  'BERKAH-PRO',
];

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

export function validateActivationCode(input: string): boolean {
  const normalized = normalizeActivationCode(input);
  return DEMO_ACTIVATION_CODES.includes(normalized);
}
