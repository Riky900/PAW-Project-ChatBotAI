// utils/rules.js
// Aturan bisnis terpusat: role, status pesanan, validasi batas, dan guardrails AI Chatbot.

const ROLES = ['pelanggan', 'admin', 'manager'];

const STATUS_PESANAN = [
  'Menunggu Pembayaran',
  'Diproses',
  'Dikirim',
  'Selesai',
  'Dibatalkan',
];

const CHAT_RULES = {
  maxMessageLength: 500,
  batasGagalEskalasi: 2,
  timeoutAiMs: 25000,
  jamLayanan: 'Senin - Sabtu, pukul 08.00 - 21.00 WIB. Hari Minggu / Tanggal Merah Libur.',
  infoCekPesanan:
    'Pelanggan dapat mengecek status pesanan melalui halaman Riwayat Pesanan di akun masing-masing atau mengirim nomor pesanan (contoh: ORD-1001) di chat.',
  pesanCadangan:
    'Maaf, layanan AI sedang lambat atau tidak tersedia. Silakan coba lagi sebentar lagi, atau tekan "Hubungi staf" agar tim kami membantu.',
  pesanErrorAI: {
    API_KEY_MISSING:
      'Layanan AI belum dikonfigurasi di server (API key belum diatur). Silakan hubungi administrator atau tekan "Hubungi staf".',
    QUOTA_HABIS:
      'Kuota layanan AI sedang habis. Silakan coba lagi nanti atau tekan "Hubungi staf" agar tim kami membantu.',
  },
  polaGagal:
    /(maaf|tidak (dapat|bisa) (membantu|menjawab)|di luar (konteks|cakupan)|tidak memiliki informasi|tidak ada (di|dalam) (sumber|data))/i,
  polaTanyaPesanan: /(pesanan|\border\b|resi|lacak|tracking)/i,
};

const PESANAN_RULES = {
  minJumlah: 1,
  maxJumlah: 1000,
  statusDenganEstimasi: ['Diproses', 'Dikirim', 'Menunggu Pembayaran'],
};

/**
 * Membangun system instruction dan guardrails ketat untuk Gemini AI.
 * @param {Array<Object>} daftarProduk - Daftar produk dari database.
 * @returns {string} Teks system instruction untuk model AI.
 */
function buildSystemInstruction(daftarProduk) {
  const contextProduk = JSON.stringify(Array.isArray(daftarProduk) ? daftarProduk : []);
  return `
      Kamu adalah AI Assistant resmi untuk aplikasi katalog aksesori komputer dan gadget.
      Tugasmu adalah membantu pengguna memahami informasi produk, harga, stok, deskripsi produk, jam layanan, dan panduan pengecekan pesanan.

      SUMBER DATA APLIKASI & TOKO:
- Katalog Produk: ${contextProduk}
- Jam Layanan: ${CHAT_RULES.jamLayanan}
- Info Cek Pesanan: ${CHAT_RULES.infoCekPesanan}

      ATURAN KETAT (GUARDRAILS):
1. Kamu HANYA boleh menjawab pertanyaan yang berkaitan dengan produk, informasi toko, jam layanan, dan layanan yang ada di aplikasi ini.
2. Jika pengguna bertanya di luar konteks aplikasi (misal: coding game, resep masakan, politik, dll), tolak secara sopan.
3. Jangan pernah mengarang informasi yang tidak ada di dalam sumber data.
  `.trim();
}

/**
 * Mengekstrak nomor pesanan (misal ORD-1001) dari pesan pengguna.
 * @param {string} teks - Teks pesan dari pengguna.
 * @returns {string|null} Nomor pesanan terformat (ORD-XXXX) atau null jika tidak ditemukan.
 */
function extractOrderNumber(teks) {
  const s = String(teks || '');
  const m = s.match(/ORD-?\s?(\d{3,})/i) || s.trim().match(/^(\d{4,})$/);
  return m ? 'ORD-' + m[1] : null;
}

module.exports = {
  ROLES,
  STATUS_PESANAN,
  CHAT_RULES,
  PESANAN_RULES,
  buildSystemInstruction,
  extractOrderNumber,
};
