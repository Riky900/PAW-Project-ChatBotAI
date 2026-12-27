// services/gemini.service.js
// Layanan komunikasi dengan Google Gemini AI dilengkapi retry, guardrails dari utils/rules.js, dan fallback.
const { ai, MODEL_NAME, adaApiKey } = require('../config/gemini.js');
const produkModel = require('../models/produkModel.js');
const { formatRupiah } = require('../utils/formatter');
const { buildSystemInstruction } = require('../utils/rules');

const MAKS_PERCOBAAN = 3;
const JEDA_DASAR_MS = 500;

const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Error khusus layanan AI dengan kode error terstandarisasi.
 */
class AIError extends Error {
  /**
   * @param {'API_KEY_MISSING'|'QUOTA_HABIS'|'AI_GAGAL'} code - Kode kategori error AI.
   * @param {string} message - Pesan error internal.
   */
  constructor(code, message) {
    super(message);
    this.name = 'AIError';
    this.code = code;
  }
}

const kuotaHabis = (error) =>
  Boolean(
    error &&
      error.status === 429 &&
      /quota|resource_exhausted|exceeded/i.test(String(error.message || ''))
  );

const errorSementara = (error) =>
  Boolean(
    error &&
      !kuotaHabis(error) &&
      (error.status === 503 || error.status === 429 || (error.message && error.message.includes('503')))
  );

function cekKesiapanAI() {
  const simulasi = process.env.NODE_ENV !== 'production' ? process.env.AI_SIMULASI_ERROR : '';
  if (!adaApiKey() || simulasi === 'key') {
    throw new AIError('API_KEY_MISSING', 'GEMINI_API_KEY belum diatur di server.');
  }
  if (simulasi === 'quota') {
    throw new AIError('QUOTA_HABIS', 'Simulasi: kuota API Gemini habis (429 RESOURCE_EXHAUSTED).');
  }
}

function ambilUsage(response) {
  const u = response && response.usageMetadata;
  if (!u) return null;
  return {
    inputTokens: u.promptTokenCount ?? null,
    outputTokens: u.candidatesTokenCount ?? null,
    totalTokens: u.totalTokenCount ?? null,
  };
}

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

function daftarProdukTeks(daftarProduk) {
  if (!Array.isArray(daftarProduk) || daftarProduk.length === 0) return '';
  return daftarProduk
    .map((p) => `- ${p.nama} (${p.kategori}): ${formatRupiah(p.harga)}, stok ${p.stok}`)
    .join('\n');
}

/**
 * Menghasilkan respons chat lengkap dari Gemini AI beserta metadata token dan durasi.
 * @param {string} userMessage - Pesan teks dari pengguna.
 * @returns {Promise<{ text: string, usage: Object|null, ms: number|null }>} Hasil respons AI.
 * @throws {AIError} Jika API key kosong, kuota habis, atau gagal terhubung.
 */
async function generateChatDetail(userMessage) {
  cekKesiapanAI();

  let daftarProduk = [];
  try {
    daftarProduk = typeof produkModel.getAll === 'function' ? await produkModel.getAll() : [];
  } catch (err) {
    console.error('Gagal mengambil katalog produk:', err.message);
  }

  try {
    const systemInstruction = buildSystemInstruction(daftarProduk);

    console.log('Mengirim pesan ke Gemini API...');
    const startTime = Date.now();

    const response = await panggilGemini({
      model: MODEL_NAME,
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      config: {
        systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 1024,
      },
    });

    const ms = Date.now() - startTime;
    console.log(`Respons diterima dalam ${ms} ms`);
    return { text: response.text, usage: ambilUsage(response), ms };
  } catch (error) {
    console.error('Error pada Gemini Service:', error);

    if (errorSementara(error) && error.status !== 429) {
      const katalog = daftarProdukTeks(daftarProduk);
      return {
        text:
          'Maaf ya, sistem AI sedang mengalami lonjakan trafik (503).' +
          (katalog
            ? ` Sementara itu, berikut produk yang tersedia di katalog kami:\n${katalog}`
            : ' Silakan coba lagi sebentar lagi.'),
        usage: null,
        ms: null,
      };
    }

    if (kuotaHabis(error)) {
      throw new AIError('QUOTA_HABIS', 'Kuota API Gemini habis.');
    }

    throw new AIError('AI_GAGAL', 'Gagal terhubung ke layanan AI Gemini.');
  }
}

/**
 * Menghasilkan teks balasan AI untuk satu pesan pengguna.
 * @param {string} userMessage - Pesan dari pengguna.
 * @returns {Promise<string>} Teks balasan dari Gemini AI.
 */
async function generateChatResponse(userMessage) {
  const hasil = await generateChatDetail(userMessage);
  return hasil.text;
}

module.exports = {
  generateChatResponse,
  generateChatDetail,
  AIError,
};
