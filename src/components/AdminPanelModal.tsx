import { useCallback, useEffect, useState } from 'react';
import {
  X,
  KeyRound,
  Plus,
  Copy,
  Check,
  ShieldCheck,
  Store,
  Loader2,
  AlertCircle,
  Ban,
  RotateCcw,
  RefreshCw,
  LogOut,
  MessageCircle,
  Smartphone,
  Lock,
} from 'lucide-react';
import {
  changeAdminPassword,
  createAdminLicenses,
  fetchAdminLicenses,
  fetchAdminStatus,
  loginAdmin,
  saveAdminSettings,
  setupAdminPassword,
  updateAdminLicense,
  type AdminLicenseRecord,
  type StoreSettings,
} from '../utils/api';

interface AdminPanelModalProps {
  open: boolean;
  storeSettings: StoreSettings;
  onClose: () => void;
  onSettingsUpdated: (settings: StoreSettings) => void;
}

export default function AdminPanelModal({
  open,
  storeSettings,
  onClose,
  onSettingsUpdated,
}: AdminPanelModalProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authSource, setAuthSource] = useState<'env' | 'db' | 'none'>('none');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<'licenses' | 'settings' | 'security'>('licenses');
  const [licenses, setLicenses] = useState<AdminLicenseRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Create license form
  const [plan, setPlan] = useState<'keluarga' | 'tpq'>('keluarga');
  const [quantity, setQuantity] = useState(1);
  const [maxDevices, setMaxDevices] = useState(3);
  const [buyerName, setBuyerName] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [newlyCreated, setNewlyCreated] = useState<string[]>([]);

  // Store settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(storeSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Change admin password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const loadLicenses = useCallback(async (token: string) => {
    setLoadingList(true);
    setActionErr(null);
    try {
      const res = await fetchAdminLicenses(token);
      setLicenses(res.licenses);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal memuat daftar kode.');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setSettingsDraft(storeSettings);
    setAuthError(null);
    setActionMsg(null);
    setActionErr(null);
    fetchAdminStatus()
      .then((res) => {
        setConfigured(res.configured);
        setAuthSource(res.source);
      })
      .catch(() => {
        setConfigured(true);
      });
    if (adminToken) {
      loadLicenses(adminToken);
    }
  }, [open, adminToken, storeSettings, loadLicenses]);

  if (!open) return null;

  async function handleSetup(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setAuthError('Sandi admin minimal 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Konfirmasi sandi tidak cocok.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await setupAdminPassword(password);
      setAdminToken(res.token);
      setConfigured(true);
      setAuthSource('db');
      setPassword('');
      setConfirmPassword('');
      await loadLicenses(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengatur sandi admin.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await loginAdmin(password);
      setAdminToken(res.token);
      setPassword('');
      await loadLicenses(res.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sandi tidak sesuai.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCreateLicenses(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setCreating(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await createAdminLicenses(adminToken, {
        plan,
        quantity,
        maxDevices,
        buyerName,
        institutionName: plan === 'tpq' ? institutionName : '',
        buyerNote,
        expiresAt: expiresAt || undefined,
        customCode: quantity === 1 ? customCode : undefined,
      });
      setNewlyCreated(res.created);
      setActionMsg(`${res.created.length} kode lisensi berhasil dibuat!`);
      setCustomCode('');
      setBuyerName('');
      setBuyerNote('');
      if (plan === 'tpq') setInstitutionName('');
      await loadLicenses(adminToken);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal membuat kode lisensi.');
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleStatus(item: AdminLicenseRecord) {
    if (!adminToken) return;
    const nextStatus = item.status === 'active' ? 'revoked' : 'active';
    try {
      await updateAdminLicense(adminToken, item.code, { status: nextStatus });
      await loadLicenses(adminToken);
      setActionMsg(
        nextStatus === 'active'
          ? `Kode ${item.code} diaktifkan kembali.`
          : `Kode ${item.code} dinonaktifkan.`
      );
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal mengubah status.');
    }
  }

  async function handleResetDevices(item: AdminLicenseRecord) {
    if (!adminToken) return;
    try {
      await updateAdminLicense(adminToken, item.code, { resetDevices: true });
      await loadLicenses(adminToken);
      setActionMsg(`Perangkat terikat untuk ${item.code} telah direset.`);
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal mereset perangkat.');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSettings(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const saved = await saveAdminSettings(adminToken, settingsDraft);
      onSettingsUpdated(saved);
      setSettingsDraft(saved);
      setActionMsg('Pengaturan toko berhasil disimpan!');
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!adminToken) return;
    if (!currentPassword) {
      setActionErr('Masukkan sandi saat ini.');
      return;
    }
    if (newPassword.length < 8) {
      setActionErr('Sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setActionErr('Konfirmasi sandi baru tidak cocok.');
      return;
    }
    setChangingPassword(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await changeAdminPassword(adminToken, currentPassword, newPassword);
      setAdminToken(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setActionMsg('Sandi admin berhasil diperbarui. Sesi lama otomatis ditutup.');
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Gagal mengganti sandi admin.');
    } finally {
      setChangingPassword(false);
    }
  }

  function copyText(key: string, text: string) {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  }

  function buildDeliveryMessage(code: string, itemPlan: string, inst?: string) {
    const label = itemPlan === 'tpq' ? 'Paket TPQ / Sekolah' : 'Paket Keluarga';
    const instLine = inst ? `\nLembaga: ${inst}` : '';
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    return `Assalamu’alaikum warahmatullahi wabarakatuh.\n\nTerima kasih sudah memesan *Rangkai Ayat Ceria* (${label})!${instLine}\n\nKode Aktivasi Anda:\n*${code}*\n\nCara aktifkan:\n1. Buka ${appUrl}\n2. Ketuk tombol Demo / gembok → jawab soal orang tua\n3. Masukkan kode di atas lalu tekan Aktifkan\n\nSemoga berkah & memudahkan murojaah bersama ananda.`;
  }

  const filtered = licenses.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.code.toLowerCase().includes(q) ||
      l.buyerName.toLowerCase().includes(q) ||
      l.institutionName.toLowerCase().includes(q) ||
      l.buyerNote.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/50 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="animate-card-pop relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-line-strong bg-surface shadow-[0_14px_0_rgba(31,51,44,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-line bg-canvas px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-brand text-white shadow-[0_3px_0_var(--color-emerald-brand-deep)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-title text-xl leading-tight text-ink">
                Panel Admin Penjualan
              </h2>
              <p className="text-xs text-ink-muted">
                Kelola kode lisensi Cloudflare D1, batas perangkat &amp; pengaturan toko
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setLicenses([]);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setTab('licenses');
                }}
                className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel admin"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-line-strong bg-surface text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="play-scroll min-h-0 flex-1 overflow-y-auto p-5">
          {!adminToken ? (
            <div className="mx-auto max-w-md py-6">
              {configured === null ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-muted">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-brand" />
                  <span>Memeriksa status admin...</span>
                </div>
              ) : !configured ? (
                <form onSubmit={handleSetup} className="space-y-4 rounded-3xl border-2 border-[#cbe5da] bg-emerald-tint/45 p-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">
                      Atur Sandi Admin Pertama Kali
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                      Belum ada sandi admin tersimpan. Buat sandi kuat sekarang (minimal 8 karakter).
                      Untuk produksi Cloudflare, Anda juga bisa mengaturnya lewat secret{' '}
                      <code className="rounded bg-white px-1 py-0.5 text-[11px]">
                        ADMIN_PASSCODE
                      </code>
                      .
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Buat sandi admin (min. 8 karakter)"
                      autoFocus
                      className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                    />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi sandi admin"
                      className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                    />
                  </div>
                  {authError && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-err">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{authError}</span>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="toy-btn-primary font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-brand px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Simpan Sandi &amp; Masuk</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4 rounded-3xl border-2 border-line bg-canvas p-6">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">Masuk Admin</h3>
                    <p className="mt-1 text-xs text-ink-muted">
                      {authSource === 'env'
                        ? 'Sandi dikunci menggunakan secret server ADMIN_PASSCODE.'
                        : 'Masukkan sandi admin yang sudah Anda atur sebelumnya.'}
                    </p>
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Sandi admin..."
                    autoFocus
                    className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                  />
                  {authError && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-err">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{authError}</span>
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="toy-btn-primary font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-brand px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  >
                    {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Buka Panel Admin</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-2xl border-2 border-line bg-canvas p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('licenses');
                      setActionMsg(null);
                      setActionErr(null);
                    }}
                    className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      tab === 'licenses'
                        ? 'bg-emerald-brand text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Kode Lisensi ({licenses.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('settings');
                      setActionMsg(null);
                      setActionErr(null);
                    }}
                    className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      tab === 'settings'
                        ? 'bg-emerald-brand text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Store className="h-3.5 w-3.5" />
                    <span>Pengaturan Toko</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('security');
                      setActionMsg(null);
                      setActionErr(null);
                    }}
                    className={`font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      tab === 'security'
                        ? 'bg-emerald-brand text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Keamanan</span>
                  </button>
                </div>

                {tab === 'licenses' && (
                  <button
                    type="button"
                    onClick={() => loadLicenses(adminToken)}
                    className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                    <span>Muat Ulang</span>
                  </button>
                )}
              </div>

              {actionMsg && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-[#b4e2cf] bg-emerald-tint px-4 py-2.5 text-xs font-bold text-emerald-brand-deep">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{actionMsg}</span>
                </div>
              )}
              {actionErr && (
                <div className="flex items-center gap-2 rounded-2xl border-2 border-[#f0c0ba] bg-rose-soft px-4 py-2.5 text-xs font-bold text-rose-err">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{actionErr}</span>
                </div>
              )}

              {tab === 'licenses' ? (
                <div className="space-y-6">
                  {/* Generator Form */}
                  <form
                    onSubmit={handleCreateLicenses}
                    className="space-y-3 rounded-3xl border-2 border-[#cbe5da] bg-emerald-tint/35 p-4"
                  >
                    <p className="font-display flex items-center gap-1.5 text-sm font-bold text-ink">
                      <Plus className="h-4 w-4 text-emerald-brand" />
                      <span>Buat Kode Lisensi Baru</span>
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-ink-muted">Paket</span>
                        <select
                          value={plan}
                          onChange={(e) => {
                            const next = e.target.value === 'tpq' ? 'tpq' : 'keluarga';
                            setPlan(next);
                            setMaxDevices(next === 'tpq' ? 10 : 3);
                          }}
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-brand focus:outline-none"
                        >
                          <option value="keluarga">Keluarga (Personal)</option>
                          <option value="tpq">TPQ / Sekolah</option>
                        </select>
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-ink-muted">Jumlah Kode</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-ink-muted">Maks. Perangkat</span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={maxDevices}
                          onChange={(e) => setMaxDevices(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11px] font-bold text-ink-muted">Kedaluwarsa (opsional)</span>
                        <input
                          type="date"
                          value={expiresAt}
                          onChange={(e) => setExpiresAt(e.target.value)}
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Nama pembeli (opsional)"
                        className="rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                      {plan === 'tpq' ? (
                        <input
                          type="text"
                          value={institutionName}
                          onChange={(e) => setInstitutionName(e.target.value)}
                          placeholder="Nama TPQ / Sekolah (tampil di sertifikat)"
                          className="rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      ) : (
                        <input
                          type="text"
                          value={buyerNote}
                          onChange={(e) => setBuyerNote(e.target.value)}
                          placeholder="Catatan / No. pesanan (opsional)"
                          className="rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      )}
                      {quantity === 1 ? (
                        <input
                          type="text"
                          value={customCode}
                          onChange={(e) => setCustomCode(e.target.value)}
                          placeholder="Kode kustom (kosongkan = acak)"
                          className="rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs uppercase text-ink placeholder:normal-case focus:border-emerald-brand focus:outline-none"
                        />
                      ) : (
                        <input
                          type="text"
                          value={buyerNote}
                          onChange={(e) => setBuyerNote(e.target.value)}
                          placeholder="Catatan batch (opsional)"
                          className="rounded-xl border-2 border-line-strong bg-surface px-3 py-2 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={creating}
                      className="toy-btn-primary font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-brand px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
                    >
                      {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                      <span>{quantity > 1 ? `Buat ${quantity} Kode Unik` : 'Buat Kode Lisensi'}</span>
                    </button>

                    {newlyCreated.length > 0 && (
                      <div className="rounded-2xl border-2 border-[#ebd088] bg-brass-soft/65 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-brass-deep">
                            Kode baru ({newlyCreated.length})
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('batch', newlyCreated.join('\n'))}
                            className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-brand"
                          >
                            {copiedKey === 'batch' ? 'Tersalin!' : 'Salin Semua'}
                          </button>
                        </div>
                        <p className="font-mono text-xs break-all text-ink">
                          {newlyCreated.join(', ')}
                        </p>
                      </div>
                    )}
                  </form>

                  {/* Search & List */}
                  <div className="space-y-3">
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari kode, nama pembeli, atau nama TPQ..."
                      className="w-full rounded-2xl border-2 border-line bg-canvas px-4 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                    />

                    <div className="overflow-x-auto rounded-2xl border-2 border-line">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b-2 border-line bg-canvas font-bold text-ink-muted">
                          <tr>
                            <th className="px-3.5 py-3">Kode</th>
                            <th className="px-3.5 py-3">Paket &amp; Pembeli</th>
                            <th className="px-3.5 py-3">Perangkat</th>
                            <th className="px-3.5 py-3">Status</th>
                            <th className="px-3.5 py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line bg-surface">
                          {filtered.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-8 text-center text-ink-subtle">
                                Belum ada kode lisensi yang cocok.
                              </td>
                            </tr>
                          ) : (
                            filtered.map((item) => (
                              <tr key={item.code} className="hover:bg-canvas/60">
                                <td className="px-3.5 py-3 font-mono font-bold text-ink whitespace-nowrap">
                                  {item.code}
                                </td>
                                <td className="px-3.5 py-3">
                                  <p className="font-bold text-ink">
                                    {item.plan === 'tpq' ? 'TPQ / Sekolah' : 'Keluarga'}
                                    {item.buyerName ? ` · ${item.buyerName}` : ''}
                                  </p>
                                  {item.institutionName && (
                                    <p className="text-[11px] font-semibold text-emerald-brand">
                                      {item.institutionName}
                                    </p>
                                  )}
                                  {item.buyerNote && (
                                    <p className="text-[11px] text-ink-subtle">{item.buyerNote}</p>
                                  )}
                                </td>
                                <td className="px-3.5 py-3 tabular-nums whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                                    <Smartphone className="h-3.5 w-3.5 text-ink-subtle" />
                                    {item.deviceCount}/{item.maxDevices}
                                  </span>
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap">
                                  <span
                                    className={`font-bold ${
                                      item.status === 'active'
                                        ? 'text-emerald-brand'
                                        : 'text-rose-err'
                                    }`}
                                  >
                                    {item.status === 'active' ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                  {item.expiresAt && (
                                    <p className="text-[10px] text-ink-subtle">
                                      s/d{' '}
                                      {new Date(item.expiresAt).toLocaleDateString('id-ID')}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3.5 py-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => copyText(`c-${item.code}`, item.code)}
                                      title="Salin kode"
                                      className="cursor-pointer rounded-lg border border-line bg-canvas p-1.5 text-ink-muted hover:text-emerald-brand"
                                    >
                                      {copiedKey === `c-${item.code}` ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-brand" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyText(
                                          `w-${item.code}`,
                                          buildDeliveryMessage(
                                            item.code,
                                            item.plan,
                                            item.institutionName
                                          )
                                        )
                                      }
                                      title="Salin pesan kirim WhatsApp"
                                      className="cursor-pointer rounded-lg border border-[#b4e2cf] bg-emerald-tint p-1.5 text-emerald-brand hover:bg-[#d8f3e8]"
                                    >
                                      {copiedKey === `w-${item.code}` ? (
                                        <Check className="h-3.5 w-3.5" />
                                      ) : (
                                        <MessageCircle className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                    {item.deviceCount > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => handleResetDevices(item)}
                                        title="Reset perangkat terikat"
                                        className="cursor-pointer rounded-lg border border-line bg-canvas p-1.5 text-ink-muted hover:text-sky-brand"
                                      >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleToggleStatus(item)}
                                      title={item.status === 'active' ? 'Nonaktifkan kode' : 'Aktifkan kembali'}
                                      className={`cursor-pointer rounded-lg border p-1.5 ${
                                        item.status === 'active'
                                          ? 'border-[#f0c0ba] bg-rose-soft text-rose-err'
                                          : 'border-[#b4e2cf] bg-emerald-tint text-emerald-brand'
                                      }`}
                                    >
                                      {item.status === 'active' ? (
                                        <Ban className="h-3.5 w-3.5" />
                                      ) : (
                                        <Check className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : tab === 'settings' ? (
                <form onSubmit={handleSaveSettings} className="space-y-4 rounded-3xl border-2 border-line bg-canvas p-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-ink">
                        Link Checkout (Mayar / Lynk.id / Scalev)
                      </span>
                      <input
                        type="url"
                        value={settingsDraft.checkoutUrl}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, checkoutUrl: e.target.value }))
                        }
                        placeholder="https://mayar.to/..."
                        className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-ink">
                        Nomor WhatsApp CS (format 628...)
                      </span>
                      <input
                        type="text"
                        value={settingsDraft.whatsappNumber}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, whatsappNumber: e.target.value }))
                        }
                        placeholder="6281234567890"
                        className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-ink">Harga Promo Keluarga</span>
                      <input
                        type="text"
                        value={settingsDraft.promoPrice}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, promoPrice: e.target.value }))
                        }
                        placeholder="Rp69.000"
                        className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-ink">Harga Normal (coret)</span>
                      <input
                        type="text"
                        value={settingsDraft.normalPrice}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, normalPrice: e.target.value }))
                        }
                        placeholder="Rp149.000"
                        className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-ink">Harga Paket TPQ / Sekolah</span>
                      <input
                        type="text"
                        value={settingsDraft.tpqPrice}
                        onChange={(e) =>
                          setSettingsDraft((s) => ({ ...s, tpqPrice: e.target.value }))
                        }
                        placeholder="Rp349.000/tahun"
                        className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-ink">Email Kontak CS (opsional)</span>
                    <input
                      type="email"
                      value={settingsDraft.contactEmail}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, contactEmail: e.target.value }))
                      }
                      placeholder="cs@domainanda.com"
                      className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-ink">Catatan Sumber Mushaf &amp; Terjemahan</span>
                    <input
                      type="text"
                      value={settingsDraft.brandNote}
                      onChange={(e) =>
                        setSettingsDraft((s) => ({ ...s, brandNote: e.target.value }))
                      }
                      className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-emerald-brand focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="toy-btn-primary font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-brand px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                  >
                    {savingSettings && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Simpan Pengaturan Toko</span>
                  </button>
                </form>
              ) : (
                <div className="max-w-lg space-y-4">
                  {authSource === 'env' ? (
                    <div className="space-y-2 rounded-3xl border-2 border-[#ebd088] bg-brass-soft/55 p-5">
                      <h3 className="font-display flex items-center gap-2 text-base font-bold text-ink">
                        <Lock className="h-4 w-4 text-brass-deep" />
                        <span>Sandi Dikelola Lewat Secret Server</span>
                      </h3>
                      <p className="text-xs leading-relaxed text-ink-muted">
                        Saat ini sandi admin dikunci oleh environment variable{' '}
                        <code className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                          ADMIN_PASSCODE
                        </code>
                        . Untuk menggantinya, buka dashboard{' '}
                        <strong className="text-ink">
                          Cloudflare Pages → Settings → Environment variables
                        </strong>
                        , perbarui nilai <code className="text-[11px]">ADMIN_PASSCODE</code>, lalu
                        simpan dan deploy ulang.
                      </p>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleChangePassword}
                      className="space-y-4 rounded-3xl border-2 border-line bg-canvas p-5"
                    >
                      <div>
                        <h3 className="font-display flex items-center gap-2 text-base font-bold text-ink">
                          <Lock className="h-4 w-4 text-emerald-brand" />
                          <span>Ganti Sandi Admin</span>
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                          Masukkan sandi lama untuk menyimpan sandi baru. Sesi admin lain yang masih
                          terbuka akan otomatis diminta masuk ulang.
                        </p>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-ink">Sandi Saat Ini</span>
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                          placeholder="Masukkan sandi saat ini"
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-ink">Sandi Baru</span>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Minimal 8 karakter"
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-ink">Konfirmasi Sandi Baru</span>
                        <input
                          type="password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Ulangi sandi baru"
                          className="w-full rounded-xl border-2 border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-emerald-brand focus:outline-none"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={changingPassword}
                        className="toy-btn-primary font-display inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-emerald-brand px-6 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                      >
                        {changingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>Simpan Sandi Baru</span>
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
