// utils/notifikasi.js
// Utility untuk menyusun dan mengirim notifikasi Telegram dari data aplikasi.
// Dipakai bersama oleh notifikasi pesanan baru dan command bot (/stok, /pesanan).
const telegram = require('../services/telegram.service');
const pesananModel = require('../models/pesananModel');
const { formatRupiah, formatTimestamp } = require('./formatter');

const { escapeHtml: e } = telegram;

/**
 * Menyusun pesan HTML notifikasi pesanan baru untuk admin Telegram.
 * @param {Object} p - Data pesanan lengkap (nomor_pesanan, nama_pelanggan, nama_produk, jumlah, total, status, sisa_stok).
 * @returns {string} Pesan terformat HTML.
 */
const susunPesananBaru = (p) =>
  [
    '<b>PESANAN BARU</b>',
    '',
    `Nomor Pesanan: ${e(p.nomor_pesanan)}`,
    `Nama Pelanggan: ${e(p.nama_pelanggan)}`,
    `Produk: ${e(p.nama_produk)}`,
    `Jumlah: ${e(p.jumlah)}`,
    `Total: ${e(formatRupiah(p.total))}`,
    ...(p.sisa_stok != null ? [`Sisa Stok: ${e(p.sisa_stok)}`] : []),
    '',
    `Status: Berhasil dibuat (${e(p.status)})`,
    `Waktu: ${e(formatTimestamp())}`,
  ].join('\n');

/**
 * Menyusun daftar stok produk terformat HTML untuk command /stok.
 * @param {Array<Object>} produk - Daftar produk dari database.
 * @returns {string} Pesan terformat HTML.
 */
const susunDaftarStok = (produk) => {
  if (!produk.length) return 'Belum ada produk di katalog.';
  const baris = produk.map((p) => {
    const tanda = p.stok === 0 ? ' (HABIS)' : p.stok <= 5 ? ' (menipis)' : '';
    return `- ${e(p.nama)}: ${e(p.stok)}${tanda}`;
  });
  return ['<b>STOK PRODUK</b>', '', ...baris].join('\n');
};

/**
 * Menyusun daftar pesanan terbaru terformat HTML untuk command /pesanan.
 * @param {Array<Object>} pesanan - Daftar pesanan dari database.
 * @returns {string} Pesan terformat HTML.
 */
const susunDaftarPesanan = (pesanan) => {
  if (!pesanan.length) return 'Belum ada pesanan.';
  const baris = pesanan.map(
    (p) =>
      `- ${e(p.nomor_pesanan)} | ${e(p.nama_pelanggan)} | ${e(p.nama_produk)} x${e(p.jumlah)} | ${e(formatRupiah(p.total))} | ${e(p.status)}`
  );
  return ['<b>PESANAN TERBARU</b>', '', ...baris].join('\n');
};

/**
 * Mengirim notifikasi pesanan baru ke Telegram setelah pesanan tersimpan.
 * Tidak pernah melempar error agar proses bisnis utama tetap berhasil.
 * @param {string} nomor - Nomor pesanan (contoh: ORD-1001).
 * @returns {Promise<boolean>} True jika berhasil terkirim, false jika gagal.
 */
const kirimPesananBaru = async (nomor) => {
  try {
    const pesanan = await pesananModel.findByNomor(nomor);
    if (!pesanan) return false;
    return await telegram.kirimNotifikasi(susunPesananBaru(pesanan));
  } catch (err) {
    console.warn('[telegram] Gagal menyiapkan notifikasi pesanan:', err.message);
    return false;
  }
};

module.exports = {
  susunPesananBaru,
  susunDaftarStok,
  susunDaftarPesanan,
  kirimPesananBaru,
};
