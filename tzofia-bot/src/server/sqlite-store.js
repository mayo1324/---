// מאגר קבוע בקובץ SQLite (מובנה ב-Node 22, בלי התקנה נוספת). אותן פונקציות כמו המאגר בזיכרון.

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function createSqliteStore(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS conversations (phone TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, at INTEGER NOT NULL, data TEXT);
    CREATE INDEX IF NOT EXISTS events_at ON events (at);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, data TEXT NOT NULL);
  `);

  const q = {
    getConv: db.prepare('SELECT data FROM conversations WHERE phone = ?'),
    saveConv: db.prepare('INSERT INTO conversations (phone, data) VALUES (?, ?) ON CONFLICT(phone) DO UPDATE SET data = excluded.data'),
    listConv: db.prepare('SELECT data FROM conversations'),
    insertBooking: db.prepare('INSERT INTO bookings (phone, data) VALUES (?, ?)'),
    getBooking: db.prepare('SELECT id, data FROM bookings WHERE id = ?'),
    setBooking: db.prepare('UPDATE bookings SET data = ? WHERE id = ?'),
    listBookings: db.prepare('SELECT id, data FROM bookings ORDER BY id'),
    insertEvent: db.prepare('INSERT INTO events (type, at, data) VALUES (?, ?, ?)'),
    listEvents: db.prepare('SELECT type, at, data FROM events WHERE at >= ? ORDER BY id'),
    getMeta: db.prepare('SELECT data FROM meta WHERE key = ?'),
    setMeta: db.prepare('INSERT INTO meta (key, data) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data'),
  };
  const row = (r) => (r ? { ...JSON.parse(r.data), id: Number(r.id) } : null);

  return {
    getConversation(phone) {
      const r = q.getConv.get(phone);
      return r ? JSON.parse(r.data) : null;
    },
    saveConversation(conv) {
      q.saveConv.run(conv.phone, JSON.stringify(conv));
    },
    listConversations() {
      return q.listConv.all().map((r) => JSON.parse(r.data));
    },
    createBooking(booking) {
      const res = q.insertBooking.run(booking.phone, JSON.stringify(booking));
      return Number(res.lastInsertRowid);
    },
    getBooking(id) {
      return row(q.getBooking.get(Number(id)));
    },
    updateBooking(id, patch) {
      const current = row(q.getBooking.get(Number(id)));
      if (!current) return null;
      const next = { ...current, ...patch };
      q.setBooking.run(JSON.stringify(next), Number(id));
      return next;
    },
    listBookings() {
      return q.listBookings.all().map(row);
    },
    logEvent(type, data, at) {
      q.insertEvent.run(type, at, JSON.stringify(data ?? null));
    },
    listEvents(sinceMs = 0) {
      return q.listEvents.all(sinceMs).map((r) => ({ type: r.type, at: Number(r.at), data: JSON.parse(r.data) }));
    },
    getMeta(key) {
      const r = q.getMeta.get(key);
      return r ? JSON.parse(r.data) : null;
    },
    setMeta(key, value) {
      q.setMeta.run(key, JSON.stringify(value));
    },
    close() {
      db.close();
    },
  };
}
