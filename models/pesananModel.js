// models/pesananModel.js
// Model Sequelize untuk tabel `pesanan`. Dipakai oleh chatCerdasController, panelController, dan botCommandHandler.
const { DataTypes, QueryTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { STATUS_PESANAN, PESANAN_RULES } = require('../utils/rules');

const STATUS = STATUS_PESANAN;

const Pesanan = sequelize.define(
  'pesanan',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nomor_pesanan: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    pengguna_id: { type: DataTypes.INTEGER, allowNull: false },
    produk_id: { type: DataTypes.INTEGER, allowNull: true },
    nama_produk: { type: DataTypes.STRING(100), allowNull: false },
    jumlah: { type: DataTypes.INTEGER, allowNull: false },
    total: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'Diproses' },
    estimasi_tiba: { type: DataTypes.DATEONLY, allowNull: true },
    dibuat: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'pesanan', timestamps: false }
);

/**
 * Mengambil satu pesanan milik pengguna tertentu berdasarkan nomor pesanan.
 * @param {string} nomor - Nomor pesanan (contoh: ORD-1001).
 * @param {number|string} penggunaId - ID pelanggan pemilik pesanan.
 * @returns {Promise<Object|undefined>} Data pesanan atau undefined.
 */
const findForUser = async (nomor, penggunaId) => {
  const row = await Pesanan.findOne({
    where: { nomor_pesanan: String(nomor), pengguna_id: Number(penggunaId) },
    raw: true,
  });
  return row || undefined;
};

/**
 * Mengambil seluruh pesanan milik satu pelanggan.
 * @param {number|string} penggunaId - ID pelanggan.
 * @returns {Promise<Array<Object>>} Daftar pesanan.
 */
const listByUser = async (penggunaId) => {
  return Pesanan.findAll({
    where: { pengguna_id: Number(penggunaId) },
    order: [['id', 'DESC']],
    raw: true,
  });
};

/**
 * Mengambil seluruh pesanan beserta nama pelanggan (untuk panel admin).
 * @returns {Promise<Array<Object>>} Daftar seluruh pesanan.
 */
const listAll = async () => {
  return sequelize.query(
    `SELECT p.*, u.nama AS nama_pelanggan
     FROM pesanan p JOIN pengguna u ON u.id = p.pengguna_id
     ORDER BY p.id DESC`,
    { type: QueryTypes.SELECT }
  );
};

/**
 * Mengambil detail satu pesanan beserta nama pelanggan dan sisa stok produk (untuk notifikasi Telegram).
 * @param {string} nomor - Nomor pesanan.
 * @returns {Promise<Object|undefined>} Detail pesanan atau undefined.
 */
const findByNomor = async (nomor) => {
  const rows = await sequelize.query(
    `SELECT p.*, u.nama AS nama_pelanggan, pr.stok AS sisa_stok
     FROM pesanan p
     JOIN pengguna u ON u.id = p.pengguna_id
     LEFT JOIN produk pr ON pr.id = p.produk_id
     WHERE p.nomor_pesanan = :nomor LIMIT 1`,
    { replacements: { nomor: String(nomor) }, type: QueryTypes.SELECT }
  );
  return rows[0];
};

/**
 * Mengambil N pesanan terbaru beserta nama pelanggan (untuk command Telegram /pesanan).
 * @param {number} [batas=5] - Jumlah maksimum pesanan yang diambil.
 * @returns {Promise<Array<Object>>} Daftar pesanan terbaru.
 */
const listTerbaru = async (batas = 5) => {
  return sequelize.query(
    `SELECT p.*, u.nama AS nama_pelanggan
     FROM pesanan p JOIN pengguna u ON u.id = p.pengguna_id
     ORDER BY p.id DESC LIMIT :batas`,
    { replacements: { batas: Number(batas) }, type: QueryTypes.SELECT }
  );
};

/**
 * Membuat pesanan baru secara transaksional (validasi jumlah, pengurangan stok atomik, insert pesanan).
 * @param {Object} params - Parameter pesanan ({ penggunaId, produkId, jumlah }).
 * @returns {Promise<string>} Nomor pesanan baru (contoh: ORD-1001).
 */
const create = async ({ penggunaId, produkId, jumlah }) => {
  const qty = Number(jumlah);
  if (!Number.isInteger(qty) || qty < PESANAN_RULES.minJumlah || qty > PESANAN_RULES.maxJumlah) {
    throw new Error(
      `Jumlah harus bilangan bulat antara ${PESANAN_RULES.minJumlah} dan ${PESANAN_RULES.maxJumlah}.`
    );
  }

  return sequelize.transaction(async (t) => {
    const [produk] = await sequelize.query(
      'SELECT id, nama, harga, stok FROM produk WHERE id = :id LIMIT 1',
      { replacements: { id: Number(produkId) }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!produk) throw new Error('Produk tidak ditemukan.');

    const [pengguna] = await sequelize.query(
      'SELECT id FROM pengguna WHERE id = :id LIMIT 1',
      { replacements: { id: Number(penggunaId) }, type: QueryTypes.SELECT, transaction: t }
    );
    if (!pengguna) throw new Error('Pelanggan tidak ditemukan.');

    // Pengurangan stok atomik di dalam transaksi
    const [, meta] = await sequelize.query(
      'UPDATE produk SET stok = stok - :qty WHERE id = :id AND stok >= :qty',
      { replacements: { qty, id: produk.id }, transaction: t }
    );
    const affectedRows = meta && typeof meta.affectedRows === 'number' ? meta.affectedRows : meta;
    if (!affectedRows) throw new Error(`Stok ${produk.nama} tidak cukup.`);

    const [{ berikut }] = await sequelize.query(
      'SELECT COALESCE(MAX(id), 0) + 1 AS berikut FROM pesanan',
      { type: QueryTypes.SELECT, transaction: t }
    );
    const nomor = 'ORD-' + (1000 + Number(berikut));

    await Pesanan.create(
      {
        nomor_pesanan: nomor,
        pengguna_id: pengguna.id,
        produk_id: produk.id,
        nama_produk: produk.nama,
        jumlah: qty,
        total: produk.harga * qty,
        status: 'Diproses',
      },
      { transaction: t }
    );

    return nomor;
  });
};

/**
 * Memperbarui status dan estimasi tiba pesanan oleh admin.
 * @param {number|string} id - ID pesanan.
 * @param {string} status - Status pesanan baru.
 * @param {string|null} [estimasiTiba] - Tanggal estimasi tiba format YYYY-MM-DD.
 * @returns {Promise<void>}
 */
const updateStatus = async (id, status, estimasiTiba) => {
  if (!STATUS.includes(status)) throw new Error('Status pesanan tidak valid.');
  const estimasi = estimasiTiba && /^\d{4}-\d{2}-\d{2}$/.test(estimasiTiba) ? estimasiTiba : null;
  await Pesanan.update(
    { status, estimasi_tiba: estimasi },
    { where: { id: Number(id) } }
  );
};

module.exports = {
  Pesanan,
  STATUS,
  findForUser,
  listByUser,
  listAll,
  findByNomor,
  listTerbaru,
  create,
  updateStatus,
};
