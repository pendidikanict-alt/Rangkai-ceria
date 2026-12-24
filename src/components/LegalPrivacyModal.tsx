import { ShieldCheck, X, Mic, Database, MessageCircle, Mail } from 'lucide-react';
import { buildWhatsappUrl, type StoreSettings } from '../utils/api';

interface LegalPrivacyModalProps {
  open: boolean;
  tab: 'privacy' | 'terms';
  storeSettings: StoreSettings;
  onClose: () => void;
  onSwitchTab: (tab: 'privacy' | 'terms') => void;
}

export default function LegalPrivacyModal({
  open,
  tab,
  storeSettings,
  onClose,
  onSwitchTab,
}: LegalPrivacyModalProps) {
  if (!open) return null;

  const waHref = buildWhatsappUrl(
    storeSettings.whatsappNumber,
    'Assalamu’alaikum, saya ingin bertanya tentang Rangkai Ayat Ceria.'
  );

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="animate-card-pop flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border-2 border-line-strong bg-surface shadow-[0_12px_0_rgba(31,51,44,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-line bg-canvas px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-tint text-emerald-brand">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h2 className="font-title text-xl text-ink">
              {tab === 'privacy' ? 'Kebijakan Privasi' : 'Syarat Layanan'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-line-strong bg-surface text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 gap-2 border-b border-line bg-surface px-6 py-2.5">
          <button
            type="button"
            onClick={() => onSwitchTab('privacy')}
            className={`font-display cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === 'privacy' ? 'bg-emerald-brand text-white' : 'bg-canvas text-ink-muted'
            }`}
          >
            Kebijakan Privasi
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('terms')}
            className={`font-display cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === 'terms' ? 'bg-emerald-brand text-white' : 'bg-canvas text-ink-muted'
            }`}
          >
            Syarat Layanan
          </button>
        </div>

        <div className="play-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-ink-muted">
          {tab === 'privacy' ? (
            <>
              <div className="flex items-start gap-3 rounded-2xl border-2 border-[#b4e2cf] bg-emerald-tint/60 p-4 text-xs text-on-mint-tint">
                <Mic className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" />
                <p>
                  <strong className="font-bold">Rekaman Suara Anak Tetap di Perangkat:</strong>{' '}
                  Fitur rekam hafalan menggunakan mikrofon browser hanya untuk diputar ulang secara
                  lokal di perangkat Anda. Rekaman suara tidak pernah dikirim atau disimpan ke
                  server mana pun.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border-2 border-line bg-canvas p-4 text-xs text-ink">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-sky-brand" />
                <p>
                  <strong className="font-bold">Data Progres &amp; Lisensi:</strong> Untuk pengguna
                  Mode Demo, progres tersimpan di perangkat Anda. Untuk pemegang kode lisensi Paket
                  Lengkap, progres nama panggilan profil, bintang, dan streak disinkronkan secara
                  aman ke database untuk keperluan backup lintas perangkat.
                </p>
              </div>
              <p>
                Kami tidak menampilkan iklan pihak ketiga, tidak melacak lokasi anak, dan tidak
                menjual data pengguna kepada siapa pun.
              </p>
              <p>
                <strong className="text-ink">Sumber Teks Al-Qur’an:</strong>{' '}
                {storeSettings.brandNote}
              </p>
            </>
          ) : (
            <>
              <p>
                <strong className="text-ink">1. Penggunaan Lisensi:</strong> Setiap kode lisensi
                Paket Keluarga berlaku sesuai batas perangkat yang ditentukan (umumnya hingga 3
                perangkat dalam satu keluarga). Paket TPQ / Sekolah berlaku untuk penggunaan di
                lingkungan lembaga terdaftar.
              </p>
              <p>
                <strong className="text-ink">2. Larangan Distribusi Ulang:</strong> Kode aktivasi
                bersifat pribadi dan tidak boleh disebarluaskan secara publik atau diperjualbelikan
                kembali tanpa izin resmi. Kode yang disalahgunakan dapat dinonaktifkan oleh admin.
              </p>
              <p>
                <strong className="text-ink">3. Pendampingan Belajar:</strong> Rangkai Ayat Ceria
                adalah media pendamping murojaah. Tetap rujuk mushaf cetak resmi dan bimbingan guru
                mengaji untuk tahsin serta makhraj huruf.
              </p>
              <p>
                <strong className="text-ink">4. Pemindahan Perangkat:</strong> Apabila berganti HP
                atau tablet, gunakan tombol <em>Lepas Perangkat</em> pada halaman Progres sebelum
                memasukkan kode lisensi di perangkat baru.
              </p>
            </>
          )}

          {(waHref || storeSettings.contactEmail) && (
            <div className="border-t-2 border-line pt-4">
              <p className="font-display mb-2 text-xs font-bold text-ink">Butuh bantuan CS?</p>
              <div className="flex flex-wrap gap-2">
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-display inline-flex items-center gap-1.5 rounded-xl border-2 border-[#b4e2cf] bg-emerald-tint px-3.5 py-2 text-xs font-bold text-emerald-brand hover:bg-[#d8f3e8]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp CS</span>
                  </a>
                )}
                {storeSettings.contactEmail && (
                  <a
                    href={`mailto:${storeSettings.contactEmail}`}
                    className="font-display inline-flex items-center gap-1.5 rounded-xl border-2 border-line bg-canvas px-3.5 py-2 text-xs font-bold text-ink"
                  >
                    <Mail className="h-3.5 w-3.5 text-ink-muted" />
                    <span>{storeSettings.contactEmail}</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
