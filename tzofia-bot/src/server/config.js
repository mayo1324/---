// הגדרות מקובץ .env או ממשתני סביבה. ראו .env.example.

import fs from 'node:fs';
import { defaultBusiness } from '../core/business.js';

export function loadEnvFile(file = '.env') {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const bool = (v) => /^(1|true|yes|on)$/i.test(String(v || ''));
const list = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

export function loadConfig(env = process.env) {
  const business = {
    ...defaultBusiness,
    depositInstructions: env.DEPOSIT_INSTRUCTIONS || '',
    googleReviewUrl: env.GOOGLE_REVIEW_URL || '',
  };
  return {
    port: Number(env.PORT || 3000),
    dbFile: env.DB_FILE || './data/bot.sqlite',
    adminPhones: list(env.ADMIN_PHONES),
    whatsapp: {
      token: env.WHATSAPP_TOKEN || '',
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || '',
      verifyToken: env.WHATSAPP_VERIFY_TOKEN || '',
      appSecret: env.WHATSAPP_APP_SECRET || '',
      graphVersion: env.WHATSAPP_GRAPH_VERSION || 'v23.0',
      language: env.WHATSAPP_TEMPLATE_LANGUAGE || 'he',
    },
    morning: {
      apiId: env.MORNING_API_ID || '',
      apiSecret: env.MORNING_API_SECRET || '',
      sandbox: bool(env.MORNING_SANDBOX),
      documentType: Number(env.MORNING_DOCUMENT_TYPE || 400),
      paymentType: Number(env.MORNING_PAYMENT_TYPE || 4),
    },
    claude: {
      enabled: Boolean(env.ANTHROPIC_API_KEY) && !bool(env.CLAUDE_DISABLED),
      apiKey: env.ANTHROPIC_API_KEY || '',
      model: env.CLAUDE_MODEL || 'claude-opus-5-5',
    },
    schedulerMinutes: Number(env.SCHEDULER_MINUTES || 5),
    demoPage: !bool(env.DISABLE_DEMO_PAGE),
    business,
  };
}

export function configProblems(cfg) {
  const problems = [];
  if (!cfg.whatsapp.token) problems.push('חסר WHATSAPP_TOKEN');
  if (!cfg.whatsapp.phoneNumberId) problems.push('חסר WHATSAPP_PHONE_NUMBER_ID');
  if (!cfg.whatsapp.verifyToken) problems.push('חסר WHATSAPP_VERIFY_TOKEN');
  if (!cfg.whatsapp.appSecret) problems.push('חסר WHATSAPP_APP_SECRET (בלי זה לא נבדקת החתימה של מטא)');
  if (!cfg.adminPhones.length) problems.push('חסר ADMIN_PHONES (המספר של הצלמת)');
  return problems;
}
