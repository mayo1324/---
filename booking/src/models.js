// Data access helpers for businesses, services, customers and appointments.

import { all, get, run, randomCode, randomToken } from './db.js';
import { clock } from './time.js';

export const Business = {
  byId: (id) => get('SELECT * FROM businesses WHERE id = ?', id),
  byCode: (code) => get('SELECT * FROM businesses WHERE code = ?', String(code || '').toLowerCase()),
  byOwner: (phone) => get('SELECT * FROM businesses WHERE owner_phone = ?', phone),
  byNumberId: (numberId) => get("SELECT * FROM businesses WHERE wa_mode = 'own' AND wa_number_id = ?", numberId),
  byDashboardToken: (t) => (t ? get('SELECT * FROM businesses WHERE dashboard_token = ?', t) : undefined),
  active: () => all('SELECT * FROM businesses WHERE active = 1 AND is_demo = 0'),
  list: () => all('SELECT * FROM businesses ORDER BY id DESC'),
  sharedActive: () => all("SELECT * FROM businesses WHERE active = 1 AND wa_mode = 'shared' AND is_demo = 0"),

  create(ownerPhone) {
    let code;
    do code = randomCode(); while (Business.byCode(code));
    const r = run(
      `INSERT INTO businesses (code, owner_phone, dashboard_token, onboarding_step, created_at)
       VALUES (?, ?, ?, 'welcome', ?)`,
      code, ownerPhone, randomToken(), clock.now(),
    );
    return Business.byId(Number(r.lastInsertRowid));
  },

  update(id, fields) {
    const keys = Object.keys(fields);
    if (!keys.length) return Business.byId(id);
    run(`UPDATE businesses SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`,
      ...keys.map((k) => fields[k]), id);
    return Business.byId(id);
  },

  data(b) {
    try { return JSON.parse(b.onboarding_data || '{}'); } catch { return {}; }
  },
};

export const Hours = {
  list: (bizId) => all('SELECT * FROM hours WHERE business_id = ? ORDER BY weekday', bizId),
  set(bizId, weekday, open, close) {
    run(`INSERT INTO hours (business_id, weekday, open_min, close_min) VALUES (?, ?, ?, ?)
         ON CONFLICT(business_id, weekday) DO UPDATE SET open_min = excluded.open_min, close_min = excluded.close_min`,
    bizId, weekday, open, close);
  },
  remove: (bizId, weekday) => run('DELETE FROM hours WHERE business_id = ? AND weekday = ?', bizId, weekday),
  replaceAll(bizId, days, open, close) {
    run('DELETE FROM hours WHERE business_id = ?', bizId);
    for (const d of days) Hours.set(bizId, d, open, close);
  },
  overrides: (bizId) => all('SELECT * FROM hour_overrides WHERE business_id = ? ORDER BY from_date', bizId),
  addOverride(bizId, fromDate, weekday, open, close) {
    run('INSERT INTO hour_overrides (business_id, from_date, weekday, open_min, close_min) VALUES (?, ?, ?, ?, ?)',
      bizId, fromDate, weekday ?? null, open ?? null, close ?? null);
  },
};

export const Closures = {
  forDate: (bizId, date) => all('SELECT * FROM closures WHERE business_id = ? AND date = ?', bizId, date),
  upcoming: (bizId, fromDate) => all('SELECT * FROM closures WHERE business_id = ? AND date >= ? ORDER BY date', bizId, fromDate),
  add(bizId, date, fromMin = null, toMin = null, note = null) {
    run('INSERT INTO closures (business_id, date, from_min, to_min, note) VALUES (?, ?, ?, ?, ?)', bizId, date, fromMin, toMin, note);
  },
  remove: (bizId, id) => run('DELETE FROM closures WHERE business_id = ? AND id = ?', bizId, id),
};

export const Services = {
  list: (bizId) => all('SELECT * FROM services WHERE business_id = ? AND active = 1 ORDER BY sort, id', bizId),
  byId: (id) => get('SELECT * FROM services WHERE id = ?', id),
  add(bizId, name, price, duration, sort = 0) {
    const r = run('INSERT INTO services (business_id, name, price, duration, sort) VALUES (?, ?, ?, ?, ?)',
      bizId, name, price ?? null, duration || 30, sort);
    return Services.byId(Number(r.lastInsertRowid));
  },
  update(id, fields) {
    const keys = Object.keys(fields);
    if (keys.length) run(`UPDATE services SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => fields[k]), id);
    return Services.byId(id);
  },
  remove: (id) => run('UPDATE services SET active = 0 WHERE id = ?', id),
  replaceAll(bizId, list) {
    run('UPDATE services SET active = 0 WHERE business_id = ?', bizId);
    list.forEach((s, i) => Services.add(bizId, s.name, s.price, s.duration, i));
  },
  findByName(bizId, name) {
    const n = normalize(name);
    const list = Services.list(bizId);
    return list.find((s) => normalize(s.name) === n)
      || list.find((s) => normalize(s.name).includes(n) || n.includes(normalize(s.name)));
  },
};

export function normalize(s) {
  return String(s || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/["'׳״]/g, '').replace(/\s+/g, ' ').trim();
}

export const Customers = {
  byId: (id) => get('SELECT * FROM customers WHERE id = ?', id),
  find: (bizId, phone) => get('SELECT * FROM customers WHERE business_id = ? AND phone = ?', bizId, phone),
  ensure(bizId, phone, name) {
    let c = Customers.find(bizId, phone);
    if (!c) {
      run('INSERT INTO customers (business_id, phone, name, created_at) VALUES (?, ?, ?, ?)', bizId, phone, name || null, clock.now());
      c = Customers.find(bizId, phone);
    } else if (name && !c.name) {
      run('UPDATE customers SET name = ? WHERE id = ?', name, c.id);
      c.name = name;
    }
    return c;
  },
  businessesOf: (phone) => all(
    `SELECT b.* FROM customers c JOIN businesses b ON b.id = c.business_id
     WHERE c.phone = ? AND b.active = 1 AND b.wa_mode = 'shared' AND b.is_demo = 0 ORDER BY c.created_at DESC`, phone),
};

export const Appointments = {
  byId: (id) => get('SELECT * FROM appointments WHERE id = ?', id),
  activeOnDate: (bizId, date) => all(
    "SELECT * FROM appointments WHERE business_id = ? AND date = ? AND status != 'cancelled' ORDER BY start_min", bizId, date),
  range: (bizId, from, to) => all(
    `SELECT a.*, c.name AS customer_name, c.phone AS customer_phone, s.name AS service_name, s.price AS service_price
     FROM appointments a JOIN customers c ON c.id = a.customer_id JOIN services s ON s.id = a.service_id
     WHERE a.business_id = ? AND a.date >= ? AND a.date <= ? ORDER BY a.date, a.start_min`, bizId, from, to),
  upcomingForCustomer: (customerId, today) => all(
    "SELECT * FROM appointments WHERE customer_id = ? AND status != 'cancelled' AND date >= ? ORDER BY date, start_min", customerId, today),
  create({ businessId, customerId, serviceId, date, start, end, source }) {
    const r = run(
      `INSERT INTO appointments (business_id, customer_id, service_id, date, start_min, end_min, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      businessId, customerId, serviceId, date, start, end, source || 'whatsapp', clock.now());
    return Appointments.byId(Number(r.lastInsertRowid));
  },
  update(id, fields) {
    const keys = Object.keys(fields);
    if (keys.length) run(`UPDATE appointments SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...keys.map((k) => fields[k]), id);
    return Appointments.byId(id);
  },
  full: (id) => get(
    `SELECT a.*, c.name AS customer_name, c.phone AS customer_phone, s.name AS service_name, s.price AS service_price
     FROM appointments a JOIN customers c ON c.id = a.customer_id JOIN services s ON s.id = a.service_id WHERE a.id = ?`, id),
};

export const Waitlist = {
  add(bizId, customerId, date, serviceId) {
    const existing = get("SELECT * FROM waitlist WHERE business_id = ? AND customer_id = ? AND date = ? AND status = 'active'", bizId, customerId, date);
    if (existing) return existing;
    run('INSERT INTO waitlist (business_id, customer_id, date, service_id, created_at) VALUES (?, ?, ?, ?, ?)',
      bizId, customerId, date, serviceId ?? null, clock.now());
    return get('SELECT * FROM waitlist WHERE id = last_insert_rowid()');
  },
  activeForDate: (bizId, date) => all(
    `SELECT w.*, c.phone, c.name FROM waitlist w JOIN customers c ON c.id = w.customer_id
     WHERE w.business_id = ? AND w.date = ? AND w.status = 'active' ORDER BY w.created_at`, bizId, date),
  fulfill: (bizId, customerId, date) => run(
    "UPDATE waitlist SET status = 'fulfilled' WHERE business_id = ? AND customer_id = ? AND date = ? AND status = 'active'", bizId, customerId, date),
};
