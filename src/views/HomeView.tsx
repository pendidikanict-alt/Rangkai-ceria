import {
  ArrowRight,
  Star,
  BookOpen,
  Target,
  Flame,
  Award,
  Play,
  Link2,
  Puzzle,
  LayoutGrid,
  Sparkles,
  RotateCcw,
  Lock,
  ListOrdered,
} from 'lucide-react';
import { ALL_SURAHS, getSurahMeta } from '../data/surahs';
import type { AppRoute, CheckInClaimResult, GameLevel, PlayerProfile, SusunSubMode } from '../types';
import { computeProfileStats } from '../utils/storage';
import { isSubModeUnlocked, isSurahUnlocked } from '../utils/access';
import StarRow from '../components/StarRow';
import DailyCheckInCard from '../components/DailyCheckInCard';

interface HomeViewProps {
  profile: PlayerProfile;
  isPremium: boolean;
  lastSurah: number;
  onNavigate: (route: AppRoute) => void;
  onStartSusun: (surahNumber: number, subMode: SusunSubMode, level: GameLevel) => void;
  onStartArti: (surahNumber: number, level: GameLevel) => void;
  onRequestUnlock: (reason?: string) => void;
  onClaimCheckIn: () => CheckInClaimResult;
}

const HERO_IMAGE = '/src/assets/images/kids_hero_sharia_clean_1798091688794.jpg';
const MODE_SUSUN_IMAGE = '/src/assets/images/kids_mode_susun_nofaces_1798091673212.jpg';
const MODE_ARTI_IMAGE = '/src/assets/images/kids_mode_arti_nofaces_1798091673096.jpg';

export default function HomeView({
  profile,
  isPremium,
  lastSurah,
  onNavigate,
  onStartSusun,
  onStartArti,
  onRequestUnlock,
  onClaimCheckIn,
}: HomeViewProps) {
  const stats = computeProfileStats(profile);
  const featuredSurahs = ALL_SURAHS.filter((s) => s.featured).slice(0, 6);

  // Deterministic daily challenge surah (rotates across Juz 30 featured surahs)
  const daySeed = Math.floor(Date.now() / 86400000);
  const dailyPool = [112, 113, 114, 108, 103, 110, 109, 94, 93, 95, 97];
  const dailySurahNum = dailyPool[daySeed % dailyPool.length];
  const dailySurah = getSurahMeta(dailySurahNum);

  // Recommend a played surah needing murojaah (accuracy < 90 or susunStars < 3)
  const reviewCandidate = Object.values(profile.surahProgress)
    .filter((p) => p.bestAccuracy < 90 || p.susunStars < 3)
    .sort((a, b) => a.bestAccuracy - b.bestAccuracy)[0];
  const reviewSurah = reviewCandidate ? getSurahMeta(reviewCandidate.surahNumber) : null;

  return (
    <div className="animate-page-enter space-y-12 pb-16 pt-5 sm:space-y-14 sm:pt-10">
      {/* Cheerful 2-Column Hero Split */}
      <section className="grid grid-cols-1 items-center gap-7 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="font-display text-sm font-semibold text-emerald-brand sm:text-base">
            Assalamu&apos;alaikum, {profile.name}!
          </p>
          <h1 className="font-title kid-sticker-text mt-2 text-[clamp(2.05rem,5.2vw,3.8rem)] leading-[1.14] text-ink [text-wrap:balance]">
            Main <span className="text-emerald-brand">susun ayat</span>, hafalan jadi{' '}
            <span className="text-brass">makin kuat!</span>
          </h1>
          <p className="mt-3.5 text-[15px] leading-relaxed text-ink-muted sm:mt-4 sm:text-base">
            Biar tidak bosan dan tidak tertukar, yuk susun potongan ayat Arab dan rangkai artinya
            seperti bermain puzzle. Kumpulkan bintang di setiap surah!
          </p>

          <div className="mt-6 flex w-full flex-col gap-3 min-[360px]:flex-row min-[360px]:items-center sm:mt-7 sm:w-auto sm:gap-3.5">
            <button
              type="button"
              onClick={() => onStartSusun(lastSurah, 'kata', 2)}
              className="toy-btn-primary font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-brand px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-brand sm:w-auto sm:gap-2.5 sm:px-7 sm:py-3.5 sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mulai Bermain</span>
            </button>
            <button
              type="button"
              onClick={() => onStartArti(lastSurah, 2)}
              className="toy-btn-white font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl border-2 border-line-strong bg-surface px-5 py-3 text-sm font-semibold text-ink hover:bg-emerald-tint/60 sm:w-auto sm:px-6 sm:py-3.5 sm:text-base"
            >
              <span>Rangkai Arti</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative overflow-hidden rounded-3xl border-2 border-[#e9dfc8] bg-[#fdf5e6] shadow-[0_8px_0_#e5decb]">
            <img
              src={HERO_IMAGE}
              alt="Anak muslim ceria membaca Al-Qur'an bersama dengan bintang-bintang emas"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] h-full w-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        </div>
      </section>

      {/* Playful 4-Column Trophy Strip */}
      <section aria-label="Ringkasan capaian" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border-2 border-[#f2e2b6] bg-brass-soft/80 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-brass-deep">
            <Star className="h-5 w-5 fill-brass text-brass" />
            <span className="font-display text-xs font-semibold">Bintangku</span>
          </div>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-ink">
            {stats.totalStars}
            {stats.bonusStars > 0 && (
              <span className="ml-1.5 text-xs font-bold text-brass-deep">
                (+{stats.bonusStars} bonus)
              </span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[#cbe8dc] bg-emerald-tint p-4 sm:p-5">
          <div className="flex items-center gap-2 text-emerald-brand">
            <BookOpen className="h-5 w-5" />
            <span className="font-display text-xs font-semibold">Surah Selesai</span>
          </div>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-ink">
            {stats.surahsCompleted}
            <span className="ml-1 text-sm font-medium text-ink-subtle">/ 114</span>
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[#cce3f5] bg-sky-soft p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sky-brand">
            <Target className="h-5 w-5" />
            <span className="font-display text-xs font-semibold">Akurasi</span>
          </div>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-ink">
            {stats.avgAccuracy}%
          </p>
        </div>

        <div className="rounded-2xl border-2 border-[#f3d1cd] bg-rose-soft p-4 sm:p-5">
          <div className="flex items-center gap-2 text-coral">
            <Flame className="h-5 w-5 fill-coral/25" />
            <span className="font-display text-xs font-semibold">Hari Semangat</span>
          </div>
          <p className="font-display tabular-nums mt-2 text-3xl font-bold text-ink">
            {profile.streakDays}
            <span className="ml-1 text-sm font-medium text-ink-subtle">hari</span>
          </p>
        </div>
      </section>

      {/* Absen Harian & Bonus Streak */}
      <DailyCheckInCard profile={profile} onClaimCheckIn={onClaimCheckIn} />

      {/* Tantangan Hari Ini & Rekomendasi Murojaah */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-[#f2d78a] bg-gradient-to-br from-[#fff8e1] to-[#fffdf5] p-5 shadow-[0_5px_0_#eddba0] sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brass text-white shadow-[0_3px_0_var(--color-brass-deep)]">
              <Sparkles className="h-6 w-6" />
            </span>
            <div>
              <p className="font-display text-xs text-brass-deep">Tantangan Hari Ini</p>
              <h3 className="font-title text-xl text-ink">
                QS. {dailySurah.name}{' '}
                <span className="font-arabic-compact text-lg text-emerald-brand" dir="rtl">
                  {dailySurah.arabicName}
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                Coba raih gelar Mumtaz (0 salah) hari ini!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isPremium) {
                onRequestUnlock(
                  'Tantangan Hari Ini mode Lengkapi Kata tersedia di Paket Lengkap. Yuk coba Susun Kata gratis!'
                );
                return;
              }
              onStartSusun(dailySurah.number, 'hilang', 2);
            }}
            className="toy-btn-primary font-display inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-emerald-brand px-4 py-2.5 text-xs text-white hover:bg-emerald-brand-hover"
          >
            {!isPremium && <Lock className="h-3.5 w-3.5 text-[#ffe394]" />}
            <span>Main Sekarang</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-3xl border-2 border-[#c2e1f5] bg-gradient-to-br from-[#ecf6fd] to-[#f8fcff] p-5 shadow-[0_5px_0_#cfe4f2] sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-brand text-white shadow-[0_3px_0_var(--color-sky-deep)]">
              <RotateCcw className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-xs text-sky-brand">
                {reviewSurah ? 'Yuk Ulangi (Murojaah)' : 'Semua Mantap!'}
              </p>
              <h3 className="font-title text-xl text-ink">
                {reviewSurah ? `QS. ${reviewSurah.name}` : 'Main Balik Kartu Ayat'}
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                {reviewSurah
                  ? `Akurasi terbaik ${reviewCandidate.bestAccuracy}% · ayo kejar 3 bintang!`
                  : 'Balik kartu untuk menguji hafalan ayat & artinya!'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!isPremium) {
                onRequestUnlock(
                  'Mode Sambung Ayat & Balik Kartu Ayat tersedia di Paket Lengkap.'
                );
                return;
              }
              if (reviewSurah) onStartSusun(reviewSurah.number, 'lanjutan', 2);
              else onStartSusun(112, 'pasangan', 2);
            }}
            className="toy-btn-white font-display inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-[#a8d2ee] bg-white px-4 py-2.5 text-xs text-sky-deep hover:bg-sky-soft"
          >
            {!isPremium && <Lock className="h-3.5 w-3.5 text-brass" />}
            <span>{reviewSurah ? 'Ulangi Yuk' : 'Buka Kartu'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Illustrated Game Mode Cards */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              Pilih Permainan Seru
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Mode Mandiri untuk menguji hafalan, atau pilih Mode Petunjuk saat mulai belajar!
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('progress')}
            className="font-display inline-flex cursor-pointer items-center gap-1.5 self-start text-sm font-semibold text-emerald-brand hover:underline sm:self-auto"
          >
            <Award className="h-4 w-4 text-brass" />
            <span>Lihat Sertifikatku</span>
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {/* Mode 1: Susun Kata */}
          <button
            type="button"
            onClick={() => onStartSusun(lastSurah, 'kata', 2)}
            className="toy-card group flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#cfe9de] bg-surface text-left hover:border-emerald-brand"
          >
            <div className="overflow-hidden bg-[#eaf8f3]">
              <img
                src={MODE_SUSUN_IMAGE}
                alt="Balok puzzle kayu warna-warni di atas buku cerita"
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs font-semibold text-emerald-brand">
                  Mode 1 · Level 1 &amp; 2
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Susun Kata di Mushaf
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Pasang potongan kata Arab dari kanan ke kiri sampai ayatnya lengkap!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-brand-deep bg-emerald-brand px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_var(--color-emerald-brand-deep)] transition-all group-hover:bg-emerald-brand-hover">
                Ayo Susun
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 2: Rangkai Arti */}
          <button
            type="button"
            onClick={() => onStartArti(lastSurah, 2)}
            className="toy-card group flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#f3e1b4] bg-surface text-left hover:border-brass"
          >
            <div className="overflow-hidden bg-[#fff9ec]">
              <img
                src={MODE_ARTI_IMAGE}
                alt="Buku cerita terbuka bercahaya dengan lentera hangat dan bintang"
                referrerPolicy="no-referrer"
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs font-semibold text-brass-deep">
                  Mode 2 · Pahami Makna
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Rangkai Arti Ayat
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Susun potongan arti bahasa Indonesia di bawah ayat biar paham ceritanya!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-brass-deep bg-brass px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_var(--color-brass-deep)] transition-all group-hover:bg-[#d8890e]">
                Main Rangkai Arti
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 3: Sambung Ayat Berikutnya */}
          <button
            type="button"
            onClick={() =>
              isSubModeUnlocked('lanjutan', isPremium)
                ? onStartSusun(lastSurah, 'lanjutan', 2)
                : onRequestUnlock('Permainan Sambung Ayat tersedia di Paket Lengkap.')
            }
            className="toy-card group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#f3d1cd] bg-surface text-left hover:border-coral"
          >
            {!isSubModeUnlocked('lanjutan', isPremium) && (
              <span className="font-display absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-xl border-2 border-[#e6c25b] bg-brass-soft px-2.5 py-1 text-[11px] font-bold text-brass-deep shadow-[0_2px_0_#e6d08e]">
                <Lock className="h-3 w-3 text-brass" />
                Lengkap
              </span>
            )}
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#fdeceb] via-[#fff5f0] to-[#fff4d8] p-6">
              <div className="animate-gentle-float relative flex flex-col items-center gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-16 w-24 items-center justify-center rounded-2xl border-2 border-[#f0c0ba] bg-white shadow-[0_4px_0_#f0c0ba]">
                    <span className="font-arabic-compact text-xl text-ink" dir="rtl">
                      آيَةُ ١
                    </span>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-coral text-white shadow-[0_3px_0_#bd4f46]">
                    <Link2 className="h-4 w-4" />
                  </span>
                  <div className="flex h-16 w-24 items-center justify-center rounded-2xl border-2 border-dashed border-coral bg-rose-soft/70">
                    <span className="font-display text-2xl font-bold text-coral">؟</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl border-2 border-[#f3d1cd] bg-white px-4 py-1.5 shadow-[0_3px_0_#f0d1cd]">
                  <Star className="h-4 w-4 fill-brass text-brass" />
                  <span className="font-display text-xs font-bold text-coral">
                    Sambung Ayat Berikutnya
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs font-semibold text-coral">
                  Mode 3 · Baru &amp; Seru!
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Sambung Ayat Berikutnya
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Baca atau putar 1 ayat, lalu pilih sambungan ayat berikutnya dari 4 kotak pilihan!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#b84b42] bg-coral px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_#b84b42] transition-all group-hover:bg-[#d25b51]">
                {!isSubModeUnlocked('lanjutan', isPremium) && (
                  <Lock className="h-4 w-4 text-[#ffe8a6]" />
                )}
                Main Sambung Ayat
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 4: Lengkapi Kata Ayat */}
          <button
            type="button"
            onClick={() =>
              isSubModeUnlocked('hilang', isPremium)
                ? onStartSusun(lastSurah, 'hilang', 2)
                : onRequestUnlock('Permainan Lengkapi Kata tersedia di Paket Lengkap.')
            }
            className="toy-card group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#dcd4f5] bg-surface text-left hover:border-[#6d59c9]"
          >
            {!isSubModeUnlocked('hilang', isPremium) && (
              <span className="font-display absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-xl border-2 border-[#e6c25b] bg-brass-soft px-2.5 py-1 text-[11px] font-bold text-brass-deep shadow-[0_2px_0_#e6d08e]">
                <Lock className="h-3 w-3 text-brass" />
                Lengkap
              </span>
            )}
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#f3f0fc] via-[#f8f6ff] to-[#e9f5f0] p-6">
              <div className="animate-gentle-float flex flex-col items-center gap-3">
                <div className="flex items-center gap-2" dir="rtl">
                  <span className="font-arabic-compact rounded-2xl border-2 border-[#d3cbf0] bg-white px-3.5 py-2 text-2xl text-ink shadow-[0_4px_0_#d3cbf0]">
                    قُلْ
                  </span>
                  <span className="font-display rounded-2xl border-2 border-dashed border-[#6d59c9] bg-[#ebe6fc] px-4 py-2 text-2xl text-[#6d59c9]">
                    ؟
                  </span>
                  <span className="font-arabic-compact rounded-2xl border-2 border-[#d3cbf0] bg-white px-3.5 py-2 text-2xl text-ink shadow-[0_4px_0_#d3cbf0]">
                    بِرَبِّ
                  </span>
                </div>
                <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#dcd4f5] bg-white px-3.5 py-1 shadow-[0_3px_0_#dcd4f5]">
                  <Puzzle className="h-3.5 w-3.5 text-[#6d59c9]" />
                  <span className="font-display text-xs text-[#6d59c9]">Cari Kata Pas</span>
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs text-[#6d59c9]">Mode 4 · Seru &amp; Ringan</p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Lengkapi Kata Ayat
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Cari 1–2 kata yang bersembunyi di tengah ayat agar bacaannya kembali utuh!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#503ca8] bg-[#6d59c9] px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_#503ca8] transition-all group-hover:bg-[#5f4bbb]">
                {!isSubModeUnlocked('hilang', isPremium) && (
                  <Lock className="h-4 w-4 text-[#ffe8a6]" />
                )}
                Main Lengkapi Kata
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 5: Balik Kartu Ayat */}
          <button
            type="button"
            onClick={() =>
              isSubModeUnlocked('pasangan', isPremium)
                ? onStartSusun(lastSurah, 'pasangan', 2)
                : onRequestUnlock('Permainan Balik Kartu Ayat tersedia di Paket Lengkap.')
            }
            className="toy-card group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#bfe6df] bg-surface text-left hover:border-[#0f8f7f]"
          >
            {!isSubModeUnlocked('pasangan', isPremium) && (
              <span className="font-display absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-xl border-2 border-[#e6c25b] bg-brass-soft px-2.5 py-1 text-[11px] font-bold text-brass-deep shadow-[0_2px_0_#e6d08e]">
                <Lock className="h-3 w-3 text-brass" />
                Lengkap
              </span>
            )}
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#e6f8f5] via-[#f1fcfa] to-[#fff6df] p-6">
              <div className="animate-gentle-float grid grid-cols-2 gap-3">
                <div className="flex h-16 w-20 flex-col items-center justify-center rounded-2xl border-2 border-[#a7dfd6] bg-white shadow-[0_4px_0_#a7dfd6]">
                  <span className="font-arabic-compact text-lg text-[#0f8f7f]" dir="rtl">
                    أَحَدٌ
                  </span>
                </div>
                <div className="flex h-16 w-20 flex-col items-center justify-center rounded-2xl border-2 border-[#f2d78a] bg-brass-soft shadow-[0_4px_0_#e8c870]">
                  <span className="font-display text-xs text-brass-deep">Yang Esa</span>
                </div>
                <div className="flex h-14 w-20 items-center justify-center rounded-2xl border-2 border-[#b4d6ef] bg-sky-soft shadow-[0_3px_0_#b4d6ef]">
                  <Star className="h-5 w-5 fill-brass text-brass" />
                </div>
                <div className="flex h-14 w-20 items-center justify-center rounded-2xl border-2 border-[#b4d6ef] bg-sky-soft shadow-[0_3px_0_#b4d6ef]">
                  <LayoutGrid className="h-5 w-5 text-sky-brand" />
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs text-[#0f8f7f]">Mode 5 · Latih Ingatan</p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Balik Kartu Ayat
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Balik kartu mainan dan cocokkan ayat Arab dengan artinya sampai semua terbuka!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0b6e61] bg-[#0f8f7f] px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_#0b6e61] transition-all group-hover:bg-[#0d7d6f]">
                {!isSubModeUnlocked('pasangan', isPremium) && (
                  <Lock className="h-4 w-4 text-[#ffe8a6]" />
                )}
                Main Balik Kartu
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 6: Susun Urutan Ayat */}
          <button
            type="button"
            onClick={() =>
              isSubModeUnlocked('urutan', isPremium)
                ? onStartSusun(lastSurah, 'urutan', 2)
                : onRequestUnlock('Permainan Susun Urutan Ayat tersedia di Paket Lengkap.')
            }
            className="toy-card group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#bfe0f7] bg-surface text-left hover:border-sky-brand"
          >
            {!isSubModeUnlocked('urutan', isPremium) && (
              <span className="font-display absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-xl border-2 border-[#e6c25b] bg-brass-soft px-2.5 py-1 text-[11px] font-bold text-brass-deep shadow-[0_2px_0_#e6d08e]">
                <Lock className="h-3 w-3 text-brass" />
                Lengkap
              </span>
            )}
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-gradient-to-br from-[#eaf5fd] via-[#f2f9ff] to-[#e9f7f2] p-6">
              <div className="animate-gentle-float flex w-full max-w-[200px] flex-col gap-2">
                {[
                  { num: '١', label: 'Ayat 1', bg: 'border-[#9ad0f2] bg-white' },
                  { num: '٢', label: 'Ayat 2', bg: 'border-[#b8e2d1] bg-emerald-tint/60' },
                  { num: '٣', label: 'Ayat 3', bg: 'border-dashed border-sky-brand bg-sky-soft/70' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 shadow-[0_3px_0_#d1e5f4] ${row.bg}`}
                  >
                    <span className="font-display text-xs font-bold text-sky-brand">{row.label}</span>
                    <span className="font-arabic-compact text-lg text-ink" dir="rtl">
                      {row.num}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <p className="font-display text-xs font-semibold text-sky-brand">
                  Mode 6 · Susun Mushaf
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink">
                  Urutan Ayat
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                  Susun ayat-ayat yang teracak sesuai urutan yang benar di dalam mushaf!
                </p>
              </div>
              <span className="font-display mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-sky-deep bg-sky-brand px-4 py-2.5 text-[15px] font-semibold text-white shadow-[0_4px_0_var(--color-sky-deep)] transition-all group-hover:bg-[#2578b4]">
                {!isSubModeUnlocked('urutan', isPremium) && (
                  <Lock className="h-4 w-4 text-[#ffe8a6]" />
                )}
                <ListOrdered className="h-4 w-4" />
                Susun Urutan
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>

          {/* Mode 7: Tantangan Ayat Serupa (Full-width featured banner card) */}
          <button
            type="button"
            onClick={() =>
              isSubModeUnlocked('mutasyabihat', isPremium)
                ? onStartSusun(94, 'mutasyabihat', 2)
                : onRequestUnlock('Tantangan Ayat Serupa tersedia di Paket Lengkap.')
            }
            className="toy-card group relative flex cursor-pointer flex-col overflow-hidden rounded-3xl border-2 border-[#f2d78a] bg-gradient-to-br from-[#fff9e8] via-[#fffdf6] to-[#eef8f4] text-left hover:border-brass sm:col-span-2 sm:flex-row sm:items-center lg:col-span-3"
          >
            {!isSubModeUnlocked('mutasyabihat', isPremium) && (
              <span className="font-display absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-xl border-2 border-[#e6c25b] bg-brass-soft px-2.5 py-1 text-[11px] font-bold text-brass-deep shadow-[0_2px_0_#e6d08e]">
                <Lock className="h-3 w-3 text-brass" />
                Lengkap
              </span>
            )}
            <div className="flex shrink-0 items-center justify-center p-6 sm:w-64 lg:w-72">
              <div className="animate-gentle-float relative flex flex-col items-center gap-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-16 w-20 items-center justify-center rounded-2xl border-2 border-[#b4d6ef] bg-white shadow-[0_4px_0_#b4d6ef]">
                    <span className="font-arabic-compact text-2xl text-sky-brand" dir="rtl">
                      قُلْ
                    </span>
                  </div>
                  <div className="flex h-16 w-20 items-center justify-center rounded-2xl border-2 border-[#b8e2d1] bg-white shadow-[0_4px_0_#b8e2d1]">
                    <span className="font-arabic-compact text-2xl text-emerald-brand" dir="rtl">
                      إِنَّ
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl border-2 border-[#f2dca0] bg-brass-soft px-4 py-1 shadow-[0_3px_0_#ebd088]">
                  <Star className="h-4 w-4 fill-brass text-brass" />
                  <span className="font-display text-xs font-bold text-brass-deep">
                    Cari Posisi Surah
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <p className="font-display text-xs font-semibold text-brass-deep">
                  Tantangan · Anti-Tukar Ayat
                </p>
                <h3 className="font-display mt-1 text-xl font-bold text-ink sm:text-2xl">
                  Tantangan Ayat Serupa
                </h3>
                <p className="mt-1 max-w-[52ch] text-sm leading-relaxed text-ink-muted">
                  Latih ketelitian membedakan ayat-ayat yang mirip agar hafalan tidak tertukar saat mengaji atau shalat.
                </p>
              </div>
              <span className="font-display inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-brass-deep bg-brass px-6 py-3 text-[15px] font-semibold text-white shadow-[0_4px_0_var(--color-brass-deep)] transition-all group-hover:bg-[#d8890e]">
                {!isSubModeUnlocked('mutasyabihat', isPremium) && (
                  <Lock className="h-4 w-4 text-[#fff2c6]" />
                )}
                Coba Tantangan
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Surah Pilihan Cepat (Friendly Cards Grid) */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">
              Surah Pilihan Hari Ini
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Pilih surah favoritmu untuk mengumpulkan bintang!
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featuredSurahs.map((s) => {
            const prog = profile.surahProgress[s.number];
            const unlocked = isSurahUnlocked(s.number, isPremium);
            return (
              <div
                key={s.number}
                className={`flex flex-col justify-between rounded-2xl border-2 p-5 ${
                  unlocked
                    ? 'border-line bg-surface shadow-[0_4px_0_#e5ece6]'
                    : 'border-[#efe1b8] bg-canvas/85 shadow-[0_4px_0_#efe6cb]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold text-ink-subtle">
                        Surah {s.number} · {s.ayahCount} ayat
                      </p>
                      {!unlocked && (
                        <span className="font-display inline-flex items-center gap-1 rounded-md bg-brass-soft px-1.5 py-0.5 text-[10px] font-bold text-brass-deep">
                          <Lock className="h-2.5 w-2.5 text-brass" />
                          Lengkap
                        </span>
                      )}
                    </div>
                    <h3 className="font-display mt-0.5 text-lg font-bold text-ink">{s.name}</h3>
                    <p className="text-xs text-ink-muted">{s.translation}</p>
                  </div>
                  <span
                    dir="rtl"
                    className={`font-arabic-compact rounded-xl px-3 py-1 text-xl ${
                      unlocked
                        ? 'bg-emerald-tint text-emerald-brand'
                        : 'bg-surface-muted text-ink-subtle'
                    }`}
                  >
                    {s.arabicName}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-line pt-3.5">
                  <StarRow count={Math.max(prog?.susunStars || 0, prog?.artiStars || 0)} size="md" />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        unlocked
                          ? onStartSusun(s.number, 'kata', 2)
                          : onRequestUnlock(`QS. ${s.name} tersedia di Paket Lengkap.`)
                      }
                      className={`font-display inline-flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                        unlocked
                          ? 'toy-btn-primary bg-emerald-brand text-white hover:bg-emerald-brand-hover'
                          : 'border-2 border-[#e6c25b] bg-brass-soft text-brass-deep hover:bg-[#ffecb8]'
                      }`}
                    >
                      {!unlocked && <Lock className="h-3 w-3 text-brass" />}
                      <span>Susun</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        unlocked
                          ? onStartArti(s.number, 2)
                          : onRequestUnlock(`QS. ${s.name} tersedia di Paket Lengkap.`)
                      }
                      className="toy-btn-white font-display cursor-pointer rounded-xl border-2 border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                    >
                      Arti
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
