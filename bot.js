// Menjalankan Telegram Bot (long polling) sebagai proses terpisah dari web server.
// Jalankan: npm run bot (di terminal lain, selain "npm start")
const { jalankanBot } = require('./services/telegramBot');

jalankanBot().catch((err) => {
  console.error('Bot berhenti:', err.message);
  process.exit(1);
});