// Central configuration. Everything comes from environment variables so the
// same code runs locally (simulator mode) and in production (real WhatsApp).

const env = process.env;

export const config = {
  port: Number(env.PORT || 3000),
  // Render sets RENDER_EXTERNAL_URL automatically, so BASE_URL is optional there.
  baseUrl: (env.BASE_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${env.PORT || 3000}`).replace(/\/$/, ''),
  dbPath: env.DB_PATH || './data/app.db',
  timezone: env.TIMEZONE || 'Asia/Jerusalem',

  // Admin password for the simulator and the system admin page.
  adminToken: env.ADMIN_TOKEN || '',
  // System admin's WhatsApp (digits, e.g. 9725...) – gets an alert when something fails.
  adminPhone: (env.ADMIN_PHONE || '').replace(/\D/g, '').replace(/^0/, '972'),

  whatsapp: {
    // "sim" keeps everything inside the app (simulator page). "cloud" talks to Meta.
    mode: env.WHATSAPP_MODE || (env.WHATSAPP_TOKEN ? 'cloud' : 'sim'),
    token: env.WHATSAPP_TOKEN || '',
    apiVersion: env.WHATSAPP_API_VERSION || 'v21.0',
    verifyToken: env.WHATSAPP_VERIFY_TOKEN || 'tor-bot-verify',
    appSecret: env.WHATSAPP_APP_SECRET || '',
    // Phone number id + display number of the system number (owners talk to it).
    systemNumberId: env.WHATSAPP_SYSTEM_NUMBER_ID || 'system',
    systemDisplayNumber: (env.WHATSAPP_SYSTEM_NUMBER || '972500000000').replace(/\D/g, ''),
    // Embedded Signup (Coexistence): Meta app id/secret + Facebook Login for Business config id.
    appId: env.META_APP_ID || '',
    configId: env.META_CONFIG_ID || '',
    get signupEnabled() { return Boolean(this.appId && this.configId && this.appSecret); },
    // Approved template names for messages outside the 24h window.
    templates: {
      reminder: env.WA_TEMPLATE_REMINDER || 'appointment_reminder',
      waitlist: env.WA_TEMPLATE_WAITLIST || 'waitlist_slot_open',
      ownerAlert: env.WA_TEMPLATE_OWNER_ALERT || 'owner_alert',
      language: env.WA_TEMPLATE_LANGUAGE || 'he',
    },
  },

  ai: {
    apiKey: env.ANTHROPIC_API_KEY || '',
    model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    enabled: Boolean(env.ANTHROPIC_API_KEY) && env.AI_DISABLED !== '1',
  },

  google: {
    clientId: env.GOOGLE_CLIENT_ID || '',
    clientSecret: env.GOOGLE_CLIENT_SECRET || '',
    get enabled() { return Boolean(this.clientId && this.clientSecret); },
  },

  // Demo business at /demo (a link to send to business owners).
  demoEnabled: env.DEMO_ENABLED !== '0',
  // Free trial for new businesses.
  trialDays: Number(env.TRIAL_DAYS || 60),
  priceText: env.PRICE_TEXT || '₪99 לחודש',

  scheduler: {
    intervalMs: Number(env.SCHEDULER_INTERVAL_MS || 60_000),
  },
};
