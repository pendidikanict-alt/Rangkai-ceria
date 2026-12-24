import { useState } from 'react';
import {
  Award,
  Crown,
  Printer,
  Trash2,
  Plus,
  Check,
  ArrowRight,
  Lock,
  Download,
  Flame,
  Pencil,
  ImageDown,
  Cloud,
  CloudDownload,
  Loader2,
  LogOut,
} from 'lucide-react';
import { getSurahMeta } from '../data/surahs';
import type { ArabicFontId, GameLevel, PlayerProfile, SusunSubMode } from '../types';
import { ARABIC_FONT_OPTIONS, computeAwards, computeProfileStats } from '../utils/storage';
import { isArabicFontUnlocked } from '../utils/access';
import type { LicenseStatus } from '../utils/api';
import { downloadCertificatePng } from '../utils/certificateCanvas';
import StarRow from '../components/StarRow';
import PWAInstallButton from '../components/PWAInstallButton';

interface ProgressViewProps {
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile;
  isPremium: boolean;
  licenseStatus: LicenseStatus;
  syncState: 'idle' | 'saving' | 'saved' | 'error';
  lastSyncAt?: string | null;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string) => void;
  onRenameProfile: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  onPlaySurah: (surahNumber: number, mode: 'susun' | 'arti', subMode?: SusunSubMode, level?: GameLevel) => void;
  onSelectArabicFont: (fontId: ArabicFontId) => void;
  onRequestUnlock: (reason?: string) => void;
  onManualSyncSave: () => Promise<void>;
  onManualSyncLoad: () => Promise<void>;
  onDeactivateDevice: () => Promise<void>;
}

const CERT_BG = '/src/assets/images/reward_certificate_bg_1798084513557.jpg';

const AD_BACKGROUNDS = [
  {
    id: 'square',
    title: 'Feed IG / WA / FB',
    ratio: '1 : 1',
    desc: 'Cocok untuk poster feed, katalog WA, atau iklan kotak.',
    fileName: 'rangkai-ayat-ceria-iklan-1x1.jpg',
    src: '/src/assets/images/ad_bg_square_1798098246537.jpg',
    aspectClass: 'aspect-square h-56 w-auto mx-auto',
  },
  {
    id: 'story',
    title: 'Story / Reels / TikTok',
    ratio: '9 : 16',
    desc: 'Cocok untuk video vertikal, status WA, dan cover Reels.',
    fileName: 'rangkai-ayat-ceria-iklan-9x16.jpg',
    src: '/src/assets/images/ad_bg_story_1798098245555.jpg',
    aspectClass: 'aspect-[9/16] h-56 w-auto mx-auto',
  },
  {
    id: 'banner',
    title: 'Banner / YouTube / Slide',
    ratio: '16 : 9',
    desc: 'Cocok untuk thumbnail YouTube, header web, & presentasi TPA.',
    fileName: 'rangkai-ayat-ceria-iklan-16x9.jpg',
    src: '/src/assets/images/ad_bg_banner_1798098245698.jpg',
    aspectClass: 'aspect-video w-full',
  },
];

export default function ProgressView({
  profiles,
  activeProfile,
  isPremium,
  licenseStatus,
  syncState,
  lastSyncAt,
  onSelectProfile,
  onAddProfile,
  onRenameProfile,
  onDeleteProfile,
  onPlaySurah,
  onSelectArabicFont,
  onRequestUnlock,
  onManualSyncSave,
  onManualSyncLoad,
  onDeactivateDevice,
}: ProgressViewProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [licenseFeedback, setLicenseFeedback] = useState<string | null>(null);
  const stats = computeProfileStats(activeProfile);
  const awards = computeAwards(activeProfile);
  const historyRows = Object.values(activeProfile.surahProgress).sort(
    (a, b) => new Date(b.lastPlayed).getTime() - new Date(a.lastPlayed).getTime()
  );

  const formattedDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  async function handleDownloadCertPng() {
    if (!isPremium) {
      onRequestUnlock('Fitur unduh sertifikat PNG tersedia di Paket Lengkap.');
      return;
    }
    setExportingPng(true);
    try {
      await downloadCertificatePng({
        profileName: activeProfile.name,
        institutionName: licenseStatus.institutionName,
        totalStars: stats.totalStars,
        surahsCompleted: stats.surahsCompleted,
        avgAccuracy: stats.avgAccuracy,
        perfectSurahs: stats.perfectSurahs,
        streakDays: activeProfile.streakDays,
        dateText: formattedDate,
      });
    } catch {
      setLicenseFeedback('Gagal mengunduh sertifikat PNG. Gunakan tombol Cetak Sertifikat.');
    } finally {
      setExportingPng(false);
    }
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!isPremium) {
      onRequestUnlock('Menambah profil anak baru tersedia di Paket Lengkap.');
      return;
    }
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddProfile(trimmed);
    setNewName('');
  }

  return (
    <div className="animate-page-enter space-y-12 pb-16 pt-8">
      <div className="no-print flex flex-col gap-3 border-b-2 border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-xs font-semibold text-emerald-brand">
            Rapor Hafalan &amp; Apresiasi
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-ink">
            Progres · {activeProfile.name}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Semua bintang dan sertifikat disimpan khusus untuk profilmu!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <PWAInstallButton />
          <button
            type="button"
            disabled={exportingPng}
            onClick={handleDownloadCertPng}
            className={`font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-semibold ${
              isPremium
                ? 'toy-btn-primary border-emerald-brand-deep bg-emerald-brand text-white hover:bg-emerald-brand-hover'
                : 'border-[#e6c25b] bg-brass-soft text-brass-deep shadow-[0_3px_0_#e6d08e] hover:bg-[#ffecb8]'
            } disabled:opacity-60`}
          >
            {exportingPng ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isPremium ? (
              <ImageDown className="h-4 w-4" />
            ) : (
              <Lock className="h-4 w-4 text-brass" />
            )}
            <span>{exportingPng ? 'Menyiapkan...' : 'Unduh PNG'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isPremium) {
                onRequestUnlock('Fitur cetak sertifikat apresiasi tersedia di Paket Lengkap.');
                return;
              }
              window.print();
            }}
            className={`font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-xs font-semibold ${
              isPremium
                ? 'toy-btn-white border-line-strong bg-surface text-ink'
                : 'border-[#e6c25b] bg-brass-soft text-brass-deep shadow-[0_3px_0_#e6d08e] hover:bg-[#ffecb8]'
            }`}
          >
            {isPremium ? (
              <Printer className="h-4 w-4 text-emerald-brand" />
            ) : (
              <Lock className="h-4 w-4 text-brass" />
            )}
            <span>Cetak</span>
          </button>
        </div>
      </div>

      {/* Status Lisensi & Sinkronisasi Cloud */}
      <section className="no-print space-y-3 rounded-3xl border-2 border-[#ebd088] bg-gradient-to-r from-[#fff8e1] to-[#edf9f4] p-5 shadow-[0_5px_0_#e7ddb8]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 text-white ${
                isPremium
                  ? 'border-emerald-brand-deep bg-emerald-brand shadow-[0_3px_0_var(--color-emerald-brand-deep)]'
                  : 'border-[#e6c25b] bg-brass shadow-[0_3px_0_var(--color-brass-deep)]'
              }`}
            >
              {isPremium ? <Crown className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </span>
            <div>
              <p className="font-display text-sm font-bold text-ink">
                {isPremium
                  ? licenseStatus.plan === 'tpq'
                    ? 'Status: Paket TPQ / Sekolah Aktif'
                    : 'Status: Paket Keluarga Aktif'
                  : 'Status: Mode Demo Gratis'}
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isPremium
                  ? `Seluruh 114 surah, 7 mode permainan & alat belajar terbuka${
                      licenseStatus.codeMasked ? ` (${licenseStatus.codeMasked})` : ''
                    }${licenseStatus.institutionName ? ` · ${licenseStatus.institutionName}` : ''}.`
                  : '6 surah pendek, Susun Kata, Rangkai Arti & Font Mushaf Madinah/Amiri gratis. Buka semua fitur dengan kode lisensi.'}
              </p>
              {isPremium && (
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-emerald-brand-deep">
                  <Cloud className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {syncState === 'saving'
                      ? 'Menyimpan backup ke cloud...'
                      : syncState === 'error'
                      ? 'Backup cloud tertunda (akan dicoba ulang saat online).'
                      : lastSyncAt
                      ? `Tersinkron ke cloud: ${new Date(lastSyncAt).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Backup cloud aktif untuk perangkat ini.'}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isPremium ? (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    setLicenseFeedback(null);
                    try {
                      await onManualSyncSave();
                      setLicenseFeedback('Progres berhasil disimpan ke cloud.');
                    } catch (e) {
                      setLicenseFeedback(e instanceof Error ? e.message : 'Gagal menyimpan ke cloud.');
                    }
                  }}
                  className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-[#b4e2cf] bg-surface px-3.5 py-2 text-xs font-semibold text-emerald-brand hover:bg-emerald-tint"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>Simpan Cloud</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setLicenseFeedback(null);
                    try {
                      await onManualSyncLoad();
                      setLicenseFeedback('Progres terbaru dipulihkan dari cloud.');
                    } catch (e) {
                      setLicenseFeedback(e instanceof Error ? e.message : 'Belum ada backup di cloud.');
                    }
                  }}
                  className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-line-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-ink"
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  <span>Pulihkan</span>
                </button>
                {confirmDeactivate ? (
                  <div className="flex items-center gap-1.5 rounded-2xl border-2 border-rose-err/50 bg-rose-soft px-2.5 py-1.5">
                    <span className="text-[11px] font-bold text-rose-err">Lepas?</span>
                    <button
                      type="button"
                      onClick={async () => {
                        setConfirmDeactivate(false);
                        await onDeactivateDevice();
                      }}
                      className="cursor-pointer rounded-lg bg-rose-err px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeactivate(false)}
                      className="cursor-pointer rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-ink-muted"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeactivate(true)}
                    title="Lepas ikatan perangkat ini agar kode bisa dipindahkan ke HP/tablet baru"
                    className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-line-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink-muted hover:text-rose-err"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Lepas Perangkat</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onRequestUnlock('Masukkan kode lisensi untuk membuka Paket Lengkap.')
                }
                className="toy-btn-primary font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl bg-emerald-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Buka Paket Lengkap</span>
              </button>
            )}
          </div>
        </div>
        {licenseFeedback && (
          <p className="font-display border-t border-[#e9d79e] pt-2 text-xs font-semibold text-emerald-brand-deep">
            {licenseFeedback}
          </p>
        )}
      </section>

      {/* Metrics Row */}
      <section className="no-print grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border-2 border-[#f2e2b6] bg-brass-soft/80 p-5">
          <p className="font-display text-xs font-semibold text-brass-deep">Total Bintang</p>
          <p className="font-display tabular-nums mt-1.5 text-3xl font-bold text-ink">
            {stats.totalStars}
          </p>
          {stats.bonusStars > 0 && (
            <p className="font-display mt-0.5 text-[11px] font-bold text-brass-deep">
              Termasuk +{stats.bonusStars} bonus absen
            </p>
          )}
        </div>
        <div className="rounded-2xl border-2 border-[#cbe8dc] bg-emerald-tint p-5">
          <p className="font-display text-xs font-semibold text-emerald-brand">Surah Selesai</p>
          <p className="font-display tabular-nums mt-1.5 text-3xl font-bold text-ink">
            {stats.surahsCompleted}
          </p>
        </div>
        <div className="rounded-2xl border-2 border-[#cce3f5] bg-sky-soft p-5">
          <p className="font-display text-xs font-semibold text-sky-brand">Ayat Tersusun</p>
          <p className="font-display tabular-nums mt-1.5 text-3xl font-bold text-ink">
            {activeProfile.totalAyahSolved}
          </p>
        </div>
        <div className="rounded-2xl border-2 border-[#f3d1cd] bg-rose-soft p-5">
          <p className="font-display text-xs font-semibold text-coral">Ayat Serupa Benar</p>
          <p className="font-display tabular-nums mt-1.5 text-3xl font-bold text-ink">
            {activeProfile.mutasyabihatCorrect}
            <span className="ml-1 text-base font-medium text-ink-subtle">
              / {activeProfile.totalMutasyabihatSolved}
            </span>
          </p>
        </div>
      </section>

      {/* Printable Certificate Preview */}
      <section className="space-y-4">
        <div className="no-print">
          <h2 className="font-display text-xl font-bold text-ink">
            Sertifikat Apresiasi Murojaah
          </h2>
          <p className="text-sm text-ink-muted">
            Pratinjau kartu penghargaan siap cetak untuk memotivasi latihan rutin.
          </p>
        </div>

        <div className="print-only-area relative mx-auto max-w-3xl overflow-hidden rounded-3xl border-2 border-[#e5d9bc] bg-[#fafaf7] shadow-[0_8px_0_#e5decb]">
          <div className="relative aspect-[16/10] w-full overflow-hidden">
            <img
              src={CERT_BG}
              alt="Bingkai sertifikat geometris islami"
              referrerPolicy="no-referrer"
              className="h-full w-full scale-[1.46] object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center px-10 py-8 text-center sm:px-20">
              <p className="font-display text-xs font-bold tracking-wider text-emerald-brand">
                Sertifikat Murojaah Al-Qur&apos;an
              </p>
              {licenseStatus.institutionName && (
                <p className="font-display mt-1 text-xs font-bold text-brass-deep">
                  {licenseStatus.institutionName}
                </p>
              )}
              <p className="mt-3 text-xs text-ink-muted">Diberikan dengan penuh syukur kepada</p>
              <h3 className="font-display mt-2 text-3xl font-bold text-ink sm:text-4xl">
                {activeProfile.name}
              </h3>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-ink-muted sm:text-sm">
                Atas ketekunan berlatih menyusun letak ayat dan memahami maknanya di Rangkai Ayat Ceria
                dengan capaian{' '}
                <strong className="font-display tabular-nums font-bold text-ink">
                  {stats.totalStars} bintang
                </strong>{' '}
                dari{' '}
                <strong className="font-display tabular-nums font-bold text-ink">
                  {stats.surahsCompleted} surah
                </strong>
                .
              </p>
              <div className="font-display mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t-2 border-line/90 pt-4 text-xs font-semibold text-ink-subtle">
                <span className="tabular-nums">Akurasi {stats.avgAccuracy}%</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-brass-deep">
                  Mumtaz {stats.perfectSurahs} surah
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Streak {activeProfile.streakDays} hari</span>
                <span aria-hidden="true">·</span>
                <span>
                  {new Date().toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lencana Bintang / Pencapaian */}
      <section className="no-print space-y-5">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Lencana Bintang &amp; Pencapaian
          </h2>
          <p className="text-sm text-ink-muted">
            Kumpulkan setiap lencana dengan menjaga rutinitas murojaah dan mencoba Mode Mandiri.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {awards.map((award) => (
            <div
              key={award.id}
              className={`rounded-2xl border-2 p-5 transition-colors ${
                award.unlocked
                  ? 'border-[#f0d17f] bg-brass-soft/65 shadow-[0_4px_0_#ead79d]'
                  : 'border-line bg-surface shadow-[0_4px_0_#e7ede8]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    award.unlocked
                      ? 'bg-brass text-white shadow-[0_3px_0_var(--color-brass-deep)]'
                      : 'bg-surface-muted text-ink-subtle'
                  }`}
                >
                  {award.id === 'mumtaz-perfect' ? (
                    <Crown className="h-5 w-5" />
                  ) : award.id === 'streak-7' ? (
                    <Flame className="h-5 w-5" />
                  ) : (
                    <Award className="h-5 w-5" />
                  )}
                </div>
                <span className="font-display tabular-nums text-xs font-semibold text-ink-subtle">
                  {award.unlocked ? 'Sudah Didapat!' : award.progressText}
                </span>
              </div>
              <h3 className="font-display mt-4 text-lg font-bold text-ink">{award.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{award.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Riwayat Surah Table */}
      <section className="no-print space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Rapor Hafalan Surah</h2>
          <p className="text-sm text-ink-muted">
            Catatan bintang terbaik dan akurasi dari surah yang sudah dimainkan.
          </p>
        </div>

        {historyRows.length === 0 ? (
          <div className="rounded-3xl border-2 border-line bg-surface p-10 text-center shadow-[0_6px_0_#e4ebe5]">
            <p className="font-display text-sm font-semibold text-ink-muted">
              Belum ada surah yang selesai untuk profil {activeProfile.name}.
            </p>
            <button
              type="button"
              onClick={() => onPlaySurah(113, 'susun', 'kata', 2)}
              className="toy-btn-primary font-display mt-4 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-brand px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
            >
              <span>Mulai Surah Pertama</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-3xl border-2 border-line bg-surface shadow-[0_6px_0_#e4ebe5]">
            <table className="w-full text-left text-sm">
              <thead className="font-display border-b-2 border-line bg-emerald-tint/60 text-xs font-bold text-ink-muted">
                <tr>
                  <th className="px-5 py-4">Surah</th>
                  <th className="px-5 py-4">Susun Ayat</th>
                  <th className="px-5 py-4">Rangkai Arti</th>
                  <th className="px-5 py-4">Level</th>
                  <th className="px-5 py-4">Akurasi</th>
                  <th className="px-5 py-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {historyRows.map((row) => {
                  const meta = getSurahMeta(row.surahNumber);
                  return (
                    <tr key={row.surahNumber} className="hover:bg-canvas/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="font-display font-bold text-ink">{meta.name}</p>
                          {(row.perfectCount ?? 0) > 0 && (
                            <span
                              title="Surah Mumtaz · 0 keliru & 0 bantuan"
                              className="font-display inline-flex items-center gap-1 rounded-lg border border-[#f0d17f] bg-brass-soft px-2 py-0.5 text-[10px] font-bold text-brass-deep"
                            >
                              <Crown className="h-3 w-3 text-brass" />
                              Mumtaz
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-subtle">
                          Juz {meta.juz} · {meta.ayahCount} ayat
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StarRow count={row.susunStars} size="md" />
                      </td>
                      <td className="px-5 py-3.5">
                        <StarRow count={row.artiStars} size="md" />
                      </td>
                      <td className="font-display px-5 py-3.5 text-xs font-semibold text-sky-brand">
                        {row.bestLevel === 2 ? 'Mandiri' : 'Petunjuk'}
                      </td>
                      <td className="font-display tabular-nums px-5 py-3.5 font-bold text-ink">
                        {row.bestAccuracy}%
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onPlaySurah(row.surahNumber, 'susun', 'kata', row.bestLevel)
                          }
                          className="toy-btn-white font-display cursor-pointer whitespace-nowrap rounded-xl border-2 border-[#c9e5d9] bg-emerald-tint px-3.5 py-1.5 text-xs font-semibold text-emerald-brand hover:bg-emerald-brand hover:text-white"
                        >
                          Main Lagi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Multi-Profile Manager */}
      <section className="no-print space-y-5 border-t-2 border-line pt-10">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Kelola Profil Pemain</h2>
          <p className="text-sm text-ink-muted">
            Cocok untuk kakak, adik, atau orang tua yang ingin menyimpan bintang masing-masing.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.map((p, idx) => {
            const pStats = computeProfileStats(p);
            const active = p.id === activeProfile.id;
            const avatarPalette = [
              'bg-emerald-brand text-white',
              'bg-sky-brand text-white',
              'bg-brass text-white',
              'bg-coral text-white',
            ][idx % 4];
            const isEditing = editingId === p.id;
            const isConfirmingDelete = confirmDeleteId === p.id;

            if (isEditing) {
              return (
                <form
                  key={p.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = editingName.trim();
                    if (!trimmed) return;
                    onRenameProfile(p.id, trimmed);
                    setEditingId(null);
                    setEditingName('');
                  }}
                  className="space-y-2.5 rounded-2xl border-2 border-emerald-brand bg-emerald-tint/50 p-4 shadow-[0_4px_0_#b2e0cd]"
                >
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    placeholder="Nama profil baru..."
                    maxLength={24}
                    autoFocus
                    className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-sm font-medium text-ink placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="toy-btn-primary font-display flex-1 cursor-pointer rounded-xl bg-emerald-brand px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-brand-hover"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingName('');
                      }}
                      className="font-display cursor-pointer rounded-xl border-2 border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              );
            }

            if (isConfirmingDelete) {
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-rose-err/55 bg-rose-soft/75 p-4"
                >
                  <p className="font-display text-sm font-bold text-rose-err">
                    Hapus profil {p.name}?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProfile(p.id);
                        setConfirmDeleteId(null);
                      }}
                      className="font-display flex-1 cursor-pointer rounded-xl bg-rose-err px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
                    >
                      Ya, Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="font-display cursor-pointer rounded-xl border-2 border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 transition-all ${
                  active
                    ? 'border-emerald-brand bg-emerald-tint/65 shadow-[0_4px_0_#b2e0cd]'
                    : 'border-line bg-surface shadow-[0_4px_0_#e5ece6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectProfile(p.id)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={`font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${avatarPalette}`}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display truncate text-base font-bold text-ink">
                        {p.name}
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0 text-emerald-brand" />}
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs text-ink-muted">
                      {pStats.totalStars} bintang · {pStats.surahsCompleted} surah
                    </p>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteId(null);
                      setEditingId(p.id);
                      setEditingName(p.name);
                    }}
                    aria-label={`Ubah nama ${p.name}`}
                    title="Ubah nama"
                    className="cursor-pointer rounded-xl p-2 text-ink-subtle transition-colors hover:bg-emerald-tint hover:text-emerald-brand"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setConfirmDeleteId(p.id);
                      }}
                      aria-label={`Hapus profil ${p.name}`}
                      title="Hapus profil"
                      className="cursor-pointer rounded-xl p-2 text-ink-subtle transition-colors hover:bg-rose-soft hover:text-rose-err"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAdd} className="flex max-w-md items-center gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={
              isPremium ? 'Tambah nama pemain baru...' : 'Tambah profil baru (Paket Lengkap)'
            }
            maxLength={24}
            className="flex-1 rounded-2xl border-2 border-line-strong bg-surface px-4 py-2.5 text-sm font-medium text-ink placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
          />
          <button
            type="submit"
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-2xl px-5 py-2.5 text-sm font-semibold ${
              isPremium
                ? 'toy-btn-primary bg-emerald-brand text-white hover:bg-emerald-brand-hover'
                : 'border-2 border-[#e6c25b] bg-brass-soft text-brass-deep shadow-[0_3px_0_#e6d08e] hover:bg-[#ffecb8]'
            }`}
          >
            {isPremium ? <Plus className="h-4 w-4" /> : <Lock className="h-4 w-4 text-brass" />}
            <span>Tambah</span>
          </button>
        </form>
      </section>

      {/* Pilihan Font Arab Al-Qur'an */}
      <section className="no-print space-y-5 border-t-2 border-line pt-10">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Pilihan Font Arab Al-Qur&apos;an
          </h2>
          <p className="text-sm text-ink-muted">
            Pilih bentuk tulisan Arab yang paling nyaman dan jelas untuk mata{' '}
            <strong>{activeProfile.name}</strong>. Perubahan langsung berlaku di semua permainan!
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ARABIC_FONT_OPTIONS.map((opt) => {
            const selected = (activeProfile.arabicFont || 'madinah') === opt.id;
            const unlocked = isArabicFontUnlocked(opt.id, isPremium);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (!unlocked) {
                    onRequestUnlock(`Pilihan font ${opt.label} tersedia di Paket Lengkap.`);
                    return;
                  }
                  onSelectArabicFont(opt.id);
                }}
                className={`flex cursor-pointer flex-col justify-between rounded-3xl border-2 p-5 text-left transition-all ${
                  selected
                    ? 'border-emerald-brand bg-emerald-tint/70 shadow-[0_5px_0_#b2e0cd]'
                    : unlocked
                    ? 'toy-card border-line bg-surface hover:border-emerald-brand/50'
                    : 'border-[#ebd088] bg-canvas/85 shadow-[0_4px_0_#efe6cb] hover:border-brass'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-display rounded-xl px-2.5 py-1 text-xs font-semibold ${
                        selected
                          ? 'bg-emerald-brand text-white'
                          : unlocked
                          ? 'bg-surface-muted text-ink-muted'
                          : 'bg-brass-soft text-brass-deep'
                      }`}
                    >
                      {opt.tag}
                    </span>
                    {selected ? (
                      <span className="font-display inline-flex items-center gap-1 text-xs font-semibold text-emerald-brand">
                        <Check className="h-4 w-4" />
                        Aktif
                      </span>
                    ) : !unlocked ? (
                      <span className="font-display inline-flex items-center gap-1 text-xs font-bold text-brass-deep">
                        <Lock className="h-3.5 w-3.5 text-brass" />
                        Lengkap
                      </span>
                    ) : null}
                  </div>

                  <p
                    dir="rtl"
                    className="mt-5 rounded-2xl border-2 border-line/70 bg-canvas px-3 py-4 text-center text-2xl leading-[2] text-ink"
                    style={{ fontFamily: opt.cssFamily }}
                  >
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </p>
                </div>

                <div className="mt-4">
                  <p className="font-display text-base font-bold text-ink">{opt.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{opt.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Latar Belakang Iklan & Promosi */}
      <section className="no-print space-y-5 border-t-2 border-line pt-10">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Latar Belakang Iklan Siap Pakai
          </h2>
          <p className="text-sm text-ink-muted">
            Ilustrasi polos bernuansa Islami ramah anak (tanpa gambar makhluk hidup) dengan area
            tengah luas untuk Anda tambahkan teks promo, harga, atau tangkapan layar aplikasi di
            Canva / CapCut.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {AD_BACKGROUNDS.map((bg) => (
            <div
              key={bg.id}
              className="flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-line bg-surface p-4 shadow-[0_5px_0_#e5ece6]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3">
                  <p className="font-display text-sm font-bold text-ink">{bg.title}</p>
                  <span className="font-display rounded-lg bg-emerald-tint px-2 py-0.5 text-[11px] font-bold text-emerald-brand">
                    {bg.ratio}
                  </span>
                </div>

                <div className="flex min-h-[210px] items-center justify-center overflow-hidden rounded-2xl border-2 border-line/80 bg-canvas p-2">
                  <img
                    src={bg.src}
                    alt={`Latar belakang iklan ${bg.title}`}
                    referrerPolicy="no-referrer"
                    className={`${bg.aspectClass} rounded-xl object-cover`}
                  />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-ink-muted">{bg.desc}</p>
              </div>

              <a
                href={bg.src}
                download={bg.fileName}
                className="toy-btn-primary font-display mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-brand-hover"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Gambar</span>
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
