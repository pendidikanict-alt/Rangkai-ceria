import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, Square, Loader2, Repeat, Mic, MicOff, Play, Lock } from 'lucide-react';
import { getAyahAudioUrl } from '../utils/quranApi';

interface AudioPlayButtonProps {
  globalAyahNumber?: number;
  label?: string;
  showLoop?: boolean;
  showRecorder?: boolean;
  isPremium?: boolean;
  onRequestUnlock?: (reason?: string) => void;
  variant?: 'default' | 'playroom';
}

const LOOP_OPTIONS = [1, 3, 5] as const;

// Module-level coordinator so only one audio/recording instance runs at a time across the screen.
let activeStopCallback: (() => void) | null = null;

function claimActiveSlot(stopFn: () => void) {
  if (activeStopCallback && activeStopCallback !== stopFn) {
    activeStopCallback();
  }
  activeStopCallback = stopFn;
}

function releaseActiveSlot(stopFn: () => void) {
  if (activeStopCallback === stopFn) {
    activeStopCallback = null;
  }
}

function pickSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
}

export default function AudioPlayButton({
  globalAyahNumber,
  label = 'Dengar',
  showLoop = false,
  showRecorder = false,
  isPremium = true,
  onRequestUnlock,
  variant = 'default',
}: AudioPlayButtonProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loopRemainingRef = useRef<number>(1);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [loopCount, setLoopCount] = useState<1 | 3 | 5>(1);
  const [playedOnce, setPlayedOnce] = useState(0);

  // Local voice recorder state (never leaves the user's browser)
  const mountedRef = useRef(true);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRecordSaveRef = useRef(false);
  const chunksRef = useRef<Blob[]>([]);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const recUrlRef = useRef<string | null>(null);
  const recRequestIdRef = useRef(0);

  const [recState, setRecState] = useState<'idle' | 'recording' | 'ready' | 'playing' | 'error'>(
    'idle'
  );
  const [recErrorHint, setRecErrorHint] = useState<string>('Izin mic ditolak');
  const [recUrl, setRecUrl] = useState<string | null>(null);

  const url = getAyahAudioUrl(globalAyahNumber);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
  }, []);

  const stopQuranAudio = useCallback((updateState = true) => {
    const audio = audioRef.current;
    audioRef.current = null;
    if (audio) {
      audio.oncanplay = null;
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
    }
    if (updateState && mountedRef.current) {
      setStatus('idle');
      setPlayedOnce(0);
    }
  }, []);

  const stopPlayback = useCallback((updateState = true) => {
    const pb = playbackRef.current;
    playbackRef.current = null;
    if (pb) {
      pb.onended = null;
      pb.onerror = null;
      pb.onplaying = null;
      try {
        pb.pause();
        pb.currentTime = 0;
      } catch {
        // Ignore pause errors
      }
    }
    if (updateState && mountedRef.current) {
      setRecState((prev) => (prev === 'playing' ? (recUrlRef.current ? 'ready' : 'idle') : prev));
    }
  }, []);

  const abortRecording = useCallback(() => {
    // Cancel any pending getUserMedia request so late grants turn off immediately
    recRequestIdRef.current += 1;
    abortRecordSaveRef.current = true;

    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
        recorder.stop();
      } catch {
        // Ignore stop errors
      }
    }
    chunksRef.current = [];
    releaseStream();
  }, [releaseStream]);

  const stopSelfRef = useRef<() => void>(() => {});
  stopSelfRef.current = () => {
    stopQuranAudio(true);
    stopPlayback(true);
    if (recorderRef.current || streamRef.current) {
      abortRecording();
      if (mountedRef.current) {
        setRecState(recUrlRef.current ? 'ready' : 'idle');
      }
    }
  };

  const stopSelf = useCallback(() => {
    stopSelfRef.current();
  }, []);

  const clearRecordedClip = useCallback(() => {
    if (recUrlRef.current) {
      URL.revokeObjectURL(recUrlRef.current);
      recUrlRef.current = null;
    }
    if (mountedRef.current) {
      setRecUrl(null);
    }
  }, []);

  // Unmount-only cleanup: never re-runs when recUrl updates!
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseActiveSlot(stopSelf);
      stopQuranAudio(false);
      stopPlayback(false);
      abortRecording();
      if (recUrlRef.current) {
        URL.revokeObjectURL(recUrlRef.current);
        recUrlRef.current = null;
      }
    };
  }, [abortRecording, stopPlayback, stopQuranAudio, stopSelf]);

  // Reset audio and mic cleanly whenever the active ayah changes
  useEffect(() => {
    releaseActiveSlot(stopSelf);
    stopQuranAudio(true);
    stopPlayback(false);
    abortRecording();
    clearRecordedClip();
    if (mountedRef.current) {
      setRecState('idle');
    }
  }, [globalAyahNumber, abortRecording, clearRecordedClip, stopPlayback, stopQuranAudio, stopSelf]);

  function handleToggle() {
    if (!url) return;

    if (status === 'playing' || status === 'loading') {
      stopQuranAudio(true);
      releaseActiveSlot(stopSelf);
      return;
    }

    // Ensure no other audio/recording stays active at the same time
    claimActiveSlot(stopSelf);
    stopPlayback(true);
    if (recorderRef.current || streamRef.current) {
      abortRecording();
      setRecState(recUrlRef.current ? 'ready' : 'idle');
    }

    loopRemainingRef.current = showLoop ? loopCount : 1;
    setPlayedOnce(1);

    const audio = new Audio(url);
    audio.preload = 'auto';
    audioRef.current = audio;
    setStatus('loading');

    audio.onplaying = () => {
      if (audioRef.current === audio && mountedRef.current) {
        setStatus('playing');
      }
    };
    audio.oncanplay = () => {
      if (audioRef.current === audio && !audio.paused && mountedRef.current) {
        setStatus('playing');
      }
    };
    audio.onended = () => {
      if (audioRef.current !== audio) return;
      loopRemainingRef.current -= 1;
      if (loopRemainingRef.current > 0) {
        if (mountedRef.current) setPlayedOnce((c) => c + 1);
        audio.currentTime = 0;
        audio.play().catch(() => {
          if (audioRef.current === audio) {
            stopQuranAudio(true);
            releaseActiveSlot(stopSelf);
          }
        });
      } else {
        stopQuranAudio(true);
        releaseActiveSlot(stopSelf);
      }
    };
    audio.onerror = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        if (mountedRef.current) {
          setStatus('error');
          setPlayedOnce(0);
        }
        releaseActiveSlot(stopSelf);
      }
    };

    audio.play().catch(() => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        if (mountedRef.current) {
          setStatus('error');
          setPlayedOnce(0);
        }
        releaseActiveSlot(stopSelf);
      }
    });
  }

  function cycleLoop() {
    const idx = LOOP_OPTIONS.indexOf(loopCount);
    const next = LOOP_OPTIONS[(idx + 1) % LOOP_OPTIONS.length];
    setLoopCount(next);
    if (status === 'playing' || status === 'loading') {
      loopRemainingRef.current = Math.max(1, next - playedOnce + 1);
    }
  }

  async function handleRecordToggle() {
    // Turn off mic cleanly if currently recording
    if (recState === 'recording') {
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          abortRecording();
          setRecState(recUrlRef.current ? 'ready' : 'idle');
        }
      } else {
        abortRecording();
        setRecState(recUrlRef.current ? 'ready' : 'idle');
      }
      releaseActiveSlot(stopSelf);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecErrorHint('Mic tidak didukung');
      setRecState('error');
      return;
    }

    // Stop any playing audio before activating the microphone
    claimActiveSlot(stopSelf);
    stopQuranAudio(true);
    stopPlayback(false);

    const requestId = ++recRequestIdRef.current;
    abortRecordSaveRef.current = false;

    let acquiredStream: MediaStream | null = null;
    try {
      acquiredStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Component unmounted, ayah changed, or user cancelled while waiting for permission
      if (!mountedRef.current || requestId !== recRequestIdRef.current) {
        acquiredStream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = acquiredStream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(acquiredStream, { mimeType })
        : new MediaRecorder(acquiredStream);

      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        if (recorderRef.current === recorder) {
          recorderRef.current = null;
        }
        releaseStream();
        releaseActiveSlot(stopSelf);
        if (mountedRef.current) {
          setRecErrorHint('Gagal rekam');
          setRecState('error');
        }
      };

      recorder.onstop = () => {
        if (recorderRef.current === recorder) {
          recorderRef.current = null;
        }
        releaseStream();
        releaseActiveSlot(stopSelf);

        if (abortRecordSaveRef.current || !mountedRef.current) {
          chunksRef.current = [];
          return;
        }

        const finalType = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, { type: finalType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setRecState(recUrlRef.current ? 'ready' : 'idle');
          return;
        }

        if (recUrlRef.current) {
          URL.revokeObjectURL(recUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        recUrlRef.current = nextUrl;
        setRecUrl(nextUrl);
        setRecState('ready');
      };

      recorder.start();
      setRecState('recording');
    } catch (err) {
      if (acquiredStream) {
        acquiredStream.getTracks().forEach((t) => t.stop());
      }
      releaseStream();
      releaseActiveSlot(stopSelf);
      if (!mountedRef.current) return;

      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setRecErrorHint('Izin mic ditolak');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setRecErrorHint('Mic tidak ada');
      } else {
        setRecErrorHint('Mic tidak aktif');
      }
      setRecState('error');
    }
  }

  function handlePlayRecording() {
    if (!recUrl) return;
    if (recState === 'playing') {
      stopPlayback(true);
      releaseActiveSlot(stopSelf);
      return;
    }

    claimActiveSlot(stopSelf);
    stopQuranAudio(true);
    if (recorderRef.current || streamRef.current) {
      abortRecording();
    }

    const audio = new Audio(recUrl);
    playbackRef.current = audio;
    setRecState('playing');
    audio.onended = () => {
      if (playbackRef.current === audio) {
        playbackRef.current = null;
        if (mountedRef.current) setRecState('ready');
        releaseActiveSlot(stopSelf);
      }
    };
    audio.onerror = () => {
      if (playbackRef.current === audio) {
        playbackRef.current = null;
        if (mountedRef.current) setRecState('ready');
        releaseActiveSlot(stopSelf);
      }
    };
    audio.play().catch(() => {
      if (playbackRef.current === audio) {
        playbackRef.current = null;
        if (mountedRef.current) setRecState('ready');
        releaseActiveSlot(stopSelf);
      }
    });
  }

  if (!url && !showRecorder) return null;

  if (variant === 'playroom') {
    const hasClip = Boolean(recUrl && (recState === 'ready' || recState === 'playing'));
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-1.5">
          {url && (
            <button
              type="button"
              onClick={handleToggle}
              aria-pressed={status === 'playing' || status === 'loading'}
              aria-label={
                status === 'playing' || status === 'loading'
                  ? 'Hentikan audio ayat'
                  : status === 'error'
                  ? 'Audio gagal dimuat, ketuk untuk coba lagi'
                  : 'Putar audio ayat'
              }
              className={`font-display inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] px-2.5 text-[11px] font-bold transition-transform duration-150 active:translate-y-0.5 sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs ${
                status === 'playing' || status === 'loading'
                  ? 'border-sky-brand bg-sky-tint text-on-sky-tint'
                  : status === 'error'
                  ? 'border-play-outline bg-play-surface-low text-ink-subtle'
                  : 'border-sky-rim bg-sky-tint text-on-sky-tint hover:bg-[#d8ebff]'
              }`}
            >
              {status === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : status === 'playing' ? (
                <Square className="h-3 w-3 shrink-0 fill-current" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {status === 'loading'
                  ? 'Muat...'
                  : status === 'playing'
                  ? loopCount > 1 && showLoop
                    ? `${playedOnce}/${loopCount}`
                    : 'Henti'
                  : status === 'error'
                  ? 'Ulang'
                  : label}
              </span>
            </button>
          )}

          {url && showLoop && (
            <button
              type="button"
              onClick={() => {
                if (!isPremium && onRequestUnlock) {
                  onRequestUnlock('Fitur ulangi audio otomatis (3× / 5×) tersedia di Paket Lengkap.');
                  return;
                }
                cycleLoop();
              }}
              title={
                isPremium
                  ? 'Ulangi bacaan otomatis'
                  : 'Ulangi bacaan otomatis (Paket Lengkap)'
              }
              className={`font-display tabular-nums inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] px-2 text-[11px] font-bold transition-transform duration-150 active:translate-y-0.5 sm:h-9 sm:px-2.5 sm:text-xs ${
                !isPremium
                  ? 'border-sunny-gold bg-sunny-tint text-on-sunny-tint hover:bg-[#ffe3c7]'
                  : loopCount > 1
                  ? 'border-play-primary/60 bg-mint-tint text-on-mint-tint'
                  : 'border-play-outline bg-play-surface-low text-ink hover:bg-[#ede8dc]'
              }`}
            >
              {isPremium ? (
                <Repeat className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              ) : (
                <Lock className="h-3 w-3 shrink-0 text-brass-deep sm:h-3.5 sm:w-3.5" />
              )}
              <span>{loopCount}×</span>
            </button>
          )}

          {showRecorder && (
            <button
              type="button"
              onClick={() => {
                if (!isPremium && onRequestUnlock) {
                  onRequestUnlock('Fitur rekam hafalan suara sendiri tersedia di Paket Lengkap.');
                  return;
                }
                handleRecordToggle();
              }}
              aria-pressed={recState === 'recording'}
              aria-label={
                recState === 'recording'
                  ? 'Hentikan rekaman mikrofon'
                  : recState === 'error'
                  ? `${recErrorHint}, ketuk untuk coba lagi`
                  : 'Rekam hafalan suara'
              }
              title={
                !isPremium
                  ? 'Rekam hafalan suara (Paket Lengkap)'
                  : recState === 'error'
                  ? `${recErrorHint} — ketuk untuk mencoba lagi`
                  : 'Rekam hafalanmu sendiri (tersimpan hanya di perangkat ini)'
              }
              className={`font-display inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] px-2.5 text-[11px] font-bold transition-transform duration-150 active:translate-y-0.5 sm:h-9 sm:gap-1.5 sm:px-3 sm:text-xs ${
                !isPremium
                  ? 'border-sunny-gold bg-sunny-tint text-on-sunny-tint hover:bg-[#ffe3c7]'
                  : recState === 'recording'
                  ? 'border-rose-err bg-rose-err text-white'
                  : recState === 'error'
                  ? 'border-play-outline bg-play-surface-low text-ink-subtle'
                  : 'border-rose-rim bg-rose-tint text-on-rose-tint hover:bg-[#ffdfda]'
              }`}
            >
              {!isPremium ? (
                <Lock className="h-3 w-3 shrink-0 text-brass-deep sm:h-3.5 sm:w-3.5" />
              ) : recState === 'recording' ? (
                <Square className="h-3 w-3 shrink-0 fill-current" />
              ) : recState === 'error' ? (
                <MicOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Mic className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {recState === 'recording'
                  ? 'Stop'
                  : recState === 'error'
                  ? 'Mic Off'
                  : 'Rekam'}
              </span>
            </button>
          )}
        </div>

        {showRecorder && hasClip && (
          <button
            type="button"
            onClick={handlePlayRecording}
            aria-pressed={recState === 'playing'}
            className="font-display inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3px] border-sunny-gold bg-sunny-tint px-2.5 text-[11px] font-bold text-on-sunny-tint transition-transform duration-150 active:translate-y-0.5 sm:h-9 sm:text-xs"
          >
            {recState === 'playing' ? (
              <Square className="h-3 w-3 shrink-0 fill-current" />
            ) : (
              <Play className="h-3 w-3 shrink-0 fill-current" />
            )}
            <span>{recState === 'playing' ? 'Stop' : 'Suaraku'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {url && (
        <button
          type="button"
          onClick={handleToggle}
          aria-pressed={status === 'playing' || status === 'loading'}
          aria-label={
            status === 'playing' || status === 'loading'
              ? 'Hentikan audio ayat'
              : status === 'error'
              ? 'Audio gagal dimuat, ketuk untuk coba lagi'
              : 'Putar audio ayat'
          }
          className={`font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border-2 px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-brand ${
            status === 'playing' || status === 'loading'
              ? 'border-sky-brand bg-sky-soft text-sky-brand shadow-[0_3px_0_#a6d0f0]'
              : status === 'error'
              ? 'border-line text-ink-subtle bg-surface'
              : 'toy-btn-white border-[#c3ddf2] bg-sky-soft/60 text-sky-deep hover:bg-sky-soft'
          }`}
        >
          {status === 'loading' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : status === 'playing' ? (
            <Square className="h-3 w-3 fill-current" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
          <span>
            {status === 'loading'
              ? 'Henti...'
              : status === 'playing'
              ? loopCount > 1 && showLoop
                ? `Henti (${playedOnce}/${loopCount})`
                : 'Hentikan'
              : status === 'error'
              ? 'Coba Audio Lagi'
              : label}
          </span>
        </button>
      )}

      {url && showLoop && (
        <button
          type="button"
          onClick={() => {
            if (!isPremium && onRequestUnlock) {
              onRequestUnlock('Fitur ulangi audio otomatis (3× / 5×) tersedia di Paket Lengkap.');
              return;
            }
            cycleLoop();
          }}
          title={
            isPremium
              ? 'Ulangi bacaan otomatis'
              : 'Ulangi bacaan otomatis (Paket Lengkap)'
          }
          className={`font-display tabular-nums inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border-2 px-2.5 py-1.5 text-xs font-bold transition-all ${
            !isPremium
              ? 'border-[#ebd088] bg-brass-soft/60 text-brass-deep hover:bg-brass-soft'
              : loopCount > 1
              ? 'border-emerald-brand/50 bg-emerald-tint text-emerald-brand'
              : 'border-line bg-surface text-ink-muted hover:border-line-strong'
          }`}
        >
          {isPremium ? <Repeat className="h-3 w-3" /> : <Lock className="h-3 w-3 text-brass" />}
          <span>{loopCount}×</span>
        </button>
      )}

      {showRecorder && (
        <>
          <button
            type="button"
            onClick={() => {
              if (!isPremium && onRequestUnlock) {
                onRequestUnlock('Fitur rekam hafalan suara sendiri tersedia di Paket Lengkap.');
                return;
              }
              handleRecordToggle();
            }}
            aria-pressed={recState === 'recording'}
            aria-label={
              recState === 'recording'
                ? 'Hentikan rekaman mikrofon'
                : recState === 'error'
                ? `${recErrorHint}, ketuk untuk coba lagi`
                : 'Rekam hafalan suara'
            }
            title={
              !isPremium
                ? 'Rekam hafalan suara (Paket Lengkap)'
                : recState === 'error'
                ? `${recErrorHint} — ketuk untuk mencoba lagi`
                : 'Rekam hafalanmu sendiri (tersimpan hanya di perangkat ini)'
            }
            className={`font-display inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-3 py-1.5 text-xs font-semibold transition-all ${
              !isPremium
                ? 'border-[#ebd088] bg-brass-soft/60 text-brass-deep hover:bg-brass-soft'
                : recState === 'recording'
                ? 'border-rose-err bg-rose-err text-white shadow-[0_3px_0_#a93830]'
                : recState === 'error'
                ? 'border-line bg-surface text-ink-subtle'
                : 'toy-btn-white border-[#f0d1cd] bg-rose-soft/45 text-coral hover:bg-rose-soft'
            }`}
          >
            {!isPremium ? (
              <Lock className="h-3 w-3 text-brass" />
            ) : recState === 'recording' ? (
              <Square className="h-3 w-3 fill-current" />
            ) : recState === 'error' ? (
              <MicOff className="h-3.5 w-3.5" />
            ) : (
              <Mic className="h-3.5 w-3.5" />
            )}
            <span>
              {recState === 'recording'
                ? 'Stop Mic'
                : recState === 'error'
                ? recErrorHint
                : 'Rekam'}
            </span>
          </button>

          {recUrl && (recState === 'ready' || recState === 'playing') && (
            <button
              type="button"
              onClick={handlePlayRecording}
              aria-pressed={recState === 'playing'}
              className="toy-btn-white font-display inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border-2 border-[#f0d17f] bg-brass-soft px-3 py-1.5 text-xs font-bold text-brass-deep"
            >
              {recState === 'playing' ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Play className="h-3 w-3 fill-current" />
              )}
              <span>{recState === 'playing' ? 'Stop' : 'Suaraku'}</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
