// services/telegram.service.js
// Satu-satunya layanan yang berkomunikasi langsung dengan Telegram Bot API (prinsip DRY).
const configTelegram = require('../config/configTelegram');

class TelegramError extends Error {
  constructor(kode, message, status) {
    super(message);
    this.name = 'TelegramError';
    this.kode = kode;
    this.status = status;
  }
}

const token = () => configTelegram.getToken();

// Token tidak boleh bocor ke log atau pesan error
const sembunyikanToken = (teks) => {
  const t = token();
  return t ? String(teks).split(t).join('***') : String(teks);
};

/**
 * Meng-escape karakter HTML agar aman dikirim dengan parse_mode HTML Telegram.
 * @param {string|number} teks - Teks mentah.
 * @returns {string} Teks yang sudah aman dari injeksi tag HTML.
 */
const escapeHtml = (teks) =>
  String(teks ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Memanggil method Telegram Bot API melalui HTTP POST.
 * @param {string} method - Nama method Bot API (misal: sendMessage, getUpdates, getMe).
 * @param {Object} [body={}] - Payload JSON request.
 * @param {Object} [options={}] - Opsi tambahan ({ timeoutMs }).
 * @returns {Promise<any>} Properti `result` dari respons Telegram.
 */
const panggil = async (method, body = {}, { timeoutMs = configTelegram.requestTimeoutMs } = {}) => {
  if (!token()) throw new TelegramError('TOKEN_MISSING', 'TELEGRAM_BOT_TOKEN belum diisi di .env');

  let res;
  try {
    res = await fetch(`${configTelegram.apiBaseUrl}/bot${token()}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new TelegramError('NETWORK', sembunyikanToken(`Tidak bisa menghubungi Telegram: ${err.message}`));
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.ok) {
    const alasan = (data && data.description) || `HTTP ${res.status}`;
    throw new TelegramError('HTTP_ERROR', sembunyikanToken(`Telegram menolak ${method}: ${alasan}`), res.status);
  }
  return data.result;
};

/**
 * Mengirim pesan HTML ke chat Telegram tertentu.
 * @param {string} teks - Isi pesan berformat HTML.
 * @param {string|number} [chatId] - Chat ID tujuan (default: TELEGRAM_CHAT_ID).
 * @returns {Promise<Object>} Objek pesan terkirim dari Telegram.
 */
const kirimPesan = async (teks, chatId = configTelegram.getChatId()) => {
  if (!chatId) throw new TelegramError('CHAT_ID_MISSING', 'TELEGRAM_CHAT_ID belum diisi di .env');
  return panggil('sendMessage', {
    chat_id: chatId,
    text: teks,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
};

/**
 * Mengirim notifikasi dari proses bisnis. Tidak pernah melempar error ke pemanggil.
 * @param {string} teks - Pesan notifikasi.
 * @returns {Promise<boolean>} True jika berhasil terkirim, false jika gagal.
 */
const kirimNotifikasi = async (teks) => {
  try {
    await kirimPesan(teks);
    return true;
  } catch (err) {
    console.warn('[telegram] Notifikasi gagal dikirim:', sembunyikanToken(err.message));
    return false;
  }
};

/**
 * Mengambil update pesan masuk melalui long polling.
 * @param {number} offset - ID update terakhir + 1.
 * @param {number} [timeoutDetik] - Durasi long polling dalam detik.
 * @returns {Promise<Array<Object>>} Daftar objek update Telegram.
 */
const getUpdates = (offset, timeoutDetik = configTelegram.pollingTimeoutSeconds) =>
  panggil(
    'getUpdates',
    { offset, timeout: timeoutDetik, allowed_updates: ['message'] },
    { timeoutMs: (timeoutDetik + 10) * 1000 }
  );

const getMe = () => panggil('getMe');
const hapusWebhook = () => panggil('deleteWebhook');

module.exports = {
  TelegramError,
  escapeHtml,
  panggil,
  kirimPesan,
  kirimNotifikasi,
  getUpdates,
  getMe,
  hapusWebhook,
};
