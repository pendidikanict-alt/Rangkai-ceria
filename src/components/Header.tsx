import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Check,
  Plus,
  Home,
  Puzzle,
  BookOpenText,
  Trophy,
  Lock,
  Crown,
  X,
  Menu,
  Link2,
  HelpCircle,
  LayoutGrid,
  ListOrdered,
  Sparkles,
  Gamepad2,
  Pencil,
  Trash2,
} from 'lucide-react';
import type {
  AppRoute,
  ArabicFontId,
  GameLevel,
  PlayerProfile,
  SusunSubMode,
} from '../types';
import { ARABIC_FONT_OPTIONS } from '../utils/storage';
import { isArabicFontUnlocked, isSubModeUnlocked } from '../utils/access';
import PWAInstallButton from './PWAInstallButton';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  profiles: PlayerProfile[];
  activeProfile: PlayerProfile;
  isPremium: boolean;
  lastSurah?: number;
  onStartSusun?: (surahNumber: number, subMode: SusunSubMode, level: GameLevel) => void;
  onStartArti?: (surahNumber: number, level: GameLevel) => void;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string) => void;
  onRenameProfile: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  onSelectArabicFont: (fontId: ArabicFontId) => void;
  onRequestUnlock: (reason?: string) => void;
}

const NAV_ITEMS: {
  id: AppRoute;
  label: string;
  mobileLabel: string;
  Icon: typeof Home;
  activeBg: string;
  activeShadow: string;
  activeMobileBg: string;
  activeMobileText: string;
  iconTint: string;
}[] = [
  {
    id: 'home',
    label: 'Beranda',
    mobileLabel: 'Beranda',
    Icon: Home,
    activeBg: 'bg-emerald-brand text-white',
    activeShadow: 'shadow-[0_3px_0_var(--color-emerald-brand-deep)]',
    activeMobileBg: 'bg-emerald-tint',
    activeMobileText: 'text-emerald-brand',
    iconTint: 'text-emerald-brand',
  },
  {
    id: 'susun-ayat',
    label: 'Susun Ayat',
    mobileLabel: 'Susun',
    Icon: Puzzle,
    activeBg: 'bg-sky-brand text-white',
    activeShadow: 'shadow-[0_3px_0_var(--color-sky-deep)]',
    activeMobileBg: 'bg-sky-soft',
    activeMobileText: 'text-sky-brand',
    iconTint: 'text-sky-brand',
  },
  {
    id: 'tebak-arti',
    label: 'Rangkai Arti',
    mobileLabel: 'Arti',
    Icon: BookOpenText,
    activeBg: 'bg-brass text-white',
    activeShadow: 'shadow-[0_3px_0_var(--color-brass-deep)]',
    activeMobileBg: 'bg-brass-soft',
    activeMobileText: 'text-brass-deep',
    iconTint: 'text-brass-deep',
  },
  {
    id: 'progress',
    label: 'Progres',
    mobileLabel: 'Progres',
    Icon: Trophy,
    activeBg: 'bg-coral text-white',
    activeShadow: 'shadow-[0_3px_0_#bd4f46]',
    activeMobileBg: 'bg-rose-soft',
    activeMobileText: 'text-coral',
    iconTint: 'text-coral',
  },
];

const AVATAR_PALETTES = [
  'bg-emerald-brand text-white',
  'bg-sky-brand text-white',
  'bg-brass text-white',
  'bg-coral text-white',
];

export default function Header({
  route,
  onNavigate,
  profiles,
  activeProfile,
  isPremium,
  lastSurah = 113,
  onStartSusun,
  onStartArti,
  onSelectProfile,
  onAddProfile,
  onRenameProfile,
  onDeleteProfile,
  onSelectArabicFont,
  onRequestUnlock,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        mobileSheetRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
      setShowAdd(false);
      setEditingId(null);
      setEditingName('');
      setConfirmDeleteId(null);
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
    setShowAdd(false);
    setNewName('');
    setEditingId(null);
    setEditingName('');
    setConfirmDeleteId(null);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddProfile(trimmed);
    closeMenu();
  }

  function handleRenameSubmit(e: React.FormEvent, id: string) {
    e.preventDefault();
    const trimmed = editingName.trim();
    if (!trimmed) return;
    onRenameProfile(id, trimmed);
    setEditingId(null);
    setEditingName('');
  }

  const activeIdx = Math.max(
    0,
    profiles.findIndex((p) => p.id === activeProfile.id)
  );
  const activeAvatarStyle = AVATAR_PALETTES[activeIdx % AVATAR_PALETTES.length];

  const profilePanelContent = (
    <>
      <div className="flex items-center justify-between px-2 pb-2">
        <p className="font-display text-sm font-bold text-ink">Siapa yang mau main?</p>
        <button
          type="button"
          onClick={closeMenu}
          aria-label="Tutup menu profil"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-canvas text-ink-muted hover:text-ink md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-1.5">
        {profiles.map((p, idx) => {
          const isActive = p.id === activeProfile.id;
          const isEditing = editingId === p.id;
          const isConfirmingDelete = confirmDeleteId === p.id;
          const avatarPalette = AVATAR_PALETTES[idx % AVATAR_PALETTES.length];

          if (isEditing) {
            return (
              <form
                key={p.id}
                onSubmit={(e) => handleRenameSubmit(e, p.id)}
                className="space-y-2 rounded-2xl border-2 border-emerald-brand bg-emerald-tint/45 p-2.5"
              >
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  placeholder="Nama baru..."
                  maxLength={24}
                  autoFocus
                  className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    className="toy-btn-primary font-display flex-1 cursor-pointer rounded-xl bg-emerald-brand px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-brand-hover"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setEditingName('');
                    }}
                    className="font-display cursor-pointer rounded-xl border-2 border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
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
                className="flex items-center justify-between gap-2 rounded-2xl border-2 border-rose-err/50 bg-rose-soft/75 px-3 py-2"
              >
                <span className="font-display min-w-0 truncate text-xs font-bold text-rose-err">
                  Hapus {p.name}?
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteProfile(p.id);
                      setConfirmDeleteId(null);
                    }}
                    className="font-display cursor-pointer rounded-lg bg-rose-err px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
                  >
                    Ya
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="font-display cursor-pointer rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-ink-muted hover:text-ink"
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
              className={`flex w-full items-center justify-between gap-1.5 rounded-2xl border-2 px-2.5 py-2 transition-all ${
                isActive
                  ? 'border-emerald-brand bg-emerald-tint text-emerald-brand shadow-[0_2px_0_#b8e2d1]'
                  : 'border-line bg-canvas text-ink hover:border-line-strong hover:bg-surface-muted'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectProfile(p.id);
                  closeMenu();
                }}
                className="font-display flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${avatarPalette}`}
                >
                  {p.name.charAt(0).toUpperCase()}
                </span>
                <span className={`truncate ${isActive ? 'font-bold' : 'font-semibold'}`}>
                  {p.name}
                </span>
                {isActive && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setShowAdd(false);
                    setEditingId(p.id);
                    setEditingName(p.name);
                  }}
                  aria-label={`Ubah nama ${p.name}`}
                  title="Ubah nama"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface hover:text-emerald-brand"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setShowAdd(false);
                      setConfirmDeleteId(p.id);
                    }}
                    aria-label={`Hapus profil ${p.name}`}
                    title="Hapus profil"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-rose-soft hover:text-rose-err"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 border-t-2 border-line pt-3">
        {showAdd ? (
          <form onSubmit={handleCreate} className="space-y-2.5 p-0.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama pemain baru..."
              maxLength={24}
              autoFocus
              className="w-full rounded-2xl border-2 border-line-strong bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-emerald-brand focus:outline-none"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="toy-btn-primary font-display flex-1 cursor-pointer rounded-xl bg-emerald-brand px-3 py-2 text-xs font-bold text-white hover:bg-emerald-brand-hover"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setNewName('');
                }}
                className="toy-btn-white font-display cursor-pointer rounded-xl border-2 border-line-strong bg-white px-3 py-2 text-xs font-bold text-ink-muted hover:text-ink"
              >
                Batal
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!isPremium) {
                closeMenu();
                onRequestUnlock('Tambah profil anak lebih banyak tersedia di Paket Lengkap.');
                return;
              }
              setShowAdd(true);
            }}
            className={`font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-3 py-2.5 text-xs font-bold transition-colors ${
              isPremium
                ? 'border-emerald-brand/50 bg-emerald-tint text-emerald-brand hover:bg-[#d5f3e7]'
                : 'border-[#e6c25b] bg-brass-soft text-brass-deep hover:bg-[#ffecb8]'
            }`}
          >
            {isPremium ? (
              <Plus className="h-4 w-4" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-brass" />
            )}
            <span>Tambah Profil Baru</span>
          </button>
        )}
      </div>

      <div className="mt-3 border-t-2 border-line pt-3">
        <p className="font-display mb-2 px-1 text-xs font-bold text-ink-subtle">
          Font Arab Al-Qur&apos;an
        </p>
        <div className="grid grid-cols-2 gap-2">
          {ARABIC_FONT_OPTIONS.map((opt) => {
            const selected = (activeProfile.arabicFont || 'madinah') === opt.id;
            const unlocked = isArabicFontUnlocked(opt.id, isPremium);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (!unlocked) {
                    closeMenu();
                    onRequestUnlock(
                      `Pilihan font ${opt.label} tersedia di Paket Lengkap.`
                    );
                    return;
                  }
                  onSelectArabicFont(opt.id);
                }}
                className={`relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 px-2 py-2.5 text-center transition-all ${
                  selected
                    ? 'border-emerald-brand bg-emerald-tint text-emerald-brand'
                    : unlocked
                    ? 'border-line bg-canvas text-ink hover:border-line-strong'
                    : 'border-[#ebd088] bg-brass-soft text-ink-muted hover:bg-[#ffecb8]'
                }`}
              >
                {!unlocked && (
                  <Lock className="absolute right-1.5 top-1.5 h-3 w-3 text-brass" />
                )}
                <span
                  dir="rtl"
                  className="text-2xl leading-[1.9]"
                  style={{ fontFamily: opt.cssFamily }}
                >
                  بِسْمِ
                </span>
                <span className="font-display mt-0.5 text-[11px] font-bold leading-tight">
                  {opt.id === 'scheherazade'
                    ? 'Scheherazade'
                    : opt.id === 'madinah'
                    ? 'Madinah'
                    : opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  return (
    <>
      <header className="no-print sticky top-0 z-40 bg-white shadow-[0_6px_22px_-12px_rgba(19,150,114,0.22)]">
        <div className="mx-auto flex h-[62px] max-w-6xl items-center justify-between gap-2 px-3 sm:h-[76px] sm:gap-8 sm:px-8">
          {/* Zone 1: Official Rangkai Ayat Ceria Header Logo */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Rangkai Ayat Ceria — Beranda"
            className="group flex min-w-0 shrink-0 cursor-pointer items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-brand"
          >
            <span className="relative block h-10 aspect-[1424/438] overflow-hidden transition-transform duration-200 group-hover:scale-[1.03] sm:h-[54px]">
              <img
                src="/assets/aistudio/Rangkai_Ayat_Ceria_App_Branding_caf77c82.png"
                alt="Rangkai Ayat Ceria"
                className="pointer-events-none absolute left-[-4.78%] top-[-59.36%] h-auto w-[107.87%] max-w-none select-none mix-blend-multiply"
                draggable={false}
              />
            </span>
          </button>

          {/* Zone 2: Playful Tactile Nav Bar (Desktop only — phone uses bottom bar) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1.5 rounded-2xl border-2 border-line bg-canvas p-1.5 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`font-display inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-brand ${
                    active
                      ? `${item.activeBg} ${item.activeShadow} -translate-y-[1px]`
                      : 'text-ink-muted hover:bg-white hover:text-ink'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : item.iconTint}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Install PWA + Demo Status + Profile Button */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() =>
                isPremium
                  ? onNavigate('progress')
                  : onRequestUnlock('Buka Paket Lengkap untuk menikmati 114 surah & semua permainan!')
              }
              aria-label={isPremium ? 'Paket Lengkap' : 'Mode Demo'}
              className={`font-display inline-flex h-9 w-9 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 text-xs font-bold transition-all sm:h-10 sm:w-auto sm:rounded-2xl sm:px-3 ${
                isPremium
                  ? 'border-[#b4e2cf] bg-emerald-tint text-emerald-brand hover:bg-[#d8f3e8]'
                  : 'border-[#ebd088] bg-brass-soft text-brass-deep shadow-[0_2px_0_#e6d08e] hover:bg-[#ffecb8]'
              }`}
            >
              {isPremium ? (
                <>
                  <Crown className="h-4 w-4 text-brass" />
                  <span className="hidden sm:inline">Lengkap</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-brass" />
                  <span className="hidden sm:inline">Demo</span>
                </>
              )}
            </button>

            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-label="Pilih profil dan font Arab"
                className="toy-btn-white font-display flex h-9 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl border-2 border-line-strong bg-white pl-1 pr-1.5 text-sm font-bold text-ink hover:border-emerald-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-brand sm:h-10 sm:gap-2 sm:rounded-2xl sm:pl-1.5 sm:pr-3"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold sm:h-7 sm:w-7 sm:rounded-xl ${activeAvatarStyle}`}
                >
                  {activeProfile.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-[96px] truncate sm:inline">
                  {activeProfile.name}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-subtle transition-transform duration-150 sm:h-4 sm:w-4 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Desktop Solid Opaque Popover Dropdown */}
              {menuOpen && (
                <div className="hidden md:block absolute right-0 top-full z-[90] mt-3 w-80 rounded-3xl border-2 border-line-strong bg-white p-4 shadow-[0_18px_44px_-8px_rgba(31,51,44,0.22)]">
                  {profilePanelContent}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Playful pastel bottom accent strip */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-emerald-brand via-brass to-sky-brand opacity-80"
        />
      </header>

      {/* Mobile Solid Opaque Bottom Sheet Modal (Zero bleed-through from header/content) */}
      {menuOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center md:hidden">
          <div
            aria-hidden="true"
            onClick={closeMenu}
            className="absolute inset-0 bg-[#182923]/45"
          />
          <div
            ref={mobileSheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu profil dan font Arab"
            className="animate-card-pop relative z-10 w-full max-w-lg rounded-t-[2rem] border-t-2 border-line-strong bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-14px_40px_rgba(31,51,44,0.22)]"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line-strong"
            />
            {profilePanelContent}
          </div>
        </div>
      )}

      {/* Mobile Quick Menu Bottom Sheet — Kid-Friendly Tactile Game Cards */}
      {navMenuOpen && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setNavMenuOpen(false)}
            className="absolute inset-0 bg-[#182923]/50"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu permainan"
            className="animate-card-pop relative z-10 max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-[2.25rem] border-t-4 border-emerald-brand/30 bg-[#fffdf7] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-18px_48px_rgba(24,41,35,0.28)]"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-[#d8d1bf]"
            />

            <div className="mb-3.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#f2d381] bg-[#fff5d6] text-brass-deep shadow-[0_3px_0_#e5cf8e]"
                >
                  <Gamepad2 className="h-5 w-5" strokeWidth={2.5} />
                </span>
                <div>
                  <p className="font-display text-base font-extrabold leading-tight text-ink">
                    Pilih Kartu Main
                  </p>
                  <p className="text-[11px] font-semibold text-ink-muted">
                    Ketuk salah satu kartu untuk mulai bermain
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNavMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-line-strong bg-white text-ink-muted shadow-[0_2px_0_#ded7c5] active:translate-y-[1px] active:shadow-none"
              >
                <X className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Susun Kata',
                  desc: 'Rangkai kata ayat',
                  Icon: Puzzle,
                  cardClass:
                    'bg-[#e9fbf3] border-[#6fd3ac] text-[#0d6f54] shadow-[0_4px_0_#72cda9]',
                  badgeClass:
                    'bg-emerald-brand text-white shadow-[0_3px_0_var(--color-emerald-brand-deep)]',
                  decoFill: '#9ce6c8',
                  unlocked: true,
                  action: () =>
                    onStartSusun ? onStartSusun(lastSurah, 'kata', 2) : onNavigate('susun-ayat'),
                },
                {
                  label: 'Rangkai Arti',
                  desc: 'Cari arti yang pas',
                  Icon: BookOpenText,
                  cardClass:
                    'bg-[#fff7df] border-[#f0c75a] text-[#8f5e06] shadow-[0_4px_0_#e4b946]',
                  badgeClass:
                    'bg-brass text-white shadow-[0_3px_0_var(--color-brass-deep)]',
                  decoFill: '#fae094',
                  unlocked: true,
                  action: () =>
                    onStartArti ? onStartArti(lastSurah, 2) : onNavigate('tebak-arti'),
                },
                {
                  label: 'Sambung Ayat',
                  desc: 'Lanjutkan ayatnya',
                  Icon: Link2,
                  cardClass:
                    'bg-[#fff0ee] border-[#f29f96] text-[#a33b32] shadow-[0_4px_0_#e58c82]',
                  badgeClass: 'bg-coral text-white shadow-[0_3px_0_#bd4f46]',
                  decoFill: '#f9c8c2',
                  unlocked: isSubModeUnlocked('lanjutan', isPremium),
                  action: () =>
                    isSubModeUnlocked('lanjutan', isPremium)
                      ? onStartSusun?.(lastSurah, 'lanjutan', 2)
                      : onRequestUnlock('Permainan Sambung Ayat tersedia di Paket Lengkap.'),
                },
                {
                  label: 'Lengkapi Kata',
                  desc: 'Cari kata yang pas',
                  Icon: HelpCircle,
                  cardClass:
                    'bg-[#f4f0ff] border-[#b7a5ee] text-[#4c389e] shadow-[0_4px_0_#9f8be0]',
                  badgeClass: 'bg-[#735ed1] text-white shadow-[0_3px_0_#5341a8]',
                  decoFill: '#d8cef9',
                  unlocked: isSubModeUnlocked('hilang', isPremium),
                  action: () =>
                    isSubModeUnlocked('hilang', isPremium)
                      ? onStartSusun?.(lastSurah, 'hilang', 2)
                      : onRequestUnlock('Permainan Lengkapi Kata tersedia di Paket Lengkap.'),
                },
                {
                  label: 'Balik Kartu Ayat',
                  desc: 'Padukan ayat & arti',
                  Icon: LayoutGrid,
                  cardClass:
                    'bg-[#e8faf8] border-[#66d0c3] text-[#0c6b60] shadow-[0_4px_0_#59bdb1]',
                  badgeClass: 'bg-[#0f9b8a] text-white shadow-[0_3px_0_#0a7366]',
                  decoFill: '#a8e6de',
                  unlocked: isSubModeUnlocked('pasangan', isPremium),
                  action: () =>
                    isSubModeUnlocked('pasangan', isPremium)
                      ? onStartSusun?.(lastSurah, 'pasangan', 2)
                      : onRequestUnlock('Permainan Balik Kartu Ayat tersedia di Paket Lengkap.'),
                },
                {
                  label: 'Urutan Ayat',
                  desc: 'Urutkan dari awal',
                  Icon: ListOrdered,
                  cardClass:
                    'bg-[#ebf5ff] border-[#78bbf0] text-[#1a5f94] shadow-[0_4px_0_#65a8de]',
                  badgeClass:
                    'bg-sky-brand text-white shadow-[0_3px_0_var(--color-sky-deep)]',
                  decoFill: '#b5dcf9',
                  unlocked: isSubModeUnlocked('urutan', isPremium),
                  action: () =>
                    isSubModeUnlocked('urutan', isPremium)
                      ? onStartSusun?.(lastSurah, 'urutan', 2)
                      : onRequestUnlock('Permainan Urutan Ayat tersedia di Paket Lengkap.'),
                },
                {
                  label: 'Ayat Serupa',
                  desc: 'Bandingkan ayat',
                  Icon: Sparkles,
                  cardClass:
                    'bg-[#fff3e4] border-[#f0b26e] text-[#9b4e0d] shadow-[0_4px_0_#e09d55]',
                  badgeClass: 'bg-[#e68a27] text-white shadow-[0_3px_0_#b86714]',
                  decoFill: '#fad5ac',
                  unlocked: isSubModeUnlocked('mutasyabihat', isPremium),
                  action: () =>
                    isSubModeUnlocked('mutasyabihat', isPremium)
                      ? onStartSusun?.(94, 'mutasyabihat', 2)
                      : onRequestUnlock('Tantangan Ayat Serupa tersedia di Paket Lengkap.'),
                },
                {
                  label: 'Progresku',
                  desc: 'Bintang & pencapaian',
                  Icon: Trophy,
                  cardClass:
                    'bg-[#fdf6ea] border-[#d6c39c] text-[#5e4b2a] shadow-[0_4px_0_#c4ae84]',
                  badgeClass: 'bg-[#8f7141] text-white shadow-[0_3px_0_#69502a]',
                  decoFill: '#eadbc0',
                  unlocked: true,
                  action: () => onNavigate('progress'),
                },
              ].map((item) => {
                const Icon = item.Icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setNavMenuOpen(false);
                      item.action();
                    }}
                    className={`group relative flex min-h-[108px] cursor-pointer flex-col items-start justify-between overflow-hidden rounded-3xl border-2 p-3.5 text-left transition-transform duration-150 active:translate-y-[2px] active:scale-[0.98] ${item.cardClass}`}
                  >
                    {/* Subtle geometric Islamic 8-point star watermark (no living creatures) */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 48 48"
                      className="pointer-events-none absolute -bottom-3 -right-3 h-16 w-16 opacity-45"
                    >
                      <rect
                        x="10"
                        y="10"
                        width="28"
                        height="28"
                        rx="5"
                        fill={item.decoFill}
                      />
                      <rect
                        x="10"
                        y="10"
                        width="28"
                        height="28"
                        rx="5"
                        fill={item.decoFill}
                        transform="rotate(45 24 24)"
                      />
                    </svg>

                    {!item.unlocked && (
                      <span
                        aria-label="Terkunci"
                        className="absolute right-2.5 top-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-lg border border-[#ebd088] bg-white text-brass-deep"
                      >
                        <Lock className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                    )}

                    <span
                      className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-150 group-active:scale-95 ${item.badgeClass}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2.4} />
                    </span>

                    <div className="relative z-10 mt-2.5">
                      <p className="font-display text-[13.5px] font-extrabold leading-tight">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-[11px] font-semibold leading-tight opacity-80">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Player Profile Card */}
            <button
              type="button"
              onClick={() => {
                setNavMenuOpen(false);
                setMenuOpen(true);
              }}
              className="mt-3.5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-3xl border-2 border-line-strong bg-white px-3.5 py-3 text-left shadow-[0_4px_0_#ded7c5] transition-transform duration-150 active:translate-y-[2px]"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold shadow-[0_2px_0_rgba(0,0,0,0.14)] ${activeAvatarStyle}`}
                >
                  {activeProfile.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="font-display block truncate text-sm font-extrabold text-ink">
                    {activeProfile.name}
                  </span>
                  <span className="block truncate text-[11px] font-semibold text-ink-muted">
                    Ganti profil &amp; font Arab (
                    {ARABIC_FONT_OPTIONS.find(
                      (o) => o.id === (activeProfile.arabicFont || 'madinah')
                    )?.id === 'madinah'
                      ? 'Madinah'
                      : ARABIC_FONT_OPTIONS.find(
                          (o) => o.id === (activeProfile.arabicFont || 'madinah')
                        )?.label || 'Madinah'}
                    )
                  </span>
                </span>
              </span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-canvas text-ink-muted">
                <ChevronDown className="h-4 w-4 -rotate-90" strokeWidth={2.5} />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (thumb-friendly, keeps top header ultra-clean) */}
      <nav
        aria-label="Navigasi seluler"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-white px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(31,51,44,0.16)] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = route === item.id && !navMenuOpen;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setNavMenuOpen(false);
                  onNavigate(item.id);
                }}
                className={`font-display flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-all active:scale-95 ${
                  active
                    ? `${item.activeMobileBg} ${item.activeMobileText}`
                    : 'text-ink-subtle hover:text-ink'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? item.activeMobileText : 'text-ink-subtle'}`}
                  strokeWidth={active ? 2.5 : 2}
                />
                <span className={`text-[10.5px] leading-tight ${active ? 'font-bold' : 'font-semibold'}`}>
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setNavMenuOpen((prev) => !prev);
            }}
            aria-expanded={navMenuOpen}
            className={`font-display flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-all active:scale-95 ${
              navMenuOpen ? 'bg-emerald-tint text-emerald-brand' : 'text-ink-subtle hover:text-ink'
            }`}
          >
            <Menu
              className={`h-5 w-5 ${navMenuOpen ? 'text-emerald-brand' : 'text-ink-subtle'}`}
              strokeWidth={navMenuOpen ? 2.5 : 2}
            />
            <span className={`text-[10.5px] leading-tight ${navMenuOpen ? 'font-bold' : 'font-semibold'}`}>
              Menu
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
