// handler/botCommandHandler.js
// Handler terpisah untuk seluruh perintah (command) Telegram Bot: /start, /bantuan, /stok, /pesanan.
const configTelegram = require('../config/configTelegram');
const telegram = require('../services/telegram.service');
const notifikasi = require('../utils/notifikasi');

const { escapeHtml: e } = telegram;

/**
 * Memeriksa apakah chatId pengirim adalah admin Telegram.
 * @param {string|number} chatId - ID chat pengirim.
 * @returns {boolean} True jika pengirim adalah admin.
 */
const adalahAdmin = (chatId) => configTelegram.isAdminChat(chatId);

/**
 * Mengekstrak nama command dari teks pesan Telegram (misal "/stok@nama_bot" -> "stok").
 * @param {string} teks - Teks pesan dari pengguna Telegram.
 * @returns {string|null} Nama command dalam huruf kecil atau null jika bukan command.
 */
const bacaCommand = (teks) => {
  const m = String(teks || '').match(/^\/(\w+)(?:@\w+)?(?:\s|$)/);
  return m ? m[1].toLowerCase() : null;
};

// Lazy require supaya handler tetap mudah diuji tanpa koneksi database langsung
const dataAplikasi = () => ({
  ambilProduk: () => require('../models/produkModel').getAll(),
  ambilPesananTerbaru: (n) => require('../models/pesananModel').listTerbaru(n),
});

const commands = {
  start: async ({ chatId, admin }) =>
    [
      '<b>Bot Admin ChatBot AI Store</b>',
      '',
      `Chat ID Anda: <code>${e(chatId)}</code>`,
      admin
        ? 'Status: admin (boleh memakai semua perintah).'
        : 'Status: bukan admin. Isi TELEGRAM_CHAT_ID di .env dengan Chat ID di atas jika ini akun admin.',
      '',
      'Ketik /bantuan untuk daftar perintah.',
    ].join('\n'),

  bantuan: async () =>
    [
      '<b>Daftar perintah</b>',
      '/start - info awal dan Chat ID Anda',
      '/stok - stok produk saat ini (admin)',
      '/pesanan - 5 pesanan terbaru (admin)',
      '/bantuan - tampilkan daftar ini',
    ].join('\n'),

  stok: async ({ data }) => notifikasi.susunDaftarStok(await data.ambilProduk()),

  pesanan: async ({ data }) => notifikasi.susunDaftarPesanan(await data.ambilPesananTerbaru(5)),
};

/**
 * Memproses satu pesan masuk dari Telegram dan mengirim balasan sesuai command.
 * @param {Object} msg - Objek message dari Telegram Update.
 * @param {Object} [deps] - Dependensi opsional untuk dependency injection saat testing.
 * @returns {Promise<string|null>} Teks balasan yang dikirim, atau null jika pesan bukan command.
 */
const tanganiPesan = async (msg, deps = {}) => {
  const kirim = deps.kirim || ((chatId, teks) => telegram.kirimPesan(teks, chatId));
  const data = deps.data || dataAplikasi();

  const command = bacaCommand(msg && msg.text);
  if (!command) return null;

  const chatId = msg.chat.id;
  const admin = adalahAdmin(chatId);

  let balasan;
  if (!commands[command]) {
    balasan = 'Perintah tidak dikenal. Ketik /bantuan untuk melihat daftar perintah.';
  } else if (configTelegram.adminCommands.has(command) && !admin) {
    balasan = 'Maaf, perintah ini hanya untuk admin.';
  } else {
    try {
      balasan = await commands[command]({ chatId, admin, data });
    } catch (err) {
      console.error(`[bot] Command /${command} gagal:`, err.message);
      balasan = 'Maaf, terjadi kesalahan saat mengambil data dari aplikasi.';
    }
  }

  await kirim(chatId, balasan);
  return balasan;
};

module.exports = {
  bacaCommand,
  adalahAdmin,
  commands,
  tanganiPesan,
};
