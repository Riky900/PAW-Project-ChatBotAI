// services/chatbot.service.js
// Dipindahkan dari models/chatbotModel.js karena berisi logika layanan AI + fallback lokal, bukan model tabel DB.
const { ai, MODEL_NAME } = require('../config/gemini');
const produkModel = require('../models/produkModel');
const { formatRupiah } = require('../utils/formatter');
const { CHAT_RULES } = require('../utils/rules');

/**
 * Membalas pesan pelanggan menggunakan pencocokan produk lokal, Gemini AI, atau fallback rule-based.
 * @param {string} pesan - Pesan teks dari pengguna.
 * @returns {Promise<string>} Teks balasan chatbot.
 */
const balas = async (pesan) => {
  const teks = String(pesan || '').toLowerCase().trim();

  if (!teks) return 'Silakan ketik pertanyaanmu.';

  // 1. Cek produk lokal terlebih dahulu
  const p = await produkModel.cariDalamTeks(teks);
  if (p) {
    return `${p.nama}: ${formatRupiah(p.harga)}, stok tersedia ${p.stok} unit.\nDeskripsi: ${p.deskripsi}`;
  }

  // 2. Panggil Gemini API dengan membawa data katalog produk dari database
  try {
    const semuaProduk = await produkModel.getAll();
    const katalogTeks = semuaProduk
      .map(
        (item) =>
          `- ${item.nama} (Kategori: ${item.kategori}, Harga: ${formatRupiah(item.harga)}, Stok: ${item.stok} unit): ${item.deskripsi}`
      )
      .join('\n');

    const prompt = `Anda adalah asisten virtual toko online "ChatBot AI Store".
Gunakan data katalog produk toko kami berikut ini sebagai referensi jika pelanggan bertanya soal produk, rekomendasi, harga, stok, atau spesifikasi:
${katalogTeks}

Jawab pertanyaan pelanggan berikut dengan ramah, singkat, dan natural dalam bahasa Indonesia: "${pesan}"`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
    });

    if (response && response.text) {
      return response.text;
    }
  } catch (error) {
    console.error('Gagal terhubung ke Gemini API, menggunakan mode cerdas lokal:', error.message);
  }

  // 3. Smart Fallback berbasis rule lokal
  if (teks.includes('halo') || teks.includes('hai') || teks.includes('hi')) {
    return 'Halo! Selamat datang di ChatBot AI Store. Ada yang bisa saya bantu terkait produk atau informasi toko kami?';
  }
  if (teks.includes('jam') || teks.includes('buka') || teks.includes('operasional')) {
    return `Chatbot aktif 24 jam. Jam layanan toko: ${CHAT_RULES.jamLayanan}`;
  }
  if (teks.includes('pesanan') || teks.includes('order') || teks.includes('kirim')) {
    return CHAT_RULES.infoCekPesanan;
  }

  return `Terima kasih atas pertanyaannya! Mengenai "${pesan}", tim kami di ChatBot AI Store siap membantu Anda lebih lanjut melalui layanan pelanggan. Ada hal lain yang ingin ditanyakan seputar produk kami?`;
};

module.exports = { balas };
