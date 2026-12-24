-- Skema Database Cloudflare D1 (SQLite) untuk Rangkai Ayat Ceria
-- Jalankan dengan:
--   npx wrangler d1 execute rangkai-ayat-ceria-db --remote --file=./cloudflare/schema.sql

CREATE TABLE IF NOT EXISTS licenses (
  code TEXT PRIMARY KEY,
  plan TEXT NOT NULL DEFAULT 'keluarga', -- 'keluarga' | 'tpq'
  buyer_name TEXT NOT NULL DEFAULT '',
  institution_name TEXT NOT NULL DEFAULT '',
  buyer_note TEXT NOT NULL DEFAULT '',
  max_devices INTEGER NOT NULL DEFAULT 3,
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'revoked'
  expires_at TEXT, -- ISO date string atau NULL untuk seumur hidup
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS license_devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL,
  device_id TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  UNIQUE(code, device_id),
  FOREIGN KEY (code) REFERENCES licenses(code) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_license_devices_code ON license_devices(code);

CREATE TABLE IF NOT EXISTS license_sync (
  code TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (code) REFERENCES licenses(code) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  checkout_url TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  promo_price TEXT NOT NULL DEFAULT 'Rp69.000',
  normal_price TEXT NOT NULL DEFAULT 'Rp149.000',
  tpq_price TEXT NOT NULL DEFAULT 'Rp349.000/tahun',
  contact_email TEXT NOT NULL DEFAULT '',
  brand_note TEXT NOT NULL DEFAULT 'Acuan Mushaf Uthmani (KFGQPC Madinah) & Terjemahan Bahasa Indonesia Kemenag RI',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO store_settings (id, updated_at)
VALUES (1, datetime('now'));
