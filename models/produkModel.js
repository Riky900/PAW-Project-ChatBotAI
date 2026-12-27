// models/produkModel.js
// Model Sequelize untuk tabel `produk`.
const { DataTypes, Op } = require('sequelize');
const { sequelize } = require('../config/database');

const Produk = sequelize.define(
  'produk',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    gambar: { type: DataTypes.STRING(255), allowNull: false, defaultValue: '/images/headset.svg' },
    nama: { type: DataTypes.STRING(100), allowNull: false },
    kategori: { type: DataTypes.STRING(50), allowNull: false },
    harga: { type: DataTypes.INTEGER, allowNull: false },
    stok: { type: DataTypes.INTEGER, allowNull: false },
    deskripsi: { type: DataTypes.TEXT, allowNull: true },
  },
  { tableName: 'produk', timestamps: false }
);

/**
 * Mengambil seluruh daftar produk diurutkan dari ID terbaru.
 * @returns {Promise<Array<Object>>} Daftar produk.
 */
const getAll = async () => {
  return Produk.findAll({ order: [['id', 'DESC']], raw: true });
};

/**
 * Mengambil satu produk berdasarkan ID.
 * @param {number|string} id - ID produk.
 * @returns {Promise<Object|undefined>} Objek produk atau undefined jika tidak ditemukan.
 */
const getById = async (id) => {
  const row = await Produk.findByPk(Number(id), { raw: true });
  return row || undefined;
};

/**
 * Mencari produk yang namanya disebut di dalam teks pertanyaan pengguna.
 * @param {string} teks - Teks pesan pengguna.
 * @returns {Promise<Object|undefined>} Produk yang cocok atau undefined.
 */
const cariDalamTeks = async (teks) => {
  const produk = await getAll();
  const t = String(teks || '').toLowerCase();
  return (
    produk.find((p) => t.includes(p.nama.toLowerCase())) ||
    produk.find((p) =>
      p.nama
        .toLowerCase()
        .split(' ')
        .some((kata) => kata.length > 4 && t.includes(kata))
    )
  );
};

/**
 * Mencari produk berdasarkan nama atau kategori menggunakan parameterized LIKE via Sequelize.
 * @param {string} kata - Kata kunci pencarian.
 * @returns {Promise<Array<Object>>} Daftar produk yang cocok.
 */
const cari = async (kata) => {
  const aman = String(kata).replace(/[\\%_]/g, '\\$&');
  const like = `%${aman}%`;
  return Produk.findAll({
    where: {
      [Op.or]: [{ nama: { [Op.like]: like } }, { kategori: { [Op.like]: like } }],
    },
    order: [['id', 'DESC']],
    raw: true,
  });
};

/**
 * Menambahkan produk baru ke database.
 * @param {Object} data - Data produk ({ gambar, nama, kategori, harga, stok, deskripsi }).
 * @returns {Promise<number>} ID produk yang baru dibuat.
 */
const create = async ({ gambar, nama, kategori, harga, stok, deskripsi }) => {
  const created = await Produk.create({
    gambar: gambar || '/images/headset.svg',
    nama,
    kategori,
    harga: Number(harga),
    stok: Number(stok),
    deskripsi,
  });
  return created.id;
};

/**
 * Memperbarui data produk berdasarkan ID.
 * @param {number|string} id - ID produk.
 * @param {Object} data - Data produk baru.
 * @returns {Promise<void>}
 */
const update = async (id, { gambar, nama, kategori, harga, stok, deskripsi }) => {
  await Produk.update(
    {
      gambar: gambar || '/images/headset.svg',
      nama,
      kategori,
      harga: Number(harga),
      stok: Number(stok),
      deskripsi,
    },
    { where: { id: Number(id) } }
  );
};

/**
 * Menghapus produk berdasarkan ID.
 * @param {number|string} id - ID produk.
 * @returns {Promise<void>}
 */
const remove = async (id) => {
  await Produk.destroy({ where: { id: Number(id) } });
};

module.exports = { Produk, getAll, getById, cari, cariDalamTeks, create, update, remove };
