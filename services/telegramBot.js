// Bot Telegram dengan LONG POLLING (getUpdates berulang), tanpa webhook.
const config = require('../config/config');
const telegram = require('./telegram.service');
const notifikasi = require('./notifikasi.service');

const { escapeHtml: e } = telegram;

// Command administratif: hanya untuk chat dengan ID sama dengan TELEGRAM_CHAT_ID
const KHUSUS_ADMIN = new Set(['stok', 'pesanan']);

const adalahAdmin = (chatId) =>
  Boolean(config.TELEGRAM_CHAT_ID) && String(chatId) === String(config.TELEGRAM_CHAT_ID);

// "/stok", "/stok@nama_bot", "/stok argumen" -> "stok"
const bacaCommand = (teks) => {
  const m = String(teks || '').match(/^\/(\w+)(?:@\w+)?(?:\s|$)/);
  return m ? m[1].toLowerCase() : null;
};

// Lazy require supaya file ini bisa dites tanpa koneksi database
const dataAplikasi = () => ({
  ambilProduk: () => require('../models/produkModel').getAll(),
  ambilPesananTerbaru: (n) => require('../models/pesananModel').listTerbaru(n),
});

const handler = {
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

const tanganiPesan = async (msg, deps = {}) => {
  const kirim = deps.kirim || ((chatId, teks) => telegram.kirimPesan(teks, chatId));
  const data = deps.data || dataAplikasi();

  const command = bacaCommand(msg && msg.text);
  if (!command) return null; // teks biasa diabaikan

  const chatId = msg.chat.id;
  const admin = adalahAdmin(chatId);

  let balasan;
  if (!handler[command]) {
    balasan = 'Perintah tidak dikenal. Ketik /bantuan untuk melihat daftar perintah.';
  } else if (KHUSUS_ADMIN.has(command) && !admin) {
    balasan = 'Maaf, perintah ini hanya untuk admin.';
  } else {
    try {
      balasan = await handler[command]({ chatId, admin, data });
    } catch (err) {
      console.error(`[bot] Command /${command} gagal:`, err.message);
      balasan = 'Maaf, terjadi kesalahan saat mengambil data dari aplikasi.';
    }
  }

  await kirim(chatId, balasan);
  return balasan;
};

const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// offset = update_id terakhir + 1, supaya update yang sudah diproses tidak datang lagi
const mulaiPolling = async () => {
  let offset = 0;
  let jeda = 1000;

  for (;;) {
    try {
      const updates = await telegram.getUpdates(offset, 30);
      jeda = 1000;
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) {
          await tanganiPesan(u.message).catch((err) => console.error('[bot] Gagal membalas:', err.message));
        }
      }
    } catch (err) {
      if (err.status === 401) throw new Error('Token bot ditolak Telegram (401). Periksa TELEGRAM_BOT_TOKEN di .env.');
      if (err.status === 409) {
        console.error('[bot] Konflik 409: ada proses polling lain yang memakai token ini. Pastikan hanya satu "npm run bot" yang aktif.');
      } else {
        console.error('[bot] Polling gagal, mencoba lagi:', err.message);
      }
      await tunggu(jeda);
      jeda = Math.min(jeda * 2, 30000);
    }
  }
};

const jalankanBot = async () => {
  if (!config.TELEGRAM_BOT_TOKEN) {
    throw new Error('TELEGRAM_BOT_TOKEN belum diisi di .env');
  }
  const me = await telegram.getMe();
  await telegram.hapusWebhook();
  console.log(`Bot @${me.username} berjalan dengan long polling. Tekan Ctrl+C untuk berhenti.`);
  if (!config.TELEGRAM_CHAT_ID) {
    console.warn('TELEGRAM_CHAT_ID belum diisi: command admin ditolak untuk semua orang. Kirim /start ke bot untuk melihat Chat ID.');
  }
  return mulaiPolling();
};

module.exports = { bacaCommand, adalahAdmin, tanganiPesan, mulaiPolling, jalankanBot };