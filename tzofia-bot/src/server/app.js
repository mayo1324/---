// שרת ה-webhook: מקבל הודעות מוואטסאפ, מעביר למנוע, ושולח את התשובות.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBot } from '../core/bot.js';
import { parseWebhook, verifySignature } from './whatsapp.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ config, store, sender, classify = null, morning = null, now = () => Date.now(), log = console.log }) {
  const bot = createBot({
    store, business: config.business, now, adminPhones: config.adminPhones, classify, morning, log,
  });

  // הודעות מאותו מספר מטופלות אחת אחרי השנייה, לפי הסדר.
  const queues = new Map();
  function enqueue(key, job) {
    const prev = queues.get(key) || Promise.resolve();
    const next = prev.then(job, job).finally(() => {
      if (queues.get(key) === next) queues.delete(key);
    });
    queues.set(key, next);
    return next;
  }

  async function deliver(messages) {
    for (const msg of messages) {
      try {
        await sender.send(msg);
      } catch (err) {
        log('send_error', { to: msg.to, kind: msg.kind, error: String(err.message) });
      }
    }
  }

  async function processInbound(m) {
    // וואטסאפ שולחת לפעמים את אותה הודעה פעמיים. מטפלים בכל הודעה פעם אחת.
    if (m.id) {
      if (store.getMeta(`msg:${m.id}`)) return;
      store.setMeta(`msg:${m.id}`, now());
    }
    sender.markRead?.(m.id);
    const out = await bot.handleInbound(m);
    await deliver(out);
  }

  async function tick() {
    try {
      await deliver(bot.runScheduler());
    } catch (err) {
      log('scheduler_error', String(err.stack || err));
    }
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > 2_000_000) { reject(new Error('body too large')); req.destroy(); return; }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  const demoFile = path.join(here, '..', '..', 'demo', 'index.html');
  const coreDir = path.join(here, '..', 'core');

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/webhook') {
        const ok = url.searchParams.get('hub.mode') === 'subscribe'
          && url.searchParams.get('hub.verify_token') === config.whatsapp.verifyToken
          && config.whatsapp.verifyToken;
        res.writeHead(ok ? 200 : 403, { 'Content-Type': 'text/plain' });
        res.end(ok ? url.searchParams.get('hub.challenge') : 'forbidden');
        return;
      }
      if (req.method === 'POST' && url.pathname === '/webhook') {
        const raw = await readBody(req);
        if (!verifySignature(raw, req.headers['x-hub-signature-256'], config.whatsapp.appSecret)) {
          res.writeHead(401).end('bad signature');
          return;
        }
        res.writeHead(200).end('ok'); // עונים מהר למטא, ומטפלים ברקע
        let body;
        try { body = JSON.parse(raw.toString('utf8')); } catch { return; }
        for (const m of parseWebhook(body)) {
          enqueue(m.from, () => processInbound(m)).catch((err) => log('inbound_error', String(err.stack || err)));
        }
        return;
      }
      if (req.method === 'GET' && url.pathname === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/demo') && config.demoPage && fs.existsSync(demoFile)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fs.readFileSync(demoFile));
        return;
      }
      // דף הדמו טוען את מנוע הבוט עצמו (אותם קבצים שהשרת מריץ), כדי שהשיחה בדפדפן תהיה זהה לאמיתית.
      const core = url.pathname.match(/^\/core\/([a-z-]+\.js)$/);
      if (req.method === 'GET' && core && config.demoPage && fs.existsSync(path.join(coreDir, core[1]))) {
        res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' }).end(fs.readFileSync(path.join(coreDir, core[1])));
        return;
      }
      res.writeHead(404).end('not found');
    } catch (err) {
      log('http_error', String(err.stack || err));
      if (!res.headersSent) res.writeHead(500).end('error');
    }
  });

  return { server, bot, tick, processInbound, enqueue };
}
