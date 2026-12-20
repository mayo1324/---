// נקודת הכניסה: npm start

import { loadEnvFile, loadConfig, configProblems } from './config.js';
import { createSqliteStore } from './sqlite-store.js';
import { createWhatsAppClient } from './whatsapp.js';
import { createMorningClient } from './morning.js';
import { createClaudeClassifier } from './claude.js';
import { createApp } from './app.js';

loadEnvFile();
const config = loadConfig();
const log = (event, data) => console.log(JSON.stringify({ at: new Date().toISOString(), event, data }));

const problems = configProblems(config);
if (problems.length) {
  console.error('ההגדרות לא מלאות:\n- ' + problems.join('\n- '));
  console.error('מלאו את הקובץ .env לפי .env.example, והפעילו שוב.');
  process.exit(1);
}

const store = createSqliteStore(config.dbFile);
const sender = createWhatsAppClient({ ...config.whatsapp, log });
const morning = createMorningClient(config.morning);
const classify = config.claude.enabled ? createClaudeClassifier({ ...config.claude, business: config.business, log }) : null;

const app = createApp({ config, store, sender, classify, morning, log });
app.server.listen(config.port, () => {
  log('started', {
    port: config.port,
    morning: Boolean(morning),
    claude: Boolean(classify),
    admins: config.adminPhones.length,
  });
});

const timer = setInterval(app.tick, config.schedulerMinutes * 60_000);
app.tick();

function shutdown() {
  clearInterval(timer);
  app.server.close(() => {
    store.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
