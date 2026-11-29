// SQLite storage (built into Node 22, no native build needed).

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';

let db;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS businesses (
  id INTEGER PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,              -- short public id used in links
  name TEXT,
  business_type TEXT,
  address TEXT,
  phone TEXT,
  owner_phone TEXT UNIQUE NOT NULL,       -- owner's WhatsApp (talks to system number)
  wa_mode TEXT NOT NULL DEFAULT 'none',   -- none | own | shared
  wa_number_id TEXT,                      -- Cloud API phone_number_id when wa_mode='own'
  wa_display_number TEXT,                 -- digits, for wa.me links
  wa_token TEXT,                          -- business integration token (Embedded Signup)
  waba_id TEXT,
  show_prices INTEGER NOT NULL DEFAULT 1,
  slot_step INTEGER NOT NULL DEFAULT 15,
  reminder_hour INTEGER NOT NULL DEFAULT 1080,     -- minutes; reminder sent day before at this time
  noanswer_alert_hour INTEGER NOT NULL DEFAULT 1260, -- day before; alert owner if not confirmed
  summary_hour INTEGER NOT NULL DEFAULT 1290,      -- evening summary time
  waitlist_min_lead INTEGER NOT NULL DEFAULT 60,   -- minutes before slot; no waitlist blast after this
  onboarding_step TEXT,                   -- null when finished
  onboarding_data TEXT NOT NULL DEFAULT '{}',
  google_tokens TEXT,
  google_calendar_id TEXT,
  dashboard_token TEXT NOT NULL,
  widget_color TEXT,
  active INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  trial_ends_at INTEGER,
  trial_notice_sent INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_biz_wanum ON businesses(wa_number_id);

CREATE TABLE IF NOT EXISTS hours (
  business_id INTEGER NOT NULL,
  weekday INTEGER NOT NULL,               -- 0=Sunday
  open_min INTEGER NOT NULL,
  close_min INTEGER NOT NULL,
  PRIMARY KEY (business_id, weekday)
);

-- Future change of hours ("from next week I open at 10")
CREATE TABLE IF NOT EXISTS hour_overrides (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  from_date TEXT NOT NULL,
  weekday INTEGER,                        -- null = all working days
  open_min INTEGER,
  close_min INTEGER
);

CREATE TABLE IF NOT EXISTS closures (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  from_min INTEGER,                       -- null = whole day
  to_min INTEGER,
  note TEXT
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  price INTEGER,
  duration INTEGER NOT NULL DEFAULT 30,
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  phone TEXT NOT NULL,
  name TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (business_id, phone)
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  service_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked',  -- booked | confirmed | cancelled
  cancelled_by TEXT,
  reminder_sent_at INTEGER,
  confirmed_at INTEGER,
  noanswer_alerted INTEGER NOT NULL DEFAULT 0,
  gcal_event_id TEXT,
  source TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_appt_biz_date ON appointments(business_id, date);

CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  customer_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  service_id INTEGER,
  status TEXT NOT NULL DEFAULT 'active',  -- active | fulfilled | removed
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS slot_offers (
  id INTEGER PRIMARY KEY,
  business_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  service_id INTEGER NOT NULL,
  cancelled_appointment_id INTEGER,
  status TEXT NOT NULL DEFAULT 'open',    -- open | taken | expired
  taken_by_customer_id INTEGER,
  created_at INTEGER NOT NULL
);

-- Conversation state per (channel number, user phone)
CREATE TABLE IF NOT EXISTS conversations (
  channel TEXT NOT NULL,
  phone TEXT NOT NULL,
  business_id INTEGER,
  role TEXT,                              -- customer | owner | unknown
  state TEXT,
  data TEXT NOT NULL DEFAULT '{}',
  last_inbound_at INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (channel, phone)
);

-- Message log (simulator display + debugging)
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  channel TEXT NOT NULL,
  phone TEXT NOT NULL,
  direction TEXT NOT NULL,                -- in | out
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_msg_chat ON messages(channel, phone, id);

CREATE TABLE IF NOT EXISTS processed_webhooks (
  wamid TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kv (
  k TEXT PRIMARY KEY,
  v TEXT
);
`;

export function openDb(file = config.dbPath) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

// Columns added after the first release (CREATE TABLE IF NOT EXISTS won't add them).
const MIGRATIONS = [
  'ALTER TABLE businesses ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE businesses ADD COLUMN trial_ends_at INTEGER',
  'ALTER TABLE businesses ADD COLUMN trial_notice_sent INTEGER NOT NULL DEFAULT 0',
];
function migrate(d) {
  for (const sql of MIGRATIONS) {
    try { d.exec(sql); } catch { /* column already exists */ }
  }
}

export function getDb() {
  if (!db) openDb();
  return db;
}

export const all = (sql, ...p) => getDb().prepare(sql).all(...p);
export const get = (sql, ...p) => getDb().prepare(sql).get(...p);
export const run = (sql, ...p) => getDb().prepare(sql).run(...p);

export function tx(fn) {
  const d = getDb();
  d.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    d.exec('COMMIT');
    return r;
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function randomCode() {
  // 6 chars, no ambiguous letters
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  const b = crypto.randomBytes(6);
  for (const x of b) s += alphabet[x % alphabet.length];
  return s;
}

export const kv = {
  get: (k) => get('SELECT v FROM kv WHERE k = ?', k)?.v ?? null,
  set: (k, v) => run('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, v),
};
