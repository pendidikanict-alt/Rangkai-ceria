import type { PlayerProfile } from '../types';

export interface StoreSettings {
  checkoutUrl: string;
  whatsappNumber: string;
  promoPrice: string;
  normalPrice: string;
  tpqPrice: string;
  contactEmail: string;
  brandNote: string;
  updatedAt?: string;
}

export interface LicenseStatus {
  active: boolean;
  plan?: 'keluarga' | 'tpq';
  codeMasked?: string;
  buyerName?: string;
  institutionName?: string;
  expiresAt?: string | null;
  maxDevices?: number;
  lastSyncAt?: string | null;
}

export interface AdminLicenseRecord {
  code: string;
  plan: 'keluarga' | 'tpq';
  buyerName: string;
  institutionName: string;
  buyerNote: string;
  maxDevices: number;
  status: 'active' | 'revoked';
  expiresAt: string | null;
  createdAt: string;
  deviceCount: number;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  checkoutUrl: '',
  whatsappNumber: '',
  promoPrice: 'Rp69.000',
  normalPrice: 'Rp149.000',
  tpqPrice: 'Rp349.000/tahun',
  contactEmail: '',
  brandNote: 'Acuan Mushaf Uthmani (KFGQPC Madinah) & Terjemahan Bahasa Indonesia Kemenag RI',
};

const DEVICE_ID_KEY = 'rac_device_id_v1';

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,80}$/.test(existing)) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const next = `dev_${rand}`.slice(0, 64);
    localStorage.setItem(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return `dev_${Date.now()}`;
  }
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Perangkat';
  const ua = navigator.userAgent;
  if (/iPad/i.test(ua)) return 'iPad';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
  return 'Browser';
}

export function safeExternalUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildWhatsappUrl(whatsappNumber: string | undefined, message: string): string | null {
  const digits = (whatsappNumber || '').replace(/[^0-9]/g, '');
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  adminToken?: string
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (adminToken) {
    headers.set('Authorization', `Bearer ${adminToken}`);
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === 'string' ? data.error : `Permintaan gagal (${res.status})`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function fetchStoreSettings(): Promise<StoreSettings> {
  return apiFetch<StoreSettings>('/api/settings');
}

export function fetchLicenseStatus(): Promise<LicenseStatus> {
  return apiFetch<LicenseStatus>('/api/license/status');
}

export function activateLicense(code: string): Promise<
  LicenseStatus & { cloudBackup?: { activeProfileId?: string; profiles?: PlayerProfile[] } | null }
> {
  return apiFetch('/api/license/activate', {
    method: 'POST',
    body: JSON.stringify({
      code,
      deviceId: getOrCreateDeviceId(),
      deviceLabel: detectDeviceLabel(),
    }),
  });
}

export function deactivateLicense(): Promise<{ active: boolean }> {
  return apiFetch('/api/license/deactivate', { method: 'POST' });
}

export function saveCloudSync(payload: {
  activeProfileId: string;
  profiles: PlayerProfile[];
}): Promise<{ ok: boolean; updatedAt: string }> {
  return apiFetch('/api/sync/save', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loadCloudSync(): Promise<{
  hasBackup: boolean;
  payload: { activeProfileId?: string; profiles?: PlayerProfile[] } | null;
  updatedAt: string | null;
}> {
  return apiFetch('/api/sync/load');
}

export function fetchAdminStatus(): Promise<{ configured: boolean; source: 'env' | 'db' | 'none' }> {
  return apiFetch('/api/admin/status');
}

export function setupAdminPassword(password: string): Promise<{ token: string }> {
  return apiFetch('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function loginAdmin(password: string): Promise<{ token: string }> {
  return apiFetch('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function changeAdminPassword(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; token: string }> {
  return apiFetch(
    '/api/admin/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    },
    token
  );
}

export function fetchAdminLicenses(token: string): Promise<{ licenses: AdminLicenseRecord[] }> {
  return apiFetch('/api/admin/licenses', {}, token);
}

export function createAdminLicenses(
  token: string,
  input: {
    plan: 'keluarga' | 'tpq';
    quantity: number;
    maxDevices: number;
    buyerName?: string;
    institutionName?: string;
    buyerNote?: string;
    expiresAt?: string;
    customCode?: string;
  }
): Promise<{ created: string[] }> {
  return apiFetch(
    '/api/admin/licenses',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export function updateAdminLicense(
  token: string,
  code: string,
  patch: { status?: 'active' | 'revoked'; maxDevices?: number; resetDevices?: boolean }
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/admin/licenses/${encodeURIComponent(code)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
    token
  );
}

export function saveAdminSettings(token: string, settings: StoreSettings): Promise<StoreSettings> {
  return apiFetch(
    '/api/admin/settings',
    {
      method: 'PUT',
      body: JSON.stringify(settings),
    },
    token
  );
}
