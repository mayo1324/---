// Error alerts to the system admin on WhatsApp (ADMIN_PHONE).
// The same error is sent at most once every 30 minutes, so a recurring
// failure doesn't flood the chat.

import { config } from './config.js';
import { send, setSendErrorHook } from './channels/whatsapp.js';
import { clock, localNow, fmtTime } from './time.js';

const WINDOW_MS = 30 * 60 * 1000;
const lastSent = new Map(); // key -> { at, suppressed }

const LABELS = {
  router: 'טיפול בהודעה נכשל',
  scheduler: 'משימה מתוזמנת נכשלה (תזכורות/סיכום)',
  whatsapp: 'שליחת הודעת וואטסאפ נכשלה',
  calendar: 'בעיה ביומן גוגל',
  ai: 'קריאת AI נכשלה (עבר לחוקים)',
  connect: 'חיבור וואטסאפ של עסק נכשל',
  google: 'חיבור יומן גוגל נכשל',
  http: 'שגיאת שרת',
  process: 'שגיאה לא צפויה בשרת',
};

function errText(err) {
  if (!err) return '';
  if (typeof err === 'string') return err;
  const firstFrame = (err.stack || '').split('\n').find((l) => l.includes('/src/'))?.trim();
  return [err.message, firstFrame].filter(Boolean).join('\n');
}

/**
 * Log an error and alert the admin. `details` is a short context line
 * (business name, phone…). Never throws.
 */
export function reportError(source, err, details = '') {
  console.error(`[${source}]`, details, err);
  const admin = config.adminPhone;
  if (!admin) return;
  try {
    const message = errText(err);
    const key = `${source}|${message.split('\n')[0].slice(0, 120)}`;
    const prev = lastSent.get(key);
    const now = clock.now();
    if (prev && now - prev.at < WINDOW_MS) {
      prev.suppressed += 1;
      return;
    }
    const repeats = prev?.suppressed ? `\n(קרה עוד ${prev.suppressed} פעמים מאז ההתראה הקודמת)` : '';
    lastSent.set(key, { at: now, suppressed: 0 });
    const text = [
      `🚨 ${LABELS[source] || source} · ${fmtTime(localNow().minutes)}`,
      details ? `📍 ${details}` : null,
      message ? `\`\`\`${message.slice(0, 700)}\`\`\`` : null,
    ].filter(Boolean).join('\n') + repeats;
    send('system', admin, {
      type: 'text',
      text,
      template: { name: config.whatsapp.templates.ownerAlert, params: [text.replace(/\n+/g, ' | ').slice(0, 1000)] },
    }).catch(() => {});
  } catch (e) {
    console.error('[alerts] failed', e);
  }
}

// WhatsApp send failures are reported here (except failures sending to the admin itself).
setSendErrorHook((channel, to, err) => {
  if (to === config.adminPhone) return;
  reportError('whatsapp', err, `ערוץ ${channel} → ${to}`);
});

/** A plain update to the admin (new signup, trial ending). Never throws. */
export function notifyAdmin(text) {
  const admin = config.adminPhone;
  if (!admin) return;
  send('system', admin, {
    type: 'text', text,
    template: { name: config.whatsapp.templates.ownerAlert, params: [text.replace(/\n+/g, ' | ').slice(0, 1000)] },
  }).catch(() => {});
}

export function installProcessHandlers() {
  process.on('unhandledRejection', (e) => reportError('process', e));
  process.on('uncaughtException', (e) => reportError('process', e));
}

export function _resetAlertsForTests() {
  lastSent.clear();
}
