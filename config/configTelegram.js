// config/configTelegram.js
// Konfigurasi terpusat untuk integrasi Telegram Bot.
require('dotenv').config();

const configTelegram = {
  apiBaseUrl: 'https://api.telegram.org',
  botToken: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
  chatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
  pollingTimeoutSeconds: Number(process.env.TELEGRAM_POLLING_TIMEOUT) || 30,
  requestTimeoutMs: Number(process.env.TELEGRAM_REQUEST_TIMEOUT_MS) || 10000,
  adminCommands: new Set(['stok', 'pesanan']),

  /**
   * Mengambil token bot Telegram terbaru dari environment.
   * @returns {string} Token bot Telegram.
   */
  getToken() {
    return (process.env.TELEGRAM_BOT_TOKEN || this.botToken || '').trim();
  },

  /**
   * Mengambil Chat ID admin terbaru dari environment.
   * @returns {string} Chat ID admin Telegram.
   */
  getChatId() {
    return (process.env.TELEGRAM_CHAT_ID || this.chatId || '').trim();
  },

  /**
   * Memeriksa apakah konfigurasi dasar bot Telegram sudah terisi.
   * @returns {{ valid: boolean, hasToken: boolean, hasChatId: boolean, warnings: string[] }}
   */
  validate() {
    const token = this.getToken();
    const chatId = this.getChatId();
    const warnings = [];

    if (!token || token === 'ISI_TOKEN_DARI_BOTFATHER') {
      warnings.push('TELEGRAM_BOT_TOKEN belum diisi atau masih menggunakan placeholder.');
    }
    if (!chatId || chatId === 'ISI_CHAT_ID_ADMIN') {
      warnings.push('TELEGRAM_CHAT_ID belum diisi: notifikasi dan command admin tidak akan aktif.');
    }

    return {
      valid: warnings.length === 0,
      hasToken: Boolean(token && token !== 'ISI_TOKEN_DARI_BOTFATHER'),
      hasChatId: Boolean(chatId && chatId !== 'ISI_CHAT_ID_ADMIN'),
      warnings,
    };
  },

  /**
   * Memeriksa apakah chatId pengirim merupakan admin Telegram terdaftar.
   * @param {string|number} incomingChatId - Chat ID pengirim pesan.
   * @returns {boolean} True jika cocok dengan TELEGRAM_CHAT_ID.
   */
  isAdminChat(incomingChatId) {
    const adminChatId = this.getChatId();
    return Boolean(adminChatId) && String(incomingChatId) === String(adminChatId);
  },
};

module.exports = configTelegram;
