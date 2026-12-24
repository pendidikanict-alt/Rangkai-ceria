import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export default function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Pasang Rangkai Ayat Ceria di layar utama"
        className={`font-display inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#b4e2cf] bg-emerald-tint font-bold text-emerald-brand transition-colors hover:bg-[#d8f3e8] ${
          compact ? 'h-9 px-2.5 text-xs sm:h-10 sm:rounded-2xl sm:px-3' : 'px-4 py-2 text-xs'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className={compact ? 'hidden lg:inline' : ''}>Pasang App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Cara pasang di iPhone / iPad"
          className={`font-display inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[#b4e2cf] bg-emerald-tint font-bold text-emerald-brand transition-colors hover:bg-[#d8f3e8] ${
            compact ? 'h-9 px-2.5 text-xs sm:h-10 sm:rounded-2xl sm:px-3' : 'px-4 py-2 text-xs'
          }`}
        >
          <Share className="h-3.5 w-3.5 shrink-0" />
          <span className={compact ? 'hidden lg:inline' : ''}>Pasang App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="animate-card-pop w-full max-w-sm rounded-3xl border-2 border-line-strong bg-surface p-6 shadow-[0_12px_0_rgba(31,51,44,0.14)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-title text-xl text-ink">Pasang di iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-canvas text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-ink-muted">
                <li>
                  1. Ketuk tombol <strong className="text-ink">Bagikan (Share)</strong> di bilah
                  bawah Safari.
                </li>
                <li>
                  2. Gulir ke bawah lalu pilih{' '}
                  <strong className="text-ink">Tambah ke Layar Utama</strong>.
                </li>
                <li>
                  3. Ketuk <strong className="text-ink">Tambah</strong>. Aplikasi siap dipakai
                  seperti aplikasi biasa!
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="toy-btn-primary font-display mt-5 w-full cursor-pointer rounded-2xl bg-emerald-brand px-4 py-2.5 text-sm font-semibold text-white"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
