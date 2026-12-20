// models/pesananModel.js
// Model pesanan (tabel `pesanan`). Dipakai oleh chatCerdasController dan panelController.
const db = require('../config/database');

const STATUS = ['Menunggu Pembayaran', 'Diproses', 'Dikirim', 'Selesai', 'Dibatalkan'];

// Satu pesanan milik pengguna tertentu (dipakai chatbot: pelanggan hanya boleh lihat pesanannya sendiri)
const findForUser = async (nomor, penggunaId) => {
  const [rows] = await db.query(
    'SELECT * FROM pesanan WHERE nomor_pesanan = ? AND pengguna_id = ? LIMIT 1',
    [String(nomor), Number(penggunaId)]
  );
  return rows[0];
};

// Semua pesanan milik satu pelanggan (halaman "Pesanan Saya")
const listByUser = async (penggunaId) => {
  const [rows] = await db.query(
    'SELECT * FROM pesanan WHERE pengguna_id = ? ORDER BY id DESC',
    [Number(penggunaId)]
  );
  return rows;
};

// Semua pesanan + nama pelanggan (panel admin)
const listAll = async () => {
  const [rows] = await db.query(
    `SELECT p.*, u.nama AS nama_pelanggan
     FROM pesanan p JOIN pengguna u ON u.id = p.pengguna_id
     ORDER BY p.id DESC`
  );
  return rows;
};

// Satu pesanan berdasarkan nomor + nama pelanggan + sisa stok produk (untuk notifikasi Telegram)
const findByNomor = async (nomor) => {
  const [rows] = await db.query(
    `SELECT p.*, u.nama AS nama_pelanggan, pr.stok AS sisa_stok
     FROM pesanan p
     JOIN pengguna u ON u.id = p.pengguna_id
     LEFT JOIN produk pr ON pr.id = p.produk_id
     WHERE p.nomor_pesanan = ? LIMIT 1`,
    [String(nomor)]
  );
  return rows[0];
};

// N pesanan terbaru + nama pelanggan (untuk command /pesanan)
const listTerbaru = async (batas = 5) => {
  const [rows] = await db.query(
    `SELECT p.*, u.nama AS nama_pelanggan
     FROM pesanan p JOIN pengguna u ON u.id = p.pengguna_id
     ORDER BY p.id DESC LIMIT ?`,
    [Number(batas)]
  );
  return rows;
};

// Buat pesanan baru, kembalikan nomor pesanan (contoh: ORD-1001)
const create = async ({ penggunaId, produkId, jumlah }) => {
  const qty = Number(jumlah);
  if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
    throw new Error('Jumlah harus bilangan bulat antara 1 dan 1000.');
  }

  const [[produk]] = await db.query('SELECT id, nama, harga, stok FROM produk WHERE id = ?', [Number(produkId)]);
  if (!produk) throw new Error('Produk tidak ditemukan.');

  const [[pengguna]] = await db.query('SELECT id FROM pengguna WHERE id = ?', [Number(penggunaId)]);
  if (!pengguna) throw new Error('Pelanggan tidak ditemukan.');

  // Kurangi stok secara atomik; gagal jika stok tidak cukup
  const [upd] = await db.query('UPDATE produk SET stok = stok - ? WHERE id = ? AND stok >= ?', [qty, produk.id, qty]);
  if (upd.affectedRows === 0) throw new Error(`Stok ${produk.nama} tidak cukup.`);

  const [[{ berikut }]] = await db.query('SELECT COALESCE(MAX(id), 0) + 1 AS berikut FROM pesanan');
  const nomor = 'ORD-' + (1000 + Number(berikut));

  await db.query(
    `INSERT INTO pesanan (nomor_pesanan, pengguna_id, produk_id, nama_produk, jumlah, total, status)
     VALUES (?, ?, ?, ?, ?, ?, 'Diproses')`,
    [nomor, pengguna.id, produk.id, produk.nama, qty, produk.harga * qty]
  );
  return nomor;
};

// Ubah status (dan estimasi tiba) oleh admin
const updateStatus = async (id, status, estimasiTiba) => {
  if (!STATUS.includes(status)) throw new Error('Status pesanan tidak valid.');
  const estimasi = estimasiTiba && /^\d{4}-\d{2}-\d{2}$/.test(estimasiTiba) ? estimasiTiba : null;
  await db.query('UPDATE pesanan SET status = ?, estimasi_tiba = ? WHERE id = ?', [status, estimasi, Number(id)]);
};

module.exports = { STATUS, findForUser, listByUser, listAll, findByNomor, listTerbaru, create, updateStatus };