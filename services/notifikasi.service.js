// Menyusun isi pesan Telegram dari data aplikasi. Dipakai bersama oleh
// notifikasi pesanan dan command bot /stok dan /pesanan.
const telegram = require('./telegram.service');
const pesananModel = require('../models/pesananModel');
const { formatRupiah, formatTimestamp } = require('../utils/formatter');

const { escapeHtml: e } = telegram;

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

const susunDaftarStok = (produk) => {
  if (!produk.length) return 'Belum ada produk di katalog.';
  const baris = produk.map((p) => {
    const tanda = p.stok === 0 ? ' (HABIS)' : p.stok <= 5 ? ' (menipis)' : '';
    return `- ${e(p.nama)}: ${e(p.stok)}${tanda}`;
  });
  return ['<b>STOK PRODUK</b>', '', ...baris].join('\n');
};

const susunDaftarPesanan = (pesanan) => {
  if (!pesanan.length) return 'Belum ada pesanan.';
  const baris = pesanan.map(
    (p) => `- ${e(p.nomor_pesanan)} | ${e(p.nama_pelanggan)} | ${e(p.nama_produk)} x${e(p.jumlah)} | ${e(formatRupiah(p.total))} | ${e(p.status)}`
  );
  return ['<b>PESANAN TERBARU</b>', '', ...baris].join('\n');
};

// Dipanggil SETELAH pesanan berhasil tersimpan. Tidak pernah melempar error.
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

module.exports = { susunPesananBaru, susunDaftarStok, susunDaftarPesanan, kirimPesananBaru };