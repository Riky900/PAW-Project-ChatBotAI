// services/gemini.service.js
const { ai, MODEL_NAME } = require('../config/gemini.js');
const produkModel = require('../models/produkModel.js');
const { formatRupiah } = require('../utils/formatter');

const MAKS_PERCOBAAN = 3;       // total percobaan jika Gemini 503 / 429
const JEDA_DASAR_MS = 500;      // jeda antar percobaan: 0,5 dtk, 1 dtk, ...

const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const errorSementara = (error) =>
  error && (error.status === 503 || error.status === 429 ||
    (error.message && error.message.includes('503')));

// Panggil Gemini dengan retry singkat untuk error sementara (server sibuk / kuota per menit)
async function panggilGemini(params) {
  for (let i = 1; i <= MAKS_PERCOBAAN; i++) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      if (!errorSementara(error) || i === MAKS_PERCOBAAN) throw error;
      console.warn(`Gemini sibuk (percobaan ${i}/${MAKS_PERCOBAAN}), mencoba lagi...`);
      await tunggu(JEDA_DASAR_MS * i);
    }
  }
}

// Daftar produk ringkas dari database, dipakai sebagai jawaban cadangan saat AI tidak tersedia
function daftarProdukTeks(daftarProduk) {
  if (!Array.isArray(daftarProduk) || daftarProduk.length === 0) return '';
  return daftarProduk
    .map((p) => `- ${p.nama} (${p.kategori}): ${formatRupiah(p.harga)}, stok ${p.stok}`)
    .join('\n');
}

async function generateChatResponse(userMessage) {
  let daftarProduk = [];
  try {
    // getAll() mengambil data dari database MySQL
    daftarProduk = typeof produkModel.getAll === 'function' ? await produkModel.getAll() : [];
  } catch (err) {
    console.error('Gagal mengambil katalog produk:', err.message);
  }

  try {
    const contextProduk = JSON.stringify(daftarProduk);

    // System Instruction & Guardrail yang ketat
    const systemInstruction = `
      Kamu adalah AI Assistant resmi untuk aplikasi katalog aksesori komputer dan gadget.
      Tugasmu adalah membantu pengguna memahami informasi produk, harga, stok, deskripsi produk, jam layanan, dan panduan pengecekan pesanan.
      
      SUMBER DATA APLIKASI & TOKO:
- Katalog Produk: ${contextProduk}
- Jam Layanan: Senin - Sabtu, pukul 08.00 - 21.00 WIB. Hari Minggu / Tanggal Merah Libur.
- Info Cek Pesanan: Pelanggan dapat mengecek status pesanan melalui halaman Riwayat Pesanan di akun masing-masing atau memasukkan nomor resi di menu tracking pengiriman.

      ATURAN KETAT (GUARDRAILS):
1. Kamu HANYA boleh menjawab pertanyaan yang berkaitan dengan produk, informasi toko, jam layanan, dan layanan yang ada di aplikasi ini.
2. Jika pengguna bertanya di luar konteks aplikasi (misal: coding game, resep masakan, politik, dll), tolak secara sopan.
3. Jangan pernah mengarang informasi yang tidak ada di dalam sumber data.
    `;

    console.log('Mengirim pesan ke Gemini API...');
    const startTime = Date.now();

    const response = await panggilGemini({
      model: MODEL_NAME,
      contents: [
        { role: 'user', parts: [{ text: userMessage }] }
      ],
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 1024, // 300 terlalu kecil: jawaban daftar produk terpotong
      }
    });

    console.log(`Respons diterima dalam ${Date.now() - startTime} ms`);
    return response.text;
  } catch (error) {
    console.error('Error pada Gemini Service:', error);

    // Fallback jika Google 503 / overload (setelah retry): tampilkan katalog langsung dari database
    if (errorSementara(error) && error.status !== 429) {
      const katalog = daftarProdukTeks(daftarProduk);
      return (
        'Maaf ya, sistem AI sedang mengalami lonjakan trafik (503).' +
        (katalog
          ? ` Sementara itu, berikut produk yang tersedia di katalog kami:\n${katalog}`
          : ' Silakan coba lagi sebentar lagi.')
      );
    }

    throw new Error('Gagal terhubung ke layanan AI Gemini.');
  }
}

module.exports = {
  generateChatResponse,
};