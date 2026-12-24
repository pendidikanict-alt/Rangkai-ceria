import { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
  AlertCircle,
  ExternalLink,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import type { PlayerProfile } from '../types';
import { normalizeActivationCode } from '../utils/access';
import {
  activateLicense,
  buildWhatsappUrl,
  safeExternalUrl,
  type LicenseStatus,
  type StoreSettings,
} from '../utils/api';
import { playMumtazFanfare, playWrongSound } from '../utils/sound';

interface PremiumLockModalProps {
  open: boolean;
  reason?: string;
  soundEnabled: boolean;
  storeSettings: StoreSettings;
  onClose: () => void;
  onActivated: (
    status: LicenseStatus,
    cloudBackup?: { activeProfileId?: string; profiles?: PlayerProfile[] } | null
  ) => void;
}

function generateMathChallenge() {
  const a = 3 + Math.floor(Math.random() * 6);
  const b = 2 + Math.floor(Math.random() * 6);
  return { a, b, answer: a + b };
}

export default function PremiumLockModal({
  open,
  reason,
  soundEnabled,
  storeSettings,
  onClose,
  onActivated,
}: PremiumLockModalProps) {
  const [step, setStep] = useState<'gate' | 'upgrade' | 'unlocked'>('gate');
  const [challenge, setChallenge] = useState(() => generateMathChallenge());
  const [mathInput, setMathInput] = useState('');
  const [mathError, setMathError] = useState<string | null>(null);

  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [activatedPlan, setActivatedPlan] = useState<'keluarga' | 'tpq'>('keluarga');
  const [activatedInstitution, setActivatedInstitution] = useState<string>('');
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('gate');
      setChallenge(generateMathChallenge());
      setMathInput('');
      setMathError(null);
      setCodeInput('');
      setCodeError(null);
      setActivating(false);
      setShake(false);
    }
  }, [open]);

  if (!open) return null;

  const checkoutHref = safeExternalUrl(storeSettings.checkoutUrl);
  const waHref = buildWhatsappUrl(
    storeSettings.whatsappNumber,
    'Assalamu’alaikum, saya ingin memesan kode lisensi Paket Lengkap Rangkai Ayat Ceria.'
  );

  function handleGateSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(mathInput.trim());
    if (!mathInput.trim() || Number.isNaN(parsed) || parsed !== challenge.answer) {
      playWrongSound(soundEnabled);
      setMathError('Jawaban belum tepat, coba hitung lagi bersama Ayah atau Bunda ya.');
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return;
    }
    setMathError(null);
    setStep('upgrade');
  }

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalizeActivationCode(codeInput);
    if (!normalized) {
      setCodeError('Masukkan kode lisensi terlebih dahulu.');
      return;
    }
    setActivating(true);
    setCodeError(null);
    try {
      const result = await activateLicense(normalized);
      setActivatedPlan(result.plan === 'tpq' ? 'tpq' : 'keluarga');
      setActivatedInstitution(result.institutionName || '');
      onActivated(result, result.cloudBackup);
      playMumtazFanfare(soundEnabled);
      setStep('unlocked');
    } catch (err) {
      playWrongSound(soundEnabled);
      setCodeError(
        err instanceof Error
          ? err.message
          : 'Kode lisensi tidak valid atau gagal terhubung ke server.'
      );
      setShake(true);
      setTimeout(() => setShake(false), 450);
    } finally {
      setActivating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className={`animate-card-pop relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border-2 border-[#ebd088] bg-surface shadow-[0_12px_0_rgba(31,51,44,0.14)] ${
          shake ? 'animate-shake' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-line bg-gradient-to-r from-[#fff8e1] to-[#ecf9f3] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#e6c25b] bg-brass text-white shadow-[0_3px_0_var(--color-brass-deep)]">
              {step === 'unlocked' ? (
                <Crown className="h-5 w-5" />
              ) : step === 'gate' ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 className="font-title text-2xl leading-tight text-ink">
                {step === 'unlocked'
                  ? 'Alhamdulillah! Terbuka'
                  : step === 'gate'
                  ? 'Area Orang Tua'
                  : 'Paket Lengkap'}
              </h2>
              <p className="text-xs font-medium text-ink-muted">
                {step === 'unlocked'
                  ? 'Semua surah & permainan kini siap dimainkan.'
                  : step === 'gate'
                  ? 'Khusus Ayah & Bunda sebelum membuka halaman pembelian'
                  : 'Sekali bayar, belajar tenang tanpa iklan bersama ananda'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="toy-btn-white flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-line-strong bg-surface text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {reason && step !== 'unlocked' && (
            <div className="mb-5 flex items-center gap-2.5 rounded-2xl border-2 border-[#f2d78a] bg-brass-soft/80 px-4 py-3 text-xs font-semibold text-brass-deep">
              <Lock className="h-4 w-4 shrink-0 text-brass" />
              <span>{reason}</span>
            </div>
          )}

          {step === 'gate' && (
            <form onSubmit={handleGateSubmit} className="space-y-5">
              <div className="rounded-2xl border-2 border-line bg-canvas p-5 text-center">
                <p className="font-display text-xs font-semibold text-ink-muted">
                  Bantu jawab soal singkat ini untuk masuk:
                </p>
                <p className="font-title tabular-nums mt-2 text-4xl text-emerald-brand">
                  {challenge.a} + {challenge.b} = ?
                </p>
                <input
                  type="number"
                  inputMode="numeric"
                  value={mathInput}
                  onChange={(e) => {
                    setMathInput(e.target.value);
                    if (mathError) setMathError(null);
                  }}
                  placeholder="Tulis angka jawaban..."
                  autoFocus
                  className="font-display mt-4 w-44 rounded-2xl border-2 border-line-strong bg-surface px-4 py-2.5 text-center text-lg font-bold text-ink placeholder:text-xs placeholder:font-normal placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
                />
                {mathError && (
                  <p className="font-display mt-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-err">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{mathError}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="toy-btn-white font-display flex-1 cursor-pointer rounded-2xl border-2 border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-ink-muted hover:text-ink"
                >
                  Kembali Main
                </button>
                <button
                  type="submit"
                  className="toy-btn-primary font-display flex-1 cursor-pointer rounded-2xl bg-emerald-brand px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
                >
                  Lanjutkan
                </button>
              </div>
            </form>
          )}

          {step === 'upgrade' && (
            <div className="space-y-5">
              {/* Comparison Table */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border-2 border-line bg-canvas p-4">
                  <p className="font-display text-xs font-bold text-ink-muted">Demo Gratis</p>
                  <p className="font-title mt-1 text-2xl text-ink">Rp0</p>
                  <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>6 surah pendek pilihan</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>Mode Susun Kata &amp; Rangkai Arti</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>Font Mushaf Madinah &amp; Amiri</span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl border-2 border-[#e6c25b] bg-gradient-to-br from-[#fff8e1] to-[#edf9f4] p-4 shadow-[0_4px_0_#eddba0]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Crown className="h-4 w-4 text-brass" />
                      <p className="font-display text-xs font-bold text-brass-deep">
                        Paket Keluarga
                      </p>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <span className="font-title text-2xl text-emerald-brand">
                      {storeSettings.promoPrice}
                    </span>
                    {storeSettings.normalPrice && (
                      <span className="text-xs font-semibold text-ink-subtle line-through">
                        {storeSettings.normalPrice}
                      </span>
                    )}
                  </div>
                  <ul className="mt-3 space-y-2 text-xs font-medium text-ink">
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>Seluruh 114 surah (30 Juz)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>Semua 7 mode permainan seru</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>4 pilihan font Arab ramah anak</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>
                        Audio ulang, rekam suara lokal, multi profil, cloud backup &amp; unduh
                        sertifikat PNG
                      </span>
                    </li>
                  </ul>
                  <p className="mt-3 border-t border-[#e9d79e] pt-2 text-[11px] font-semibold text-brass-deep">
                    Tersedia Paket TPQ / Sekolah: {storeSettings.tpqPrice}
                  </p>
                </div>
              </div>

              {/* Purchase CTA buttons (configured from Admin Panel) */}
              {(checkoutHref || waHref) && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  {checkoutHref && (
                    <a
                      href={checkoutHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="toy-btn-primary font-display inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-brand px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
                    >
                      <Crown className="h-4 w-4" />
                      <span>Beli Kode Lisensi</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-85" />
                    </a>
                  )}
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="toy-btn-white font-display inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#b4e2cf] bg-emerald-tint px-4 py-3 text-sm font-semibold text-emerald-brand hover:bg-[#d8f3e8]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Pesan / Tanya via WA</span>
                    </a>
                  )}
                </div>
              )}

              {/* Server-Verified Activation Code Form */}
              <form
                onSubmit={handleCodeSubmit}
                className="space-y-3 rounded-2xl border-2 border-[#cbe5da] bg-emerald-tint/45 p-4"
              >
                <label className="font-display flex items-center gap-1.5 text-xs font-bold text-emerald-brand-deep">
                  <KeyRound className="h-4 w-4 text-emerald-brand" />
                  <span>Sudah Punya Kode Lisensi?</span>
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={codeInput}
                    disabled={activating}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (codeError) setCodeError(null);
                    }}
                    placeholder="Contoh: RAC-XXXX-XXXX-XXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="font-display flex-1 rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm font-semibold uppercase tracking-wide text-ink placeholder:normal-case placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={activating}
                    className="toy-btn-primary font-display inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {activating && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{activating ? 'Memeriksa...' : 'Aktifkan'}</span>
                  </button>
                </div>

                {codeError && (
                  <p className="font-display flex items-center gap-1.5 text-xs font-semibold text-rose-err">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{codeError}</span>
                  </p>
                )}

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  Kode diverifikasi aman ke server dan otomatis menyimpan backup progres anak di
                  cloud agar tidak hilang saat ganti perangkat.
                </p>
              </form>
            </div>
          )}

          {step === 'unlocked' && (
            <div className="space-y-5 py-2 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl border-2 border-[#e6c25b] bg-brass-soft text-brass-deep shadow-[0_5px_0_#eddba0]">
                <Crown className="h-8 w-8 text-brass" />
              </div>
              <div>
                <h3 className="font-title text-2xl text-emerald-brand">
                  {activatedPlan === 'tpq' ? 'Lisensi TPQ / Sekolah Aktif!' : 'Semua Gembok Terbuka!'}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  {activatedInstitution ? (
                    <>
                      Terima kasih, <strong className="text-ink">{activatedInstitution}</strong>.{' '}
                    </>
                  ) : null}
                  Seluruh 114 surah, semua mode permainan, pilihan font Arab, audio berulang, rekam
                  suara lokal, sinkronisasi cloud, dan unduh sertifikat PNG siap dipakai.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="toy-btn-primary font-display inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-brand px-8 py-3 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
              >
                <span>Ayo Mulai Bermain!</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
