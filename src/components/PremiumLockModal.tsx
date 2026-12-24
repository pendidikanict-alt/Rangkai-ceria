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
} from 'lucide-react';
import { normalizeActivationCode, validateActivationCode } from '../utils/access';
import { playMumtazFanfare, playWrongSound } from '../utils/sound';

interface PremiumLockModalProps {
  open: boolean;
  reason?: string;
  soundEnabled: boolean;
  onClose: () => void;
  onUnlock: (normalizedCode: string) => void;
}

function generateMathChallenge() {
  const a = 3 + Math.floor(Math.random() * 6); // 3..8
  const b = 2 + Math.floor(Math.random() * 6); // 2..7
  return { a, b, answer: a + b };
}

export default function PremiumLockModal({
  open,
  reason,
  soundEnabled,
  onClose,
  onUnlock,
}: PremiumLockModalProps) {
  const [step, setStep] = useState<'gate' | 'upgrade' | 'unlocked'>('gate');
  const [challenge, setChallenge] = useState(() => generateMathChallenge());
  const [mathInput, setMathInput] = useState('');
  const [mathError, setMathError] = useState<string | null>(null);

  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('gate');
      setChallenge(generateMathChallenge());
      setMathInput('');
      setMathError(null);
      setCodeInput('');
      setCodeError(null);
      setShake(false);
    }
  }, [open]);

  if (!open) return null;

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

  function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    const normalized = normalizeActivationCode(codeInput);
    if (!normalized) {
      setCodeError('Masukkan kode aktivasi terlebih dahulu.');
      return;
    }
    if (!validateActivationCode(normalized)) {
      playWrongSound(soundEnabled);
      setCodeError('Kode aktivasi tidak dikenali. Periksa kembali huruf dan tanda hubungnya.');
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return;
    }

    setCodeError(null);
    onUnlock(normalized);
    playMumtazFanfare(soundEnabled);
    setStep('unlocked');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className={`animate-card-pop relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-[#ebd088] bg-surface shadow-[0_12px_0_rgba(31,51,44,0.14)] ${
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
                  ? 'Khusus Ayah & Bunda sebelum membuka fitur berbayar'
                  : 'Buka seluruh fitur belajar Al-Qur’an untuk ananda'}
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
                      <span>Font Arab Amiri</span>
                    </li>
                  </ul>
                </div>

                <div className="rounded-2xl border-2 border-[#e6c25b] bg-gradient-to-br from-[#fff8e1] to-[#edf9f4] p-4 shadow-[0_4px_0_#eddba0]">
                  <div className="flex items-center gap-1.5">
                    <Crown className="h-4 w-4 text-brass" />
                    <p className="font-display text-xs font-bold text-brass-deep">Paket Lengkap</p>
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
                      <span>3 pilihan font Arab ramah anak</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand" />
                      <span>Audio ulang, rekam suara, multi profil &amp; cetak sertifikat</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Activation Code Form */}
              <form
                onSubmit={handleCodeSubmit}
                className="rounded-2xl border-2 border-[#cbe5da] bg-emerald-tint/45 p-4 space-y-3"
              >
                <label className="font-display flex items-center gap-1.5 text-xs font-bold text-emerald-brand-deep">
                  <KeyRound className="h-4 w-4 text-emerald-brand" />
                  <span>Punya Kode Aktivasi?</span>
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => {
                      setCodeInput(e.target.value);
                      if (codeError) setCodeError(null);
                    }}
                    placeholder="Contoh: CERIA-DEMO-2026"
                    className="font-display flex-1 rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm font-semibold uppercase tracking-wide text-ink placeholder:normal-case placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="toy-btn-primary font-display cursor-pointer whitespace-nowrap rounded-xl bg-emerald-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-brand-hover"
                  >
                    Aktifkan
                  </button>
                </div>

                {codeError && (
                  <p className="font-display flex items-center gap-1.5 text-xs font-semibold text-rose-err">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{codeError}</span>
                  </p>
                )}

                <p className="text-[11px] leading-relaxed text-ink-muted">
                  Tahap uji coba demo: masukkan kode{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setCodeInput('CERIA-DEMO-2026');
                      setCodeError(null);
                    }}
                    className="font-display cursor-pointer font-bold text-emerald-brand underline decoration-dashed underline-offset-2"
                  >
                    CERIA-DEMO-2026
                  </button>{' '}
                  untuk langsung mencoba seluruh fitur Paket Lengkap.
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
                  Semua Gembok Sudah Terbuka!
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Sekarang seluruh 114 surah, semua mode permainan, pilihan font Arab, audio
                  berulang, rekam suara, dan sertifikat siap dipakai sepuasnya.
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
