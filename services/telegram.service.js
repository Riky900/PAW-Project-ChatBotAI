// Satu-satunya tempat yang berbicara langsung dengan Telegram Bot API (prinsip DRY).
const config = require('../config/config');

const API = 'https://api.telegram.org';

class TelegramError extends Error {
  constructor(kode, message, status) {
    super(message);
    this.name = 'TelegramError';
    this.kode = kode;
    this.status = status;
  }
}

const token = () => config.TELEGRAM_BOT_TOKEN;

// Token tidak boleh bocor ke log atau pesan error
const sembunyikanToken = (teks) => {
  const t = token();
  return t ? String(teks).split(t).join('***') : String(teks);
};

// Pesan dikirim dengan parse_mode HTML, jadi input pengguna harus di-escape
const escapeHtml = (teks) =>
  String(teks ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const panggil = async (method, body = {}, { timeoutMs = 10000 } = {}) => {
  if (!token()) throw new TelegramError('TOKEN_MISSING', 'TELEGRAM_BOT_TOKEN belum diisi di .env');

  let res;
  try {
    res = await fetch(`${API}/bot${token()}/${method}`, {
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

const kirimPesan = async (teks, chatId = config.TELEGRAM_CHAT_ID) => {
  if (!chatId) throw new TelegramError('CHAT_ID_MISSING', 'TELEGRAM_CHAT_ID belum diisi di .env');
  return panggil('sendMessage', {
    chat_id: chatId,
    text: teks,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
};

// Untuk notifikasi dari proses bisnis. TIDAK PERNAH melempar error,
// jadi kalau Telegram gagal, proses bisnis tetap berhasil.
const kirimNotifikasi = async (teks) => {
  try {
    await kirimPesan(teks);
    return true;
  } catch (err) {
    console.warn('[telegram] Notifikasi gagal dikirim:', sembunyikanToken(err.message));
    return false;
  }
};

// Long polling: Telegram menahan permintaan sampai ada update baru atau timeout habis
const getUpdates = (offset, timeoutDetik = 30) =>
  panggil(
    'getUpdates',
    { offset, timeout: timeoutDetik, allowed_updates: ['message'] },
    { timeoutMs: (timeoutDetik + 10) * 1000 }
  );

const getMe = () => panggil('getMe');
const hapusWebhook = () => panggil('deleteWebhook');

module.exports = {
  TelegramError, escapeHtml, panggil, kirimPesan, kirimNotifikasi, getUpdates, getMe, hapusWebhook,
};