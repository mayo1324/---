import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { openDb, run } from './db.js';
import { Business, Hours, Services, Closures, Appointments, Customers } from './models.js';
import { verifySignature, parseWebhook, alreadyProcessed, bus, history, send } from './channels/whatsapp.js';
import { handleInbound } from './bot/router.js';
import { startScheduler, tick } from './scheduler.js';
import { authUrl, exchangeCode, connectLink, isConnected } from './calendar.js';
import { hoursFor, freeSlots } from './availability.js';
import { book, cancel, SlotTakenError } from './booking.js';
import { chatLink, bookingLink, publicLink, dashboardLink, toCustomer, customerNumber, prefillText } from './notify.js';
import { widgetSnippet } from './bot/owner.js';
import { clock, localNow, addDays, fmtTime, fmtDayShort } from './time.js';
import { widgetScript } from './widget.js';
import { ensureDemoBusiness } from './demo.js';
import { reportError, installProcessHandlers } from './alerts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, '..', 'public');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
  app.use(express.urlencoded({ extended: false }));

  app.get('/health', (_req, res) => res.json({ ok: true, mode: config.whatsapp.mode, ai: config.ai.enabled }));

  // ---------------- WhatsApp Cloud API webhook ----------------
  app.get('/webhook', (req, res) => {
    if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === config.whatsapp.verifyToken) {
      return res.status(200).send(req.query['hub.challenge']);
    }
    return res.sendStatus(403);
  });

  app.post('/webhook', (req, res) => {
    if (!verifySignature(req.rawBody || Buffer.from(''), req.get('x-hub-signature-256'))) return res.sendStatus(401);
    res.sendStatus(200); // answer Meta fast; process in background
    for (const m of parseWebhook(req.body)) {
      if (alreadyProcessed(m.wamid)) continue;
      handleInbound(m);
    }
  });

  // ---------------- public links ----------------
  app.get('/demo', (_req, res) => {
    const biz = ensureDemoBusiness();
    if (!biz) return res.status(404).send(page('לא נמצא', '<p>ההדגמה לא פעילה.</p>'));
    return res.redirect(302, bookingLink(biz));
  });

  app.get('/b/:code', (req, res) => {
    const biz = Business.byCode(req.params.code);
    if (!biz?.active) return res.status(404).send(page('לא נמצא', '<p>העסק לא נמצא.</p>'));
    return res.redirect(302, bookingLink(biz));
  });

  app.get('/w/:file', (req, res) => {
    const code = req.params.file.replace(/\.js$/, '');
    const biz = Business.byCode(code);
    res.type('application/javascript').set('cache-control', 'public, max-age=300');
    if (!biz?.active) return res.send('/* business not found */');
    return res.send(widgetScript({
      link: bookingLink(biz), name: biz.name, color: biz.widget_color || null,
    }));
  });

  // ---------------- Google Calendar ----------------
  app.get('/google/connect/:token', (req, res) => {
    const biz = Business.byDashboardToken(req.params.token);
    if (!biz) return res.status(404).send(page('שגיאה', '<p>קישור לא תקין.</p>'));
    const url = authUrl(biz);
    if (!url) return res.send(page('יומן גוגל', '<p>חיבור יומן גוגל עוד לא הוגדר במערכת.</p>'));
    return res.redirect(302, url);
  });

  app.get('/google/callback', async (req, res) => {
    const biz = Business.byDashboardToken(String(req.query.state || ''));
    if (!biz || !req.query.code) return res.status(400).send(page('שגיאה', '<p>החיבור לא הושלם. נסו שוב מהקישור בוואטסאפ.</p>'));
    try {
      await exchangeCode(biz, String(req.query.code));
      send('system', biz.owner_phone, { type: 'text', text: '✅ יומן גוגל מחובר! מעכשיו כל תור ייכנס ליומן שלך.' });
      return res.send(page('היומן מחובר', '<div class="ok">✅</div><h1>היומן מחובר!</h1><p>אפשר לסגור את הדף ולחזור לוואטסאפ.</p>'));
    } catch (e) {
      reportError('google', e, biz.name || '');
      return res.status(500).send(page('שגיאה', '<p>משהו השתבש בחיבור. נסו שוב.</p>'));
    }
  });

  // ---------------- WhatsApp Embedded Signup (Coexistence) ----------------
  app.get('/connect/:token', (req, res) => {
    const biz = Business.byDashboardToken(req.params.token);
    if (!biz) return res.status(404).send(page('שגיאה', '<p>קישור לא תקין.</p>'));
    if (!config.whatsapp.signupEnabled) return res.send(page('חיבור וואטסאפ', '<p>החיבור האוטומטי עוד לא הוגדר במערכת.</p>'));
    const html = fs.readFileSync(path.join(PUBLIC, 'connect.html'), 'utf8')
      .replace('__APP_ID__', config.whatsapp.appId)
      .replace('__CONFIG_ID__', config.whatsapp.configId)
      .replace('__API_VERSION__', config.whatsapp.apiVersion)
      .replace('__TOKEN__', biz.dashboard_token)
      .replace('__NAME__', escapeHtml(biz.name || ''));
    return res.type('html').send(html);
  });

  app.post('/api/connect/:token', async (req, res) => {
    const biz = Business.byDashboardToken(req.params.token);
    const { code, phone_number_id: numberId, waba_id: wabaId } = req.body || {};
    if (!biz || !code || !numberId || !wabaId) return res.status(400).json({ error: 'missing' });
    try {
      const v = config.whatsapp.apiVersion;
      const tokRes = await fetch(`https://graph.facebook.com/${v}/oauth/access_token?${new URLSearchParams({
        client_id: config.whatsapp.appId, client_secret: config.whatsapp.appSecret, code,
      })}`);
      const tok = await tokRes.json();
      if (!tokRes.ok) throw new Error(tok.error?.message || 'token exchange failed');
      const auth = { authorization: `Bearer ${tok.access_token}` };
      const sub = await fetch(`https://graph.facebook.com/${v}/${wabaId}/subscribed_apps`, { method: 'POST', headers: auth });
      if (!sub.ok) reportError('connect', `subscribe failed: ${await sub.text()}`, biz.name || '');
      const info = await (await fetch(`https://graph.facebook.com/${v}/${numberId}?fields=display_phone_number,verified_name`, { headers: auth })).json();
      Business.update(biz.id, {
        wa_mode: 'own', wa_number_id: String(numberId), waba_id: String(wabaId), wa_token: tok.access_token,
        wa_display_number: String(info.display_phone_number || biz.phone || '').replace(/\D/g, ''),
      });
      send('system', biz.owner_phone, { type: 'text', text: '✅ הוואטסאפ של העסק מחובר! לחץ "סיימתי" בשיחה כדי להמשיך.' });
      return res.json({ ok: true });
    } catch (e) {
      reportError('connect', e, biz.name || '');
      return res.status(500).json({ error: e.message });
    }
  });

  // ---------------- dashboard ----------------
  app.get('/d/:token', (req, res) => {
    if (!Business.byDashboardToken(req.params.token)) return res.status(404).send(page('לא נמצא', '<p>קישור לא תקין.</p>'));
    return res.sendFile(path.join(PUBLIC, 'dashboard.html'));
  });

  const dash = express.Router({ mergeParams: true });
  dash.use((req, res, next) => {
    const biz = Business.byDashboardToken(req.params.token);
    if (!biz) return res.status(404).json({ error: 'not found' });
    if (biz.is_demo && req.method !== 'GET') return res.status(403).json({ error: 'demo' });
    req.biz = biz;
    return next();
  });

  dash.get('/', (req, res) => {
    const b = req.biz;
    const today = localNow().date;
    res.json({
      today,
      business: {
        name: b.name, address: b.address, phone: b.phone, code: b.code, show_prices: Boolean(b.show_prices),
        reminder_hour: b.reminder_hour, noanswer_alert_hour: b.noanswer_alert_hour, summary_hour: b.summary_hour,
        slot_step: b.slot_step, waitlist_min_lead: b.waitlist_min_lead, wa_mode: b.wa_mode, active: Boolean(b.active),
        onboarding_step: b.onboarding_step, widget_color: b.widget_color, is_demo: Boolean(b.is_demo),
      },
      services: Services.list(b.id),
      hours: Hours.list(b.id),
      overrides: Hours.overrides(b.id),
      closures: Closures.upcoming(b.id, today),
      links: {
        public: publicLink(b), whatsapp: bookingLink(b), widget: widgetSnippet(b), dashboard: dashboardLink(b),
      },
      google: { enabled: config.google.enabled, connected: isConnected(b), connectUrl: connectLink(b) },
    });
  });

  dash.get('/week', async (req, res) => {
    const b = req.biz;
    const start = /^\d{4}-\d{2}-\d{2}$/.test(req.query.start || '') ? req.query.start : localNow().date;
    const count = Math.min(31, Math.max(1, Number(req.query.days) || 7));
    const end = addDays(start, count - 1);
    const days = [];
    for (let i = 0; i < count; i++) {
      const date = addDays(start, i);
      days.push({ date, hours: hoursFor(b, date), closures: Closures.forDate(b.id, date) });
    }
    // The demo dashboard is public: people who tried the demo are anonymized.
    const hide = (a) => b.is_demo && a.source !== 'seed';
    const appts = Appointments.range(b.id, start, end).map((a) => ({
      id: a.id, date: a.date, start: a.start_min, end: a.end_min, status: a.status, cancelled_by: a.cancelled_by,
      customer: hide(a) ? 'לקוח מההדגמה' : a.customer_name, phone: hide(a) ? null : a.customer_phone,
      service: a.service_name, price: a.service_price,
      reminder_sent: Boolean(a.reminder_sent_at),
    }));
    res.json({ start, days, appointments: appts });
  });

  dash.put('/business', (req, res) => {
    const allowed = ['name', 'address', 'phone', 'show_prices', 'reminder_hour', 'noanswer_alert_hour', 'summary_hour', 'slot_step', 'waitlist_min_lead', 'widget_color'];
    const fields = {};
    for (const k of allowed) {
      if (!(k in req.body)) continue;
      let v = req.body[k];
      if (k === 'show_prices') v = v ? 1 : 0;
      else if (['reminder_hour', 'noanswer_alert_hour', 'summary_hour', 'slot_step', 'waitlist_min_lead'].includes(k)) {
        v = Math.max(0, Math.min(24 * 60, Number(v) || 0));
        if (k === 'slot_step') v = [5, 10, 15, 20, 30, 60].includes(v) ? v : 15;
      } else if (k === 'widget_color') v = /^#[0-9a-f]{6}$/i.test(v || '') ? v : null;
      else v = v == null ? null : String(v).slice(0, 200);
      fields[k] = v;
    }
    Business.update(req.biz.id, fields);
    res.json({ ok: true });
  });

  dash.put('/hours', (req, res) => {
    const list = Array.isArray(req.body) ? req.body : [];
    const b = req.biz;
    for (let wd = 0; wd < 7; wd++) {
      const h = list.find((x) => Number(x.weekday) === wd);
      if (h && Number(h.close) > Number(h.open)) Hours.set(b.id, wd, Number(h.open), Number(h.close));
      else Hours.remove(b.id, wd);
    }
    // explicit weekly hours replace older "from date" overrides
    run('DELETE FROM hour_overrides WHERE business_id = ?', b.id);
    res.json({ ok: true });
  });

  dash.post('/services', (req, res) => {
    const { name, price, duration } = req.body || {};
    if (!name) return res.status(400).json({ error: 'name' });
    const s = Services.add(req.biz.id, String(name).slice(0, 60), price === '' || price == null ? null : Number(price), Number(duration) || 30, 99);
    res.json(s);
  });

  dash.put('/services/:id', (req, res) => {
    const s = Services.byId(Number(req.params.id));
    if (!s || s.business_id !== req.biz.id) return res.status(404).json({ error: 'not found' });
    const f = {};
    if ('name' in req.body) f.name = String(req.body.name).slice(0, 60);
    if ('price' in req.body) f.price = req.body.price === '' || req.body.price == null ? null : Number(req.body.price);
    if ('duration' in req.body) f.duration = Math.max(5, Number(req.body.duration) || 30);
    res.json(Services.update(s.id, f));
  });

  dash.delete('/services/:id', (req, res) => {
    const s = Services.byId(Number(req.params.id));
    if (!s || s.business_id !== req.biz.id) return res.status(404).json({ error: 'not found' });
    Services.remove(s.id);
    res.json({ ok: true });
  });

  dash.post('/closures', (req, res) => {
    const { date, from, to, note } = req.body || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return res.status(400).json({ error: 'date' });
    Closures.add(req.biz.id, date, from === '' || from == null ? null : Number(from), to === '' || to == null ? null : Number(to), note || null);
    res.json({ ok: true });
  });

  dash.delete('/closures/:id', (req, res) => {
    Closures.remove(req.biz.id, Number(req.params.id));
    res.json({ ok: true });
  });

  dash.get('/slots', async (req, res) => {
    const s = Services.byId(Number(req.query.service));
    if (!s || s.business_id !== req.biz.id || !/^\d{4}-\d{2}-\d{2}$/.test(req.query.date || '')) return res.json({ slots: [] });
    res.json({ slots: await freeSlots(req.biz, s, req.query.date) });
  });

  dash.post('/appointments', async (req, res) => {
    const { service, date, start, name, phone } = req.body || {};
    const s = Services.byId(Number(service));
    let p = String(phone || '').replace(/\D/g, '');
    if (p.startsWith('0')) p = `972${p.slice(1)}`;
    if (!s || s.business_id !== req.biz.id || !p || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return res.status(400).json({ error: 'missing' });
    const customer = Customers.ensure(req.biz.id, p, name || null);
    try {
      const appt = await book(req.biz, customer, s, date, Number(start), { source: 'dashboard', notifyOwner: false });
      return res.json({ ok: true, id: appt.id });
    } catch (e) {
      if (e instanceof SlotTakenError) return res.status(409).json({ error: 'taken' });
      throw e;
    }
  });

  dash.post('/appointments/:id/cancel', async (req, res) => {
    const a = Appointments.full(Number(req.params.id));
    if (!a || a.business_id !== req.biz.id) return res.status(404).json({ error: 'not found' });
    await cancel(req.biz, a.id, 'owner');
    if (req.body?.notify !== false) {
      await toCustomer(req.biz, a.customer_phone, {
        type: 'buttons',
        text: `היי${a.customer_name ? ` ${a.customer_name}` : ''}, התור שלך ${fmtDayShort(a.date, localNow().date)} ב־${fmtTime(a.start_min)} בוטל על ידי העסק 🙏 אפשר לקבוע מחדש:`,
        buttons: [{ id: 'c:book', title: 'קביעת תור חדש' }],
      });
    }
    res.json({ ok: true });
  });

  dash.post('/appointments/:id/confirm', (req, res) => {
    const a = Appointments.byId(Number(req.params.id));
    if (!a || a.business_id !== req.biz.id) return res.status(404).json({ error: 'not found' });
    Appointments.update(a.id, { status: 'confirmed', confirmed_at: clock.now() });
    res.json({ ok: true });
  });

  app.use('/api/d/:token', dash);

  // ---------------- simulator (demo + testing) ----------------
  const simAllowed = (req) => {
    if (config.whatsapp.mode === 'sim' && !config.adminToken) return true;
    return Boolean(config.adminToken) && (req.query.key === config.adminToken || req.get('x-admin-key') === config.adminToken);
  };
  app.get('/sim', (req, res) => (simAllowed(req) ? res.sendFile(path.join(PUBLIC, 'sim.html')) : res.sendStatus(403)));
  const sim = express.Router();
  sim.use((req, res, next) => (simAllowed(req) ? next() : res.sendStatus(403)));
  sim.get('/state', (_req, res) => {
    res.json({
      mode: config.whatsapp.mode,
      ai: config.ai.enabled,
      systemNumber: config.whatsapp.systemDisplayNumber,
      clockOffsetMin: Math.round(clock.getOffset() / 60000),
      now: localNow(),
      businesses: Business.list().map((b) => ({
        id: b.id, name: b.name, code: b.code, owner: b.owner_phone, active: Boolean(b.active), step: b.onboarding_step,
        channel: b.wa_mode === 'own' ? b.wa_number_id : 'system', number: customerNumber(b), prefill: prefillText(b),
        dashboard: dashboardLink(b), publicLink: publicLink(b),
      })),
    });
  });
  sim.get('/chat', (req, res) => res.json(history(String(req.query.channel), String(req.query.phone))));
  sim.post('/send', async (req, res) => {
    const { channel, phone, name, text, replyId } = req.body || {};
    if (!channel || !phone) return res.status(400).json({ error: 'missing' });
    await handleInbound({ channel: channel === 'system' ? 'system' : channel, from: String(phone).replace(/\D/g, ''), name: name || null, text: text || '', replyId: replyId || null });
    res.json({ ok: true });
  });
  sim.post('/clock', async (req, res) => {
    const add = Number(req.body?.addMinutes || 0);
    if (req.body?.reset) clock.setOffset(0);
    else clock.setOffset(clock.getOffset() + add * 60000);
    await tick();
    res.json({ offsetMin: Math.round(clock.getOffset() / 60000), now: localNow() });
  });
  sim.post('/tick', async (_req, res) => { await tick(); res.json({ ok: true }); });
  sim.get('/events', (req, res) => {
    res.set({ 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.flushHeaders();
    const onMsg = (m) => res.write(`data: ${JSON.stringify(m)}\n\n`);
    bus.on('message', onMsg);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { bus.off('message', onMsg); clearInterval(ping); });
  });
  app.use('/sim/api', sim);

  app.get(['/', '/index.html'], (_req, res) => {
    const wa = chatLink('system', config.whatsapp.systemDisplayNumber, 'היי, אני בעל עסק ורוצה להתחיל', 'owner');
    const sim = config.demoEnabled
      ? '<a class="ghost" href="/demo">לנסות הדגמה כלקוח</a>'
      : config.whatsapp.mode === 'sim' ? '<a class="ghost" href="/sim">לנסות בסימולטור</a>' : '';
    const html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').replaceAll('__WA_LINK__', wa).replace('__SIM_LINK__', sim);
    res.type('html').send(html);
  });

  app.use(express.static(PUBLIC, { index: false }));

  app.use((err, req, res, _next) => {
    reportError('http', err, `${req.method} ${req.path.replace(/\/(d|api\/d|connect|api\/connect|google\/connect)\/[^/]+/, '/$1/…')}`);
    res.status(500).json({ error: 'server error' });
  });
  return app;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page(title, body) {
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><style>
body{font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;background:#f6f7f9;color:#1d2433;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px;text-align:center}
main{background:#fff;border-radius:20px;padding:36px 28px;max-width:420px;box-shadow:0 6px 30px rgba(0,0,0,.06)}
.ok{font-size:48px}h1{font-size:22px;margin:8px 0}p{color:#5b6475;line-height:1.6}
</style></head><body><main>${body}</main></body></html>`;
}

// ---------------- start ----------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  openDb();
  ensureDemoBusiness();
  installProcessHandlers();
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`tor-bot listening on :${config.port} (whatsapp: ${config.whatsapp.mode}, ai: ${config.ai.enabled ? 'on' : 'off'})`);
    if (config.whatsapp.mode === 'sim') console.log(`simulator: ${config.baseUrl}/sim`);
  });
  startScheduler();
}
