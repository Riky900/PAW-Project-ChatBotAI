// bot/bot.js
// Entry point dan runner long polling Telegram Bot (terpisah dari web server).
// Jalankan dengan: npm run bot
const configTelegram = require('../config/configTelegram');
const telegram = require('../services/telegram.service');
const { tanganiPesan } = require('../handler/botCommandHandler');

const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Menjalankan loop long polling getUpdates ke Telegram Bot API.
 * @returns {Promise<void>}
 */
const mulaiPolling = async () => {
  let offset = 0;
  let jeda = 1000;

  for (;;) {
    try {
      const updates = await telegram.getUpdates(offset, configTelegram.pollingTimeoutSeconds);
      jeda = 1000;
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) {
          await tanganiPesan(u.message).catch((err) =>
            console.error('[bot] Gagal membalas:', err.message)
          );
        }
      }
    } catch (err) {
      if (err.status === 401) {
        throw new Error('Token bot ditolak Telegram (401). Periksa TELEGRAM_BOT_TOKEN di .env.');
      }
      if (err.status === 409) {
        console.error(
          '[bot] Konflik 409: ada proses polling lain yang memakai token ini. Pastikan hanya satu "npm run bot" yang aktif.'
        );
      } else {
        console.error('[bot] Polling gagal, mencoba lagi:', err.message);
      }
      await tunggu(jeda);
      jeda = Math.min(jeda * 2, 30000);
    }
  }
};

/**
 * Memvalidasi token bot, menghapus webhook lama, dan memulai long polling.
 * @returns {Promise<void>}
 */
const jalankanBot = async () => {
  const status = configTelegram.validate();
  if (!status.hasToken) {
    throw new Error('TELEGRAM_BOT_TOKEN belum diisi di .env');
  }
  const me = await telegram.getMe();
  await telegram.hapusWebhook();
  console.log(`Bot @${me.username} berjalan dengan long polling. Tekan Ctrl+C untuk berhenti.`);
  if (!status.hasChatId) {
    console.warn(
      'TELEGRAM_CHAT_ID belum diisi: command admin ditolak untuk semua orang. Kirim /start ke bot untuk melihat Chat ID.'
    );
  }
  return mulaiPolling();
};

if (require.main === module) {
  jalankanBot().catch((err) => {
    console.error('Bot berhenti:', err.message);
    process.exit(1);
  });
}

module.exports = { mulaiPolling, jalankanBot };
