// Cloudflare Pages Functions backend: /api/*
// Uses Cloudflare D1 (binding: DB) and Web Crypto API (zero Node-only imports).

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Env {
  DB: D1Database;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

interface EventContext {
  request: Request;
  env: Env;
  params: { path?: string[] };
}

interface LicenseRow {
  code: string;
  plan: string;
  buyer_name: string;
  institution_name: string;
  buyer_note: string;
  max_devices: number;
  status: string;
  expires_at: string | null;
  created_at: string;
  device_count?: number;
}

interface SettingsRow {
  checkout_url: string;
  whatsapp_number: string;
  promo_price: string;
  normal_price: string;
  tpq_price: string;
  contact_email: string;
  brand_note: string;
  updated_at: string;
}

const LICENSE_COOKIE_NAME = 'rac_license';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_REGEX = /^[A-Z0-9-]{4,40}$/;
const DEVICE_REGEX = /^[A-Za-z0-9_-]{8,80}$/;
const MAX_SYNC_BYTES = 524288; // 512 KB

let ephemeralSecret: Uint8Array | null = null;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSessionSecretBytes(env: Env): Uint8Array {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16) {
    return textEncoder.encode(env.SESSION_SECRET.trim());
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.getRandomValues(new Uint8Array(32));
  }
  return ephemeralSecret;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function sha256(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(textEncoder.encode(input)));
  return new Uint8Array(digest);
}

async function pbkdf2Hash(password: string, salt: Uint8Array): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(textEncoder.encode(password)),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

async function signToken(payload: Record<string, unknown>, env: Env): Promise<string> {
  const secret = getSessionSecretBytes(env);
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const encoded = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', key, toArrayBuffer(textEncoder.encode(encoded)));
  return `${encoded}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(
  token: string,
  env: Env
): Promise<Record<string, unknown> | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sigB64] = parts;
  const sigBytes = base64UrlToBytes(sigB64);
  if (!sigBytes) return null;
  const secret = getSessionSecretBytes(env);
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const ok = await crypto.subtle.verify(
    'HMAC',
    key,
    toArrayBuffer(sigBytes),
    toArrayBuffer(textEncoder.encode(encoded))
  );
  if (!ok) return null;
  const rawPayload = base64UrlToBytes(encoded);
  if (!rawPayload) return null;
  try {
    const parsed = JSON.parse(textDecoder.decode(rawPayload)) as Record<string, unknown>;
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(header: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function buildLicenseCookie(token: string, maxAgeSeconds = 31536000): string {
  return `${LICENSE_COOKIE_NAME}=${encodeURIComponent(
    token
  )}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSeconds}`;
}

function clearLicenseCookie(): string {
  return `${LICENSE_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`;
}

function checkCsrf(request: Request): boolean {
  const origin = request.headers.get('Origin');
  const fwdHost = request.headers.get('X-Forwarded-Host') || request.headers.get('Host') || '';
  if (origin && fwdHost) {
    try {
      if (new URL(origin).host !== fwdHost) return false;
    } catch {
      return false;
    }
  }
  if (request.headers.get('X-Requested-With') === 'XMLHttpRequest') return true;
  return Boolean(origin && fwdHost);
}

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function generateLicenseCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let chars = '';
  for (let i = 0; i < 12; i++) {
    chars += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `RAC-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

function normalizeCode(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

function sanitizeHttpUrl(input: unknown): string {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return '';
  } catch {
    return '';
  }
}

function sanitizeWhatsapp(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[^0-9]/g, '').slice(0, 20);
}

function maskCode(code: string): string {
  if (code.length <= 8) return code;
  return `${code.slice(0, 8)}••••${code.slice(-4)}`;
}

function isExpired(expiresAt: string | null): boolean {
  if (!expiresAt) return false;
  const ts = Date.parse(expiresAt);
  return !Number.isNaN(ts) && ts < Date.now();
}

function formatSettings(row: SettingsRow | null) {
  return {
    checkoutUrl: row?.checkout_url || '',
    whatsappNumber: row?.whatsapp_number || '',
    promoPrice: row?.promo_price || 'Rp69.000',
    normalPrice: row?.normal_price || 'Rp149.000',
    tpqPrice: row?.tpq_price || 'Rp349.000/tahun',
    contactEmail: row?.contact_email || '',
    brandNote:
      row?.brand_note ||
      'Acuan Mushaf Uthmani (KFGQPC Madinah) & Terjemahan Bahasa Indonesia Kemenag RI',
    updatedAt: row?.updated_at || new Date().toISOString(),
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function issueAdminToken(env: Env, credVersion?: string): Promise<string> {
  const payload: Record<string, unknown> = {
    typ: 'admin',
    iat: Date.now(),
    exp: Date.now() + 12 * 3600 * 1000,
  };
  if (credVersion) payload.ver = credVersion;
  return signToken(payload, env);
}

async function requireAdmin(request: Request, env: Env): Promise<boolean> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const payload = await verifyToken(token, env);
  if (!payload || payload.typ !== 'admin') return false;
  const hasEnvPass = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0);
  if (!hasEnvPass) {
    const cred = await env.DB.prepare('SELECT created_at FROM admin_credentials WHERE id = 1').first<{
      created_at: string;
    }>();
    if (!cred) return false;
    // Invalidate tokens minted before the most recent password change.
    if (typeof payload.ver !== 'string' || payload.ver !== cred.created_at) {
      return false;
    }
  }
  return true;
}

async function getVerifiedLicenseSession(
  request: Request,
  env: Env
): Promise<{ row: LicenseRow; deviceId: string } | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[LICENSE_COOKIE_NAME];
  if (!token) return null;
  const payload = await verifyToken(token, env);
  if (!payload || payload.typ !== 'lic') return null;
  const code = normalizeCode(payload.code);
  const deviceId = typeof payload.deviceId === 'string' ? payload.deviceId : '';
  if (!CODE_REGEX.test(code) || !DEVICE_REGEX.test(deviceId)) return null;

  const row = await env.DB.prepare(
    'SELECT code, plan, buyer_name, institution_name, buyer_note, max_devices, status, expires_at, created_at FROM licenses WHERE code = ?'
  )
    .bind(code)
    .first<LicenseRow>();

  if (!row || row.status !== 'active' || isExpired(row.expires_at)) return null;

  const dev = await env.DB.prepare(
    'SELECT id FROM license_devices WHERE code = ? AND device_id = ?'
  )
    .bind(code, deviceId)
    .first();

  if (!dev) return null;
  return { row, deviceId };
}

export async function onRequest(context: EventContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const subPath = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');

  if (!env.DB) {
    return json({ error: 'Database Cloudflare D1 (binding DB) belum dikonfigurasi.' }, 503);
  }

  try {
    // Public store settings
    if (subPath === 'settings' && method === 'GET') {
      const row = await env.DB.prepare(
        'SELECT checkout_url, whatsapp_number, promo_price, normal_price, tpq_price, contact_email, brand_note, updated_at FROM store_settings WHERE id = 1'
      ).first<SettingsRow>();
      return json(formatSettings(row));
    }

    // Check license status via HttpOnly cookie
    if (subPath === 'license/status' && method === 'GET') {
      const session = await getVerifiedLicenseSession(request, env);
      if (!session) {
        return json({ active: false });
      }
      const { row } = session;
      const syncRow = await env.DB.prepare(
        'SELECT updated_at FROM license_sync WHERE code = ?'
      )
        .bind(row.code)
        .first<{ updated_at: string }>();
      return json({
        active: true,
        plan: row.plan,
        codeMasked: maskCode(row.code),
        buyerName: row.buyer_name || '',
        institutionName: row.institution_name || '',
        expiresAt: row.expires_at,
        maxDevices: row.max_devices,
        lastSyncAt: syncRow?.updated_at || null,
      });
    }

    // Activate license key and bind device
    if (subPath === 'license/activate' && method === 'POST') {
      if (!checkCsrf(request)) {
        return json({ error: 'Permintaan tidak valid.' }, 403);
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Format permintaan tidak valid.' }, 400);

      const code = normalizeCode(body.code);
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
      const deviceLabel =
        typeof body.deviceLabel === 'string' ? body.deviceLabel.trim().slice(0, 60) : 'Perangkat';

      if (!CODE_REGEX.test(code)) {
        return json({ error: 'Format kode lisensi tidak valid.' }, 400);
      }
      if (!DEVICE_REGEX.test(deviceId)) {
        return json({ error: 'Identitas perangkat tidak valid.' }, 400);
      }

      const row = await env.DB.prepare(
        'SELECT code, plan, buyer_name, institution_name, buyer_note, max_devices, status, expires_at, created_at FROM licenses WHERE code = ?'
      )
        .bind(code)
        .first<LicenseRow>();

      if (!row) {
        return json({ error: 'Kode lisensi tidak ditemukan. Periksa kembali huruf & tanda hubung.' }, 404);
      }
      if (row.status !== 'active') {
        return json({ error: 'Kode lisensi ini sedang dinonaktifkan. Hubungi CS untuk bantuan.' }, 403);
      }
      if (isExpired(row.expires_at)) {
        return json({ error: 'Masa aktif kode lisensi ini sudah berakhir.' }, 403);
      }

      const existingDev = await env.DB.prepare(
        'SELECT id FROM license_devices WHERE code = ? AND device_id = ?'
      )
        .bind(code, deviceId)
        .first();

      const now = new Date().toISOString();
      if (existingDev) {
        await env.DB.prepare(
          'UPDATE license_devices SET last_seen_at = ?, device_label = ? WHERE code = ? AND device_id = ?'
        )
          .bind(now, deviceLabel, code, deviceId)
          .run();
      } else {
        const countRow = await env.DB.prepare(
          'SELECT COUNT(*) as total FROM license_devices WHERE code = ?'
        )
          .bind(code)
          .first<{ total: number }>();
        const activeCount = Number(countRow?.total || 0);
        if (activeCount >= row.max_devices) {
          return json(
            {
              error: `Batas maksimal ${row.max_devices} perangkat sudah terpakai untuk kode ini. Lepas salah satu perangkat lama terlebih dahulu atau hubungi CS.`,
            },
            409
          );
        }
        await env.DB.prepare(
          'INSERT INTO license_devices (code, device_id, device_label, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)'
        )
          .bind(code, deviceId, deviceLabel, now, now)
          .run();
      }

      const token = await signToken(
        {
          typ: 'lic',
          code,
          deviceId,
          iat: Date.now(),
          exp: Date.now() + 365 * 24 * 3600 * 1000,
        },
        env
      );

      const syncRow = await env.DB.prepare(
        'SELECT payload_json, updated_at FROM license_sync WHERE code = ?'
      )
        .bind(code)
        .first<{ payload_json: string; updated_at: string }>();

      let cloudBackup: unknown = null;
      if (syncRow?.payload_json) {
        try {
          cloudBackup = JSON.parse(syncRow.payload_json);
        } catch {
          cloudBackup = null;
        }
      }

      return json(
        {
          active: true,
          plan: row.plan,
          codeMasked: maskCode(row.code),
          buyerName: row.buyer_name || '',
          institutionName: row.institution_name || '',
          expiresAt: row.expires_at,
          maxDevices: row.max_devices,
          lastSyncAt: syncRow?.updated_at || null,
          cloudBackup,
        },
        200,
        { 'Set-Cookie': buildLicenseCookie(token) }
      );
    }

    // Deactivate current device so buyer can move license to another device
    if (subPath === 'license/deactivate' && method === 'POST') {
      if (!checkCsrf(request)) {
        return json({ error: 'Permintaan tidak valid.' }, 403);
      }
      const session = await getVerifiedLicenseSession(request, env);
      if (session) {
        await env.DB.prepare('DELETE FROM license_devices WHERE code = ? AND device_id = ?')
          .bind(session.row.code, session.deviceId)
          .run();
      }
      return json({ active: false }, 200, { 'Set-Cookie': clearLicenseCookie() });
    }

    // Cloud Sync: Load backup
    if (subPath === 'sync/load' && method === 'GET') {
      const session = await getVerifiedLicenseSession(request, env);
      if (!session) return json({ error: 'Sesi lisensi tidak aktif.' }, 401);
      const syncRow = await env.DB.prepare(
        'SELECT payload_json, updated_at FROM license_sync WHERE code = ?'
      )
        .bind(session.row.code)
        .first<{ payload_json: string; updated_at: string }>();
      if (!syncRow) return json({ hasBackup: false, payload: null, updatedAt: null });
      try {
        return json({
          hasBackup: true,
          payload: JSON.parse(syncRow.payload_json),
          updatedAt: syncRow.updated_at,
        });
      } catch {
        return json({ hasBackup: false, payload: null, updatedAt: null });
      }
    }

    // Cloud Sync: Save backup
    if (subPath === 'sync/save' && method === 'POST') {
      if (!checkCsrf(request)) return json({ error: 'Permintaan tidak valid.' }, 403);
      const session = await getVerifiedLicenseSession(request, env);
      if (!session) return json({ error: 'Sesi lisensi tidak aktif.' }, 401);
      const body = await readJsonBody(request);
      if (!body || !Array.isArray(body.profiles) || body.profiles.length > 20) {
        return json({ error: 'Data progres tidak valid.' }, 400);
      }
      const safePayload = JSON.stringify({
        activeProfileId:
          typeof body.activeProfileId === 'string' ? body.activeProfileId.slice(0, 80) : '',
        profiles: body.profiles,
      });
      if (safePayload.length > MAX_SYNC_BYTES) {
        return json({ error: 'Ukuran data progres melebihi batas.' }, 413);
      }
      const now = new Date().toISOString();
      await env.DB.prepare(
        'INSERT INTO license_sync (code, payload_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(code) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at'
      )
        .bind(session.row.code, safePayload, now)
        .run();
      return json({ ok: true, updatedAt: now });
    }

    // Admin status
    if (subPath === 'admin/status' && method === 'GET') {
      const hasEnvPass = Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0);
      const cred = await env.DB.prepare('SELECT id FROM admin_credentials WHERE id = 1').first();
      return json({
        configured: hasEnvPass || Boolean(cred),
        source: hasEnvPass ? 'env' : cred ? 'db' : 'none',
      });
    }

    // One-time admin first-run setup (locks permanently once set or env ADMIN_PASSCODE configured)
    if (subPath === 'admin/setup' && method === 'POST') {
      if (!checkCsrf(request)) return json({ error: 'Permintaan tidak valid.' }, 403);
      if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
        return json({ error: 'Admin passcode sudah dikonfigurasi di server.' }, 409);
      }
      const existing = await env.DB.prepare('SELECT id FROM admin_credentials WHERE id = 1').first();
      if (existing) {
        return json({ error: 'Sandi admin sudah dibuat sebelumnya.' }, 409);
      }
      const body = await readJsonBody(request);
      const password = typeof body?.password === 'string' ? body.password : '';
      if (password.length < 8 || password.length > 128) {
        return json({ error: 'Sandi admin minimal 8 karakter.' }, 400);
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hash = await pbkdf2Hash(password, salt);
      const now = new Date().toISOString();
      const inserted = await env.DB.prepare(
        'INSERT OR IGNORE INTO admin_credentials (id, password_hash, salt, created_at) VALUES (1, ?, ?, ?)'
      )
        .bind(bytesToHex(hash), bytesToHex(salt), now)
        .run();
      if ((inserted.meta?.changes ?? 0) === 0) {
        return json({ error: 'Sandi admin sudah dibuat sebelumnya.' }, 409);
      }
      const token = await issueAdminToken(env, now);
      return json({ token });
    }

    // Admin login
    if (subPath === 'admin/login' && method === 'POST') {
      if (!checkCsrf(request)) return json({ error: 'Permintaan tidak valid.' }, 403);
      const body = await readJsonBody(request);
      const password = typeof body?.password === 'string' ? body.password : '';
      if (!password) return json({ error: 'Masukkan sandi admin.' }, 400);

      let valid = false;
      let credVersion: string | undefined;
      if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
        const expected = await sha256(env.ADMIN_PASSCODE.trim());
        const actual = await sha256(password);
        valid = timingSafeEqualBytes(expected, actual);
      } else {
        const cred = await env.DB.prepare(
          'SELECT password_hash, salt, created_at FROM admin_credentials WHERE id = 1'
        ).first<{ password_hash: string; salt: string; created_at: string }>();
        if (!cred) {
          return json({ error: 'Sandi admin belum diatur.' }, 409);
        }
        const saltBytes = hexToBytes(cred.salt);
        const expectedHash = hexToBytes(cred.password_hash);
        if (saltBytes && expectedHash) {
          const actualHash = await pbkdf2Hash(password, saltBytes);
          valid = timingSafeEqualBytes(expectedHash, actualHash);
          credVersion = cred.created_at;
        }
      }

      if (!valid) {
        return json({ error: 'Sandi admin tidak sesuai.' }, 401);
      }
      const token = await issueAdminToken(env, credVersion);
      return json({ token });
    }

    // Protected Admin Routes
    if (subPath.startsWith('admin/')) {
      if (!(await requireAdmin(request, env))) {
        return json({ error: 'Akses admin diperlukan.' }, 401);
      }

      if (subPath === 'admin/change-password' && method === 'POST') {
        if (!checkCsrf(request)) return json({ error: 'Permintaan tidak valid.' }, 403);
        if (env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length > 0) {
          return json(
            {
              error:
                'Sandi admin dikunci oleh secret server ADMIN_PASSCODE. Ubah nilainya lewat pengaturan Environment Variables di Cloudflare Pages.',
            },
            409
          );
        }
        const body = await readJsonBody(request);
        const currentPassword =
          typeof body?.currentPassword === 'string' ? body.currentPassword : '';
        const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
        if (!currentPassword) {
          return json({ error: 'Masukkan sandi saat ini.' }, 400);
        }
        if (newPassword.length < 8 || newPassword.length > 128) {
          return json({ error: 'Sandi baru minimal 8 karakter.' }, 400);
        }
        if (currentPassword === newPassword) {
          return json({ error: 'Sandi baru harus berbeda dari sandi saat ini.' }, 400);
        }
        const cred = await env.DB.prepare(
          'SELECT password_hash, salt FROM admin_credentials WHERE id = 1'
        ).first<{ password_hash: string; salt: string }>();
        if (!cred) {
          return json({ error: 'Sandi admin belum diatur.' }, 409);
        }
        const saltBytes = hexToBytes(cred.salt);
        const expectedHash = hexToBytes(cred.password_hash);
        let valid = false;
        if (saltBytes && expectedHash) {
          const actualHash = await pbkdf2Hash(currentPassword, saltBytes);
          valid = timingSafeEqualBytes(expectedHash, actualHash);
        }
        if (!valid) {
          return json({ error: 'Sandi saat ini tidak sesuai.' }, 401);
        }
        const nextSalt = crypto.getRandomValues(new Uint8Array(16));
        const nextHash = await pbkdf2Hash(newPassword, nextSalt);
        const now = new Date().toISOString();
        await env.DB.prepare(
          'UPDATE admin_credentials SET password_hash = ?, salt = ?, created_at = ? WHERE id = 1'
        )
          .bind(bytesToHex(nextHash), bytesToHex(nextSalt), now)
          .run();
        const token = await issueAdminToken(env, now);
        return json({ ok: true, token });
      }

      if (subPath === 'admin/licenses' && method === 'GET') {
        const res = await env.DB.prepare(
          `SELECT l.code, l.plan, l.buyer_name, l.institution_name, l.buyer_note,
                  l.max_devices, l.status, l.expires_at, l.created_at,
                  COUNT(d.id) as device_count
           FROM licenses l
           LEFT JOIN license_devices d ON d.code = l.code
           GROUP BY l.code
           ORDER BY l.created_at DESC
           LIMIT 300`
        ).all<LicenseRow>();
        return json({
          licenses: (res.results || []).map((r) => ({
            code: r.code,
            plan: r.plan,
            buyerName: r.buyer_name,
            institutionName: r.institution_name,
            buyerNote: r.buyer_note,
            maxDevices: Number(r.max_devices),
            status: r.status,
            expiresAt: r.expires_at,
            createdAt: r.created_at,
            deviceCount: Number(r.device_count || 0),
          })),
        });
      }

      if (subPath === 'admin/licenses' && method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Format tidak valid.' }, 400);
        const plan = body.plan === 'tpq' ? 'tpq' : 'keluarga';
        const rawQty = Number(body.quantity ?? 1);
        const quantity = Number.isFinite(rawQty) ? Math.min(50, Math.max(1, Math.floor(rawQty))) : 1;
        const rawMaxDev = Number(body.maxDevices ?? (plan === 'tpq' ? 10 : 3));
        const maxDevices = Number.isFinite(rawMaxDev)
          ? Math.min(50, Math.max(1, Math.floor(rawMaxDev)))
          : 3;
        const buyerName =
          typeof body.buyerName === 'string' ? body.buyerName.trim().slice(0, 80) : '';
        const institutionName =
          typeof body.institutionName === 'string' ? body.institutionName.trim().slice(0, 100) : '';
        const buyerNote =
          typeof body.buyerNote === 'string' ? body.buyerNote.trim().slice(0, 160) : '';
        const expiresAt =
          typeof body.expiresAt === 'string' && body.expiresAt.trim()
            ? new Date(body.expiresAt).toISOString()
            : null;
        if (expiresAt === 'Invalid Date') {
          return json({ error: 'Format tanggal kedaluwarsa tidak valid.' }, 400);
        }

        const customCode = quantity === 1 ? normalizeCode(body.customCode) : '';
        if (customCode && !CODE_REGEX.test(customCode)) {
          return json({ error: 'Kode kustom harus 4-40 karakter (huruf besar, angka, atau -).' }, 400);
        }

        const now = new Date().toISOString();
        const created: string[] = [];
        for (let i = 0; i < quantity; i++) {
          const code = customCode || generateLicenseCode();
          await env.DB.prepare(
            `INSERT INTO licenses (code, plan, buyer_name, institution_name, buyer_note, max_devices, status, expires_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`
          )
            .bind(code, plan, buyerName, institutionName, buyerNote, maxDevices, expiresAt, now)
            .run();
          created.push(code);
        }
        return json({ created }, 201);
      }

      if (subPath.startsWith('admin/licenses/') && method === 'PATCH') {
        const code = normalizeCode(decodeURIComponent(subPath.slice('admin/licenses/'.length)));
        if (!CODE_REGEX.test(code)) return json({ error: 'Kode tidak valid.' }, 400);
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Format tidak valid.' }, 400);

        const existing = await env.DB.prepare(
          'SELECT code, status, max_devices, buyer_name, institution_name, buyer_note FROM licenses WHERE code = ?'
        )
          .bind(code)
          .first<LicenseRow>();
        if (!existing) return json({ error: 'Kode tidak ditemukan.' }, 404);

        const nextStatus =
          body.status === 'revoked'
            ? 'revoked'
            : body.status === 'active'
            ? 'active'
            : existing.status;
        const nextMaxDevices =
          typeof body.maxDevices === 'number' && Number.isFinite(body.maxDevices)
            ? Math.min(50, Math.max(1, Math.floor(body.maxDevices)))
            : existing.max_devices;

        await env.DB.prepare(
          'UPDATE licenses SET status = ?, max_devices = ? WHERE code = ?'
        )
          .bind(nextStatus, nextMaxDevices, code)
          .run();

        if (body.resetDevices === true) {
          await env.DB.prepare('DELETE FROM license_devices WHERE code = ?').bind(code).run();
        }
        return json({ ok: true, code, status: nextStatus, maxDevices: nextMaxDevices });
      }

      if (subPath === 'admin/settings' && method === 'PUT') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Format tidak valid.' }, 400);
        const checkoutUrl = sanitizeHttpUrl(body.checkoutUrl);
        const whatsappNumber = sanitizeWhatsapp(body.whatsappNumber);
        const promoPrice =
          typeof body.promoPrice === 'string' ? body.promoPrice.trim().slice(0, 40) : 'Rp69.000';
        const normalPrice =
          typeof body.normalPrice === 'string' ? body.normalPrice.trim().slice(0, 40) : 'Rp149.000';
        const tpqPrice =
          typeof body.tpqPrice === 'string' ? body.tpqPrice.trim().slice(0, 40) : 'Rp349.000/tahun';
        const contactEmail =
          typeof body.contactEmail === 'string' ? body.contactEmail.trim().slice(0, 120) : '';
        const brandNote =
          typeof body.brandNote === 'string' ? body.brandNote.trim().slice(0, 220) : '';
        const now = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO store_settings (id, checkout_url, whatsapp_number, promo_price, normal_price, tpq_price, contact_email, brand_note, updated_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             checkout_url = excluded.checkout_url,
             whatsapp_number = excluded.whatsapp_number,
             promo_price = excluded.promo_price,
             normal_price = excluded.normal_price,
             tpq_price = excluded.tpq_price,
             contact_email = excluded.contact_email,
             brand_note = excluded.brand_note,
             updated_at = excluded.updated_at`
        )
          .bind(
            checkoutUrl,
            whatsappNumber,
            promoPrice,
            normalPrice,
            tpqPrice,
            contactEmail,
            brandNote,
            now
          )
          .run();

        return json(
          formatSettings({
            checkout_url: checkoutUrl,
            whatsapp_number: whatsappNumber,
            promo_price: promoPrice,
            normal_price: normalPrice,
            tpq_price: tpqPrice,
            contact_email: contactEmail,
            brand_note: brandNote,
            updated_at: now,
          })
        );
      }
    }

    return json({ error: 'Endpoint tidak ditemukan.' }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/UNIQUE constraint/i.test(message)) {
      return json({ error: 'Kode lisensi tersebut sudah terdaftar. Gunakan kode lain.' }, 409);
    }
    console.error('API error:', err);
    return json({ error: 'Terjadi kesalahan pada server.' }, 500);
  }
}
