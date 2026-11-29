// Google Calendar integration (OAuth 2.0 + Calendar REST API, no SDK).
// - Every appointment is written to the owner's calendar.
// - Private events the owner adds block those times from booking.

import { config } from './config.js';
import { run, get } from './db.js';
import { toUtcMs, localNow, addDays } from './time.js';
import { reportError } from './alerts.js';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
].join(' ');

const redirectUri = () => `${config.baseUrl}/google/callback`;

export function isConnected(biz) {
  return Boolean(biz?.google_tokens);
}

export function authUrl(biz) {
  if (!config.google.enabled) return null;
  const p = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: biz.dashboard_token,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

/** Short link the bot sends in WhatsApp (redirects to Google). */
export function connectLink(biz) {
  return `${config.baseUrl}/google/connect/${biz.dashboard_token}`;
}

export async function exchangeCode(biz, code) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: config.google.clientId, client_secret: config.google.clientSecret,
      redirect_uri: redirectUri(), grant_type: 'authorization_code',
    }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`google token: ${j.error_description || j.error}`);
  const tokens = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in - 60) * 1000 };
  run('UPDATE businesses SET google_tokens = ?, google_calendar_id = ? WHERE id = ?', JSON.stringify(tokens), 'primary', biz.id);
  return tokens;
}

async function accessToken(biz) {
  const fresh = get('SELECT google_tokens FROM businesses WHERE id = ?', biz.id);
  if (!fresh?.google_tokens) return null;
  const t = JSON.parse(fresh.google_tokens);
  if (t.access_token && t.expires_at > Date.now()) return t.access_token;
  if (!t.refresh_token) return null;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: t.refresh_token, client_id: config.google.clientId,
      client_secret: config.google.clientSecret, grant_type: 'refresh_token',
    }),
  });
  const j = await res.json();
  if (!res.ok) {
    reportError('calendar', `refresh failed: ${j.error}`, biz.name || `עסק ${biz.id}`);
    if (j.error === 'invalid_grant') run('UPDATE businesses SET google_tokens = NULL WHERE id = ?', biz.id);
    return null;
  }
  t.access_token = j.access_token;
  t.expires_at = Date.now() + (j.expires_in - 60) * 1000;
  run('UPDATE businesses SET google_tokens = ? WHERE id = ?', JSON.stringify(t), biz.id);
  return t.access_token;
}

async function gapi(biz, method, path, body) {
  const token = await accessToken(biz);
  if (!token) return null;
  const calId = encodeURIComponent(biz.google_calendar_id || 'primary');
  const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calId}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204 || res.status === 410) return {};
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`google ${method} ${path}: ${res.status} ${j.error?.message || ''}`);
  return j;
}

// ---- busy times (cached briefly) ----
const busyCache = new Map(); // `${bizId}:${date}` -> {at, busy}

export function invalidateBusy(bizId) {
  for (const k of busyCache.keys()) if (k.startsWith(`${bizId}:`)) busyCache.delete(k);
}

export async function calendarBusy(biz, date) {
  if (!isConnected(biz) || !config.google.enabled) return [];
  const key = `${biz.id}:${date}`;
  const c = busyCache.get(key);
  if (c && Date.now() - c.at < 60_000) return c.busy;
  try {
    const timeMin = new Date(toUtcMs(date, 0)).toISOString();
    const timeMax = new Date(toUtcMs(addDays(date, 1), 0)).toISOString();
    const j = await gapi(biz, 'GET', `/events?singleEvents=true&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&maxResults=250`);
    const busy = [];
    for (const ev of j?.items || []) {
      if (ev.status === 'cancelled' || ev.transparency === 'transparent') continue;
      if (ev.extendedProperties?.private?.torbot) continue; // our own appointment events
      if (!ev.start?.dateTime) {
        // all-day event marked busy blocks the whole day
        busy.push([0, 24 * 60]);
        continue;
      }
      const s = localNow(undefined, Date.parse(ev.start.dateTime));
      const e = localNow(undefined, Date.parse(ev.end.dateTime));
      const startMin = s.date < date ? 0 : s.minutes;
      const endMin = e.date > date ? 24 * 60 : e.minutes;
      busy.push([startMin, endMin]);
    }
    busyCache.set(key, { at: Date.now(), busy });
    return busy;
  } catch (e) {
    reportError('calendar', e, biz.name || `עסק ${biz.id}`);
    return [];
  }
}

function eventBody(biz, appt) {
  return {
    summary: `${appt.service_name} – ${appt.customer_name || appt.customer_phone}`,
    description: `נקבע דרך הבוט בוואטסאפ\nטלפון: +${appt.customer_phone}`,
    start: { dateTime: new Date(toUtcMs(appt.date, appt.start_min)).toISOString(), timeZone: config.timezone },
    end: { dateTime: new Date(toUtcMs(appt.date, appt.end_min)).toISOString(), timeZone: config.timezone },
    extendedProperties: { private: { torbot: '1', appointmentId: String(appt.id) } },
  };
}

export async function syncAppointment(biz, appt) {
  if (!isConnected(biz) || !config.google.enabled) return;
  try {
    if (appt.status === 'cancelled') {
      if (appt.gcal_event_id) await gapi(biz, 'DELETE', `/events/${appt.gcal_event_id}`);
      run('UPDATE appointments SET gcal_event_id = NULL WHERE id = ?', appt.id);
    } else if (appt.gcal_event_id) {
      await gapi(biz, 'PATCH', `/events/${appt.gcal_event_id}`, eventBody(biz, appt));
    } else {
      const ev = await gapi(biz, 'POST', '/events', eventBody(biz, appt));
      if (ev?.id) run('UPDATE appointments SET gcal_event_id = ? WHERE id = ?', ev.id, appt.id);
    }
  } catch (e) {
    reportError('calendar', e, biz.name || `עסק ${biz.id}`);
  }
}

export async function testConnection(biz) {
  try {
    const j = await gapi(biz, 'GET', '/events?maxResults=1');
    return Boolean(j);
  } catch {
    return false;
  }
}
