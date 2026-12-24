import { LOCAL_SURAH_CONTENT } from '../data/surahs';
import type { AyahItem } from '../types';

const CACHE_PREFIX = 'mushaf_play_surah_v3_';
const memoryCache = new Map<number, AyahItem[]>();

/**
 * Normalizes quran-uthmani Unicode combining marks to match KFGQPC UthmanicHafs1Ver18.woff2:
 * - Strips stray BOM (U+FEFF) and dotted-circle placeholders (U+25CC).
 * - Converts standard sukun (U+0652) -> U+06E1 (authentic Madinah dotless head-of-khah sukun).
 * - Converts Tanzil sifr mustadir (U+06DF) -> U+0652 (small rounded zero present in UthmanicHafs1Ver18).
 * - Converts Tanzil empty-centre high stop (U+06EB, e.g. 12:11) -> U+06EC.
 * Order matters: U+0652 must be mapped to U+06E1 BEFORE U+06DF is mapped to U+0652.
 */
export function normalizeQuranText(text: string): string {
  return text
    .replace(/[\uFEFF\u25CC]/g, '')
    .replace(/\u0652/g, '\u06E1')
    .replace(/\u06DF/g, '\u0652')
    .replace(/\u06EB/g, '\u06EC')
    .trim();
}

export const BASMALAH_TEXT = normalizeQuranText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');

export function shouldShowSeparateBasmalah(surahNumber: number): boolean {
  return surahNumber !== 1 && surahNumber !== 9;
}

/**
 * Strips diacritics/tatweel/alif variants strictly for checking whether an ayah starts with Basmalah.
 */
function normalizeArabicWord(word: string): string {
  return word
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627');
}

export function stripLeadingBasmalah(text: string, surahNumber: number): string {
  if (!shouldShowSeparateBasmalah(surahNumber)) return text.trim();
  const trimmed = text.trim();
  const words = trimmed.split(/\s+/);
  if (words.length <= 4) return trimmed;

  const firstFour = words.slice(0, 4).map(normalizeArabicWord);
  if (
    firstFour[0] === 'بسم' &&
    firstFour[1] === 'الله' &&
    firstFour[2] === 'الرحمن' &&
    firstFour[3] === 'الرحيم'
  ) {
    return words.slice(4).join(' ').trim();
  }
  return trimmed;
}

/**
 * Loads Arabic (quran-uthmani) and Indonesian (id.indonesian) editions for ANY of the 114 surahs.
 * Uses local bundled data first for instant zero-latency playback, then localStorage cache,
 * and falls back to api.alquran.cloud for the full 30 Juz coverage.
 */
export async function fetchSurahAyahs(surahNumber: number): Promise<AyahItem[]> {
  if (LOCAL_SURAH_CONTENT[surahNumber]) {
    return LOCAL_SURAH_CONTENT[surahNumber].map((item) => {
      const arabic =
        item.numberInSurah === 1
          ? stripLeadingBasmalah(item.arabic, surahNumber)
          : item.arabic;
      return { ...item, arabic: normalizeQuranText(arabic) };
    });
  }

  const mem = memoryCache.get(surahNumber);
  if (mem) return mem;

  try {
    const cachedRaw = localStorage.getItem(`${CACHE_PREFIX}${surahNumber}`);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as AyahItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.map((item) => {
          const arabic =
            item.numberInSurah === 1
              ? stripLeadingBasmalah(item.arabic, surahNumber)
              : item.arabic;
          return { ...item, arabic: normalizeQuranText(arabic) };
        });
        memoryCache.set(surahNumber, cleaned);
        return cleaned;
      }
    }
  } catch {
    // Ignore storage parse error and fetch fresh
  }

  const res = await fetch(
    `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,id.indonesian`
  );
  if (!res.ok) {
    throw new Error('Gagal memuat teks surah. Periksa koneksi internet Anda.');
  }

  const json = await res.json();
  if (!json?.data || !Array.isArray(json.data) || json.data.length < 2) {
    throw new Error('Format data surah tidak lengkap.');
  }

  const arabicEdition = json.data[0];
  const indoEdition = json.data[1];

  const ayahs: AyahItem[] = arabicEdition.ayahs.map(
    (item: { numberInSurah: number; number: number; text: string }, idx: number) => ({
      numberInSurah: item.numberInSurah,
      globalNumber: item.number,
      arabic: normalizeQuranText(
        item.numberInSurah === 1
          ? stripLeadingBasmalah(item.text, surahNumber)
          : item.text
      ),
      translation: (indoEdition.ayahs[idx]?.text || '').trim(),
    })
  );

  memoryCache.set(surahNumber, ayahs);
  try {
    localStorage.setItem(`${CACHE_PREFIX}${surahNumber}`, JSON.stringify(ayahs));
  } catch {
    // Ignore quota errors
  }

  return ayahs;
}

export function getAyahAudioUrl(globalNumber?: number): string | null {
  if (!globalNumber || globalNumber < 1 || globalNumber > 6236) return null;
  return `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNumber}.mp3`;
}

/**
 * Splits an Arabic ayah cleanly into word tokens for Susun Ayat game.
 * Filters out standalone waqaf markers if any appear separately.
 */
export function splitArabicWords(text: string): string[] {
  const tokens = normalizeQuranText(text)
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^[ۖۗۘۙۚۛۜ۝۞۩]+$/.test(w));

  // If ayah is very long (>10 words), group pairs slightly so the board stays calm and playable
  if (tokens.length <= 9) return tokens;
  const grouped: string[] = [];
  const step = tokens.length > 16 ? 3 : 2;
  for (let i = 0; i < tokens.length; i += step) {
    grouped.push(tokens.slice(i, i + step).join(' '));
  }
  return grouped;
}

/**
 * Splits an Indonesian translation into readable 2-4 word phrase chunks for Rangkai Arti.
 */
export function splitTranslationChunks(text: string): string[] {
  const cleaned = text.replace(/[()[\]"“”]/g, '').replace(/\s+/g, ' ').trim();
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 4) {
    return words;
  }

  let chunkCount = 4;
  if (words.length >= 16) chunkCount = 6;
  else if (words.length >= 10) chunkCount = 5;

  const baseSize = Math.floor(words.length / chunkCount);
  const extra = words.length % chunkCount;
  const chunks: string[] = [];
  let cursor = 0;

  for (let i = 0; i < chunkCount; i++) {
    const take = baseSize + (i < extra ? 1 : 0);
    if (take > 0) {
      chunks.push(words.slice(cursor, cursor + take).join(' '));
      cursor += take;
    }
  }
  return chunks.filter(Boolean);
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Ensure order differs when array has >= 2 distinct items
  if (
    copy.length >= 2 &&
    copy.every((val, idx) => val === items[idx])
  ) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}
