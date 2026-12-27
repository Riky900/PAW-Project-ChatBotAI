// controllers/chatCerdasController.js
// Handler POST /api/chat versi lengkap:
//  1) cek status pesanan  2) jawab dari FAQ  3) fallback ke Gemini AI
//  + mencatat waktu respons, percakapan, dan saran eskalasi ke staf
const geminiService = require('../services/gemini.service');
const faqModel = require('../models/faqModel');
const pesananModel = require('../models/pesananModel');
const percakapanModel = require('../models/percakapanModel');
const { formatRupiah } = require('../utils/formatter');
const { CHAT_RULES, PESANAN_RULES, extractOrderNumber } = require('../utils/rules');

const tglIndo = (d) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';

const teksStatusPesanan = (p) =>
  `Pesanan ${p.nomor_pesanan} (${p.nama_produk} x${p.jumlah}, total ${formatRupiah(p.total)}) berstatus: ${p.status}.` +
  (PESANAN_RULES.statusDenganEstimasi.includes(p.status) && p.estimasi_tiba
    ? ` Estimasi tiba: ${tglIndo(p.estimasi_tiba)}.`
    : '');

const denganTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

/**
 * Menentukan jawaban chatbot berdasarkan prioritas: status pesanan -> FAQ -> Gemini AI.
 * @param {string} message - Pesan teks dari pengguna.
 * @param {Object|null} user - Data pengguna yang sedang login (atau null).
 * @returns {Promise<{ reply: string, gagal: boolean, kodeError?: string }>} Hasil jawaban chatbot.
 */
async function jawab(message, user) {
  const nomor = extractOrderNumber(message);
  const tanyaPesanan = CHAT_RULES.polaTanyaPesanan.test(message);

  // 1) Status pesanan (hanya untuk pelanggan yang login & hanya pesanan miliknya)
  if (nomor || tanyaPesanan) {
    if (!user || user.role !== 'pelanggan') {
      if (nomor) {
        return {
          reply: 'Untuk mengecek pesanan, silakan masuk sebagai pelanggan terlebih dahulu.',
          gagal: false,
        };
      }
    } else if (nomor) {
      const p = await pesananModel.findForUser(nomor, user.id);
      if (p) return { reply: teksStatusPesanan(p), gagal: false };
      return {
        reply: `Nomor pesanan ${nomor} tidak ditemukan di akunmu. Mohon periksa kembali lalu kirim ulang (contoh: ORD-1001).`,
        gagal: false,
      };
    } else {
      const daftar = await pesananModel.listByUser(user.id);
      const contoh = daftar.slice(0, 3).map((p) => p.nomor_pesanan).join(', ');
      return {
        reply:
          'Boleh kirim nomor pesananmu (contoh: ORD-1001)?' +
          (contoh ? ` Pesanan di akunmu: ${contoh}.` : ' Kamu belum punya pesanan di akun ini.'),
        gagal: false,
      };
    }
  }

  // 2) FAQ dari basis pengetahuan yang dikelola admin
  try {
    const faq = await faqModel.cari(message);
    if (faq) return { reply: faq.jawaban, gagal: false };
  } catch (err) {
    console.warn('Pencarian FAQ dilewati:', err.message);
  }

  // 3) Fallback ke AI (service Gemini), dengan timeout + pesan cadangan
  try {
    const teks = await denganTimeout(
      geminiService.generateChatResponse(message),
      CHAT_RULES.timeoutAiMs
    );
    if (!teks || !String(teks).trim()) return { reply: CHAT_RULES.pesanCadangan, gagal: true };
    return { reply: String(teks).trim(), gagal: CHAT_RULES.polaGagal.test(teks) };
  } catch (err) {
    console.error('Chat AI gagal:', err.code || '', err.message);
    return {
      reply: CHAT_RULES.pesanErrorAI[err.code] || CHAT_RULES.pesanCadangan,
      gagal: true,
      kodeError: err.code || 'AI_GAGAL',
    };
  }
}

/**
 * Handler POST /api/chat untuk memproses pesan pelanggan dan mencatat percakapan.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<import('express').Response>}
 */
async function kirimPesanCerdas(req, res) {
  try {
    const message = String(req.body.message || req.body.pesan || '').trim();
    const user = req.user;
    const catat = user && user.role === 'pelanggan';

    const mulai = Date.now();
    const cid = catat ? await percakapanModel.aktifAtauBaru(user.id) : null;
    if (cid) await percakapanModel.tambahPesan(cid, 'user', message);

    const hasil = await jawab(message, user);
    const ms = Date.now() - mulai;

    let saranStaf = false;
    if (cid) {
      await percakapanModel.tambahPesan(cid, 'bot', hasil.reply, ms, hasil.gagal);
      saranStaf = (await percakapanModel.gagalBeruntun(cid)) >= CHAT_RULES.batasGagalEskalasi;
    }

    return res.status(200).json({
      success: true,
      data: {
        reply: hasil.reply,
        saran_staf: saranStaf,
        waktu_ms: ms,
        ai_error: hasil.kodeError || null,
      },
      balasan: hasil.reply,
    });
  } catch (error) {
    console.error('Error di chatCerdasController:', error);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat memproses AI Assistant.',
    });
  }
}

/**
 * Handler POST /api/chat/eskalasi untuk meneruskan percakapan aktif ke staf.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function hubungiStaf(req, res) {
  try {
    const cid = await percakapanModel.aktifAtauBaru(req.user.id);
    await percakapanModel.buatEskalasi(cid, req.user.id);
    res.json({
      success: true,
      message:
        'Percakapanmu sudah diteruskan ke staf layanan pelanggan beserta riwayat chat. Staf akan menindaklanjuti; balasannya bisa dilihat di halaman Pesanan Saya.',
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

/**
 * Handler POST /api/chat/rating untuk menyimpan penilaian kepuasan pelanggan (1-5).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function beriRating(req, res) {
  const nilai = Number(req.body.nilai);
  if (!Number.isInteger(nilai) || nilai < 1 || nilai > 5) {
    return res.status(400).json({ success: false, message: 'Rating harus 1 sampai 5.' });
  }
  try {
    const ok = await percakapanModel.beriRating(req.user.id, nilai);
    if (!ok) {
      return res.status(400).json({
        success: false,
        message: 'Belum ada percakapan yang bisa dinilai. Kirim pesan dulu ya.',
      });
    }
    res.json({ success: true, message: 'Terima kasih atas penilaianmu! 🙏' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
}

/**
 * Handler GET /api/saya untuk mengembalikan profil user yang sedang login.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
const saya = (req, res) => res.json({ user: req.user || null });

module.exports = { kirimPesanCerdas, hubungiStaf, beriRating, saya, jawab };
