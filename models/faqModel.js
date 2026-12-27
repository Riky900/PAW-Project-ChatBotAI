// models/faqModel.js
// Model Sequelize untuk tabel `faq`.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Faq = sequelize.define(
  'faq',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    pertanyaan: { type: DataTypes.STRING(255), allowNull: false },
    kata_kunci: { type: DataTypes.STRING(255), allowNull: false },
    jawaban: { type: DataTypes.TEXT, allowNull: false },
    aktif: { type: DataTypes.TINYINT, allowNull: false, defaultValue: 1 },
    diperbarui: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'faq', timestamps: false }
);

/**
 * Mengambil semua data FAQ diurutkan dari ID terbaru.
 * @returns {Promise<Array<Object>>} Daftar FAQ.
 */
const getAll = async () => Faq.findAll({ order: [['id', 'DESC']], raw: true });

/**
 * Menambahkan entri FAQ baru.
 * @param {Object} data - Data FAQ ({ pertanyaan, kata_kunci, jawaban, aktif }).
 * @returns {Promise<number>} ID FAQ baru.
 */
const create = async ({ pertanyaan, kata_kunci, jawaban, aktif }) => {
  const created = await Faq.create({
    pertanyaan,
    kata_kunci,
    jawaban,
    aktif: aktif ? 1 : 0,
  });
  return created.id;
};

/**
 * Memperbarui data FAQ berdasarkan ID.
 * @param {number|string} id - ID FAQ.
 * @param {Object} data - Data FAQ baru.
 * @returns {Promise<void>}
 */
const update = async (id, { pertanyaan, kata_kunci, jawaban, aktif }) => {
  await Faq.update(
    { pertanyaan, kata_kunci, jawaban, aktif: aktif ? 1 : 0 },
    { where: { id: Number(id) } }
  );
};

/**
 * Menghapus entri FAQ berdasarkan ID.
 * @param {number|string} id - ID FAQ.
 * @returns {Promise<void>}
 */
const remove = async (id) => {
  await Faq.destroy({ where: { id: Number(id) } });
};

/**
 * Mencari FAQ aktif yang paling cocok dengan teks pengguna berdasarkan kata kunci.
 * @param {string} teks - Teks pertanyaan dari pengguna.
 * @returns {Promise<Object|null>} Entri FAQ terbaik atau null jika tidak ada kecocokan.
 */
const cari = async (teks) => {
  const t = String(teks || '').toLowerCase().trim();
  const rows = await Faq.findAll({ where: { aktif: 1 }, raw: true });
  let terbaik = null;
  let skorTerbaik = 0;

  rows.forEach((f) => {
    const kunci = String(f.kata_kunci || '')
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 3);
    let skor = kunci.filter((k) => t.includes(k)).length;
    if (String(f.pertanyaan).toLowerCase().trim() === t) skor += 5;
    if (skor > skorTerbaik) {
      skorTerbaik = skor;
      terbaik = f;
    }
  });
  return terbaik;
};

module.exports = { Faq, getAll, create, update, remove, cari };
