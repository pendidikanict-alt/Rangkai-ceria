import { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Flame,
  Gift,
  Moon,
  Sparkles,
  Star,
} from 'lucide-react';
import type { CheckInClaimResult, PlayerProfile } from '../types';
import { getCheckInStatus } from '../utils/storage';
import { playCompleteSound, playMumtazFanfare } from '../utils/sound';
import CelebrationBurst from './CelebrationBurst';

interface DailyCheckInCardProps {
  profile: PlayerProfile;
  onClaimCheckIn: () => CheckInClaimResult;
}

interface ShowerPiece {
  left: string;
  drift: string;
  fall: string;
  spin: string;
  dur: string;
  delay: string;
  color: string;
  kind: 'ribbon' | 'star' | 'diamond' | 'dot' | 'moon';
  size: string;
}

const SHOWER_PIECES: ShowerPiece[] = [
  { left: '4%', drift: '28px', fall: '108vh', spin: '540deg', dur: '2.3s', delay: '0ms', color: 'text-brass fill-brass', kind: 'star', size: 'h-5 w-5' },
  { left: '9%', drift: '-22px', fall: '106vh', spin: '-480deg', dur: '2.1s', delay: '90ms', color: 'text-emerald-brand bg-emerald-brand', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '14%', drift: '36px', fall: '110vh', spin: '620deg', dur: '2.5s', delay: '40ms', color: 'text-sky-brand bg-sky-brand', kind: 'diamond', size: 'h-3.5 w-3.5' },
  { left: '19%', drift: '-18px', fall: '104vh', spin: '410deg', dur: '2.0s', delay: '160ms', color: 'text-coral bg-coral', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '24%', drift: '24px', fall: '108vh', spin: '-520deg', dur: '2.4s', delay: '20ms', color: 'text-brass fill-brass', kind: 'moon', size: 'h-5 w-5' },
  { left: '30%', drift: '-30px', fall: '106vh', spin: '580deg', dur: '2.2s', delay: '120ms', color: 'text-emerald-brand fill-emerald-brand', kind: 'star', size: 'h-4 w-4' },
  { left: '35%', drift: '18px', fall: '110vh', spin: '-450deg', dur: '2.6s', delay: '60ms', color: 'text-brass bg-brass', kind: 'dot', size: 'h-3 w-3' },
  { left: '41%', drift: '-26px', fall: '108vh', spin: '640deg', dur: '2.3s', delay: '180ms', color: 'text-sky-brand bg-sky-brand', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '46%', drift: '32px', fall: '105vh', spin: '-560deg', dur: '2.1s', delay: '30ms', color: 'text-coral fill-coral', kind: 'star', size: 'h-5 w-5' },
  { left: '52%', drift: '-20px', fall: '110vh', spin: '490deg', dur: '2.4s', delay: '140ms', color: 'text-emerald-brand bg-emerald-brand', kind: 'diamond', size: 'h-3.5 w-3.5' },
  { left: '57%', drift: '26px', fall: '107vh', spin: '-600deg', dur: '2.2s', delay: '70ms', color: 'text-brass bg-brass', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '63%', drift: '-34px', fall: '109vh', spin: '510deg', dur: '2.5s', delay: '110ms', color: 'text-sky-brand fill-sky-brand', kind: 'moon', size: 'h-4 w-4' },
  { left: '68%', drift: '20px', fall: '106vh', spin: '-470deg', dur: '2.0s', delay: '50ms', color: 'text-coral bg-coral', kind: 'dot', size: 'h-3 w-3' },
  { left: '74%', drift: '-28px', fall: '110vh', spin: '630deg', dur: '2.4s', delay: '170ms', color: 'text-brass fill-brass', kind: 'star', size: 'h-5 w-5' },
  { left: '79%', drift: '30px', fall: '105vh', spin: '-520deg', dur: '2.2s', delay: '10ms', color: 'text-emerald-brand bg-emerald-brand', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '84%', drift: '-18px', fall: '108vh', spin: '450deg', dur: '2.3s', delay: '130ms', color: 'text-sky-brand bg-sky-brand', kind: 'diamond', size: 'h-3.5 w-3.5' },
  { left: '90%', drift: '22px', fall: '107vh', spin: '-590deg', dur: '2.5s', delay: '80ms', color: 'text-coral bg-coral', kind: 'ribbon', size: 'h-4 w-2' },
  { left: '95%', drift: '-24px', fall: '109vh', spin: '530deg', dur: '2.1s', delay: '150ms', color: 'text-brass fill-brass', kind: 'star', size: 'h-4 w-4' },
  { left: '12%', drift: '40px', fall: '108vh', spin: '700deg', dur: '2.6s', delay: '220ms', color: 'text-brass bg-brass', kind: 'ribbon', size: 'h-3.5 w-2' },
  { left: '28%', drift: '-36px', fall: '106vh', spin: '-660deg', dur: '2.4s', delay: '260ms', color: 'text-sky-brand fill-sky-brand', kind: 'star', size: 'h-4 w-4' },
  { left: '48%', drift: '22px', fall: '110vh', spin: '580deg', dur: '2.5s', delay: '240ms', color: 'text-emerald-brand fill-emerald-brand', kind: 'star', size: 'h-5 w-5' },
  { left: '66%', drift: '-32px', fall: '107vh', spin: '-540deg', dur: '2.3s', delay: '210ms', color: 'text-coral bg-coral', kind: 'diamond', size: 'h-3 w-3' },
  { left: '82%', drift: '28px', fall: '109vh', spin: '620deg', dur: '2.6s', delay: '280ms', color: 'text-brass fill-brass', kind: 'moon', size: 'h-4 w-4' },
  { left: '38%', drift: '-16px', fall: '105vh', spin: '490deg', dur: '2.2s', delay: '300ms', color: 'text-emerald-brand bg-emerald-brand', kind: 'dot', size: 'h-2.5 w-2.5' },
];

function ConfettiShower({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {SHOWER_PIECES.map((piece, idx) => {
        const style = {
          left: piece.left,
          top: '-18px',
          '--drift': piece.drift,
          '--fall': piece.fall,
          '--spin': piece.spin,
          '--dur': piece.dur,
          '--delay': piece.delay,
        } as React.CSSProperties;

        if (piece.kind === 'star') {
          return (
            <Star
              key={idx}
              className={`animate-confetti-fall absolute ${piece.color} ${piece.size}`}
              style={style}
            />
          );
        }
        if (piece.kind === 'moon') {
          return (
            <Moon
              key={idx}
              className={`animate-confetti-fall absolute ${piece.color} ${piece.size}`}
              style={style}
            />
          );
        }
        if (piece.kind === 'ribbon') {
          return (
            <span
              key={idx}
              className={`animate-confetti-fall absolute rounded-sm ${piece.color} ${piece.size}`}
              style={style}
            />
          );
        }
        if (piece.kind === 'diamond') {
          return (
            <span
              key={idx}
              className={`animate-confetti-fall absolute rotate-45 rounded-[2px] ${piece.color} ${piece.size}`}
              style={style}
            />
          );
        }
        return (
          <span
            key={idx}
            className={`animate-confetti-fall absolute rounded-full ${piece.color} ${piece.size}`}
            style={style}
          />
        );
      })}
    </div>
  );
}

export default function DailyCheckInCard({
  profile,
  onClaimCheckIn,
}: DailyCheckInCardProps) {
  const status = getCheckInStatus(profile);
  const [celebrating, setCelebrating] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [justClaimedInfo, setJustClaimedInfo] = useState<CheckInClaimResult | null>(null);

  useEffect(() => {
    // Reset local celebratory toast when user switches active profile
    setJustClaimedInfo(null);
    setCelebrating(false);
  }, [profile.id]);

  useEffect(() => {
    if (!celebrating) return;
    const timer = window.setTimeout(() => {
      setCelebrating(false);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [celebrating, celebrationKey]);

  function handleClaim() {
    if (status.alreadyClaimedToday) return;
    const result = onClaimCheckIn();
    if (!result.claimed) return;

    setJustClaimedInfo(result);
    setCelebrationKey((k) => k + 1);
    setCelebrating(true);

    if (result.isMilestone) {
      playMumtazFanfare(profile.soundEnabled);
    } else {
      playCompleteSound(profile.soundEnabled);
    }
  }

  return (
    <>
      <ConfettiShower key={`shower-${celebrationKey}`} active={celebrating} />

      <section
        aria-label="Absen harian dan bonus streak"
        className={`relative overflow-visible rounded-3xl border-2 p-5 transition-colors sm:p-6 ${
          status.alreadyClaimedToday
            ? 'border-[#bde3d3] bg-gradient-to-br from-[#f2fbf7] via-white to-[#fffaf0] shadow-[0_6px_0_#d4e9df]'
            : 'border-[#f0cf78] bg-gradient-to-br from-[#fff8df] via-[#fffdf6] to-[#eef9f3] shadow-[0_6px_0_#ead79d]'
        }`}
      >
        <CelebrationBurst
          key={`burst-${celebrationKey}`}
          active={celebrating}
          variant={justClaimedInfo?.isMilestone ? 'victory' : 'ayah'}
          label={
            justClaimedInfo
              ? `+${justClaimedInfo.bonusStarsAwarded} Bintang Bonus!`
              : undefined
          }
        />

        {/* Header row */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 text-white ${
                status.alreadyClaimedToday
                  ? 'border-emerald-brand-deep bg-emerald-brand shadow-[0_3px_0_var(--color-emerald-brand-deep)]'
                  : 'border-brass-deep bg-brass shadow-[0_3px_0_var(--color-brass-deep)]'
              }`}
            >
              {status.alreadyClaimedToday ? (
                <Check className="h-6 w-6" strokeWidth={3} />
              ) : (
                <Gift className="h-6 w-6" />
              )}
            </span>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={`font-display text-xs font-bold ${
                    status.alreadyClaimedToday ? 'text-emerald-brand' : 'text-brass-deep'
                  }`}
                >
                  Absen Harian &amp; Bonus Streak
                </p>
                <span className="font-display inline-flex items-center gap-1 rounded-lg bg-rose-soft px-2 py-0.5 text-[11px] font-bold text-coral">
                  <Flame className="h-3.5 w-3.5 fill-coral/25" />
                  <span className="tabular-nums">{status.currentStreak} hari</span>
                </span>
                {status.bonusStarsTotal > 0 && (
                  <span className="font-display inline-flex items-center gap-1 rounded-lg bg-brass-soft px-2 py-0.5 text-[11px] font-bold text-brass-deep">
                    <Star className="h-3 w-3 fill-brass text-brass" />
                    <span className="tabular-nums">+{status.bonusStarsTotal} bonus</span>
                  </span>
                )}
              </div>

              <h2 className="font-title mt-1 text-xl text-ink sm:text-2xl">
                {status.alreadyClaimedToday
                  ? `MasyaAllah! Absen Hari ke-${status.currentCycleDay} Selesai`
                  : `Ambil Bonus Hari ke-${status.nextReward.day} (+${status.nextReward.bonusStars} Bintang)`}
              </h2>

              <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
                {status.alreadyClaimedToday
                  ? `Kembali besok untuk bonus +${status.tomorrowReward.bonusStars} bintang (${status.tomorrowReward.label})!`
                  : 'Absen setiap hari saat murojaah untuk mengumpulkan bintang bonus lebih banyak!'}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {status.alreadyClaimedToday ? (
              <div className="font-display inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#a8dbc6] bg-emerald-tint px-5 py-3 text-sm font-bold text-emerald-brand sm:w-auto">
                <Check className="h-4 w-4" strokeWidth={3} />
                <span>Sudah Diklaim</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleClaim}
                className="animate-checkin-pulse font-display inline-flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-2xl border-2 border-brass-deep bg-brass px-5 py-3 text-sm font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-[#d8890e] active:translate-y-1 sm:w-auto"
              >
                <Sparkles className="h-4 w-4" />
                <span>Klaim +{status.nextReward.bonusStars} Bintang!</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline celebration message immediately after claiming */}
        {justClaimedInfo && justClaimedInfo.claimed && (
          <div className="animate-card-pop mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#f0d17f] bg-brass-soft px-4 py-2.5">
            <p className="font-display flex items-center gap-2 text-xs font-bold text-brass-deep sm:text-sm">
              <Sparkles className="h-4 w-4 shrink-0 text-brass" />
              <span>
                Alhamdulillah! Kamu mendapat{' '}
                <strong className="tabular-nums">+{justClaimedInfo.bonusStarsAwarded} bintang bonus</strong>{' '}
                ({justClaimedInfo.label}) · Streak{' '}
                <strong className="tabular-nums">{justClaimedInfo.newStreakDays} hari</strong>!
              </span>
            </p>
            {justClaimedInfo.isMilestone && (
              <span className="font-display inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-brand">
                <Crown className="h-3.5 w-3.5 text-brass" />
                Milestone!
              </span>
            )}
          </div>
        )}

        {/* 7-day reward ladder */}
        <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-2.5">
          {status.days.map((day) => {
            const isClaimed = day.status === 'claimed';
            const isToday = day.status === 'today';
            const isDay7 = day.day === 7;

            return (
              <button
                key={day.day}
                type="button"
                disabled={!isToday}
                onClick={isToday ? handleClaim : undefined}
                className={`relative flex flex-col items-center justify-between rounded-2xl border-2 px-2 py-2.5 text-center transition-all ${
                  isDay7 ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isClaimed
                    ? 'border-[#b3dfcc] bg-emerald-tint text-emerald-brand'
                    : isToday
                    ? 'animate-checkin-pulse cursor-pointer border-brass bg-brass-soft text-brass-deep hover:-translate-y-0.5'
                    : isDay7
                    ? 'border-[#eed691] bg-[#fffaf0] text-brass-deep'
                    : 'border-line bg-white/85 text-ink-muted'
                }`}
              >
                {isDay7 && !isClaimed && (
                  <Crown className="absolute -top-2.5 left-1/2 h-4 w-4 -translate-x-1/2 fill-brass text-brass-deep" />
                )}

                <span className="font-display text-[11px] font-bold">
                  Hari {day.day}
                </span>

                <span
                  className={`my-1.5 flex h-8 w-8 items-center justify-center rounded-xl ${
                    isClaimed
                      ? 'bg-emerald-brand text-white shadow-[0_2px_0_var(--color-emerald-brand-deep)]'
                      : isToday
                      ? 'bg-brass text-white shadow-[0_2px_0_var(--color-brass-deep)]'
                      : isDay7
                      ? 'bg-brass-soft text-brass-deep'
                      : 'bg-surface-muted text-ink-subtle'
                  }`}
                >
                  {isClaimed ? (
                    <Check className="h-4 w-4" strokeWidth={3} />
                  ) : isDay7 ? (
                    <Gift className="h-4 w-4" />
                  ) : (
                    <Star
                      className={`h-4 w-4 ${
                        isToday ? 'fill-white text-white' : 'fill-brass/60 text-brass'
                      }`}
                    />
                  )}
                </span>

                <span
                  className={`font-display tabular-nums text-xs font-extrabold ${
                    isClaimed
                      ? 'text-emerald-brand'
                      : isToday
                      ? 'text-brass-deep'
                      : isDay7
                      ? 'text-brass-deep'
                      : 'text-ink-subtle'
                  }`}
                >
                  +{day.bonusStars}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
