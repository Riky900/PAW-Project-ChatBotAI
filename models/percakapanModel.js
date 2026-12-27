// models/percakapanModel.js
// Model Sequelize untuk tabel `percakapan`, `pesan_chat`, dan `eskalasi`.
const { DataTypes, QueryTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Percakapan = sequelize.define(
  'percakapan',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    pengguna_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM('aktif', 'selesai'), allowNull: false, defaultValue: 'aktif' },
    rating: { type: DataTypes.TINYINT, allowNull: true },
    dibuat: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    selesai_pada: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'percakapan', timestamps: false }
);

const PesanChat = sequelize.define(
  'pesan_chat',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    percakapan_id: { type: DataTypes.INTEGER, allowNull: false },
    pengirim: { type: DataTypes.ENUM('user', 'bot', 'staf'), allowNull: false },
    isi: { type: DataTypes.TEXT, allowNull: false },
    waktu_respons_ms: { type: DataTypes.INTEGER, allowNull: true },
    gagal: { type: DataTypes.TINYINT, allowNull: false, defaultValue: 0 },
    dibuat: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'pesan_chat', timestamps: false }
);

const Eskalasi = sequelize.define(
  'eskalasi',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    percakapan_id: { type: DataTypes.INTEGER, allowNull: false },
    pengguna_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM('Menunggu', 'Selesai'), allowNull: false, defaultValue: 'Menunggu' },
    balasan_staf: { type: DataTypes.TEXT, allowNull: true },
    dibuat: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    ditangani_pada: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'eskalasi', timestamps: false }
);

/**
 * Mengambil ID percakapan aktif milik pengguna atau membuat percakapan baru jika belum ada.
 * @param {number|string} penggunaId - ID pengguna.
 * @returns {Promise<number>} ID percakapan aktif.
 */
const aktifAtauBaru = async (penggunaId) => {
  const existing = await Percakapan.findOne({
    where: { pengguna_id: Number(penggunaId), status: 'aktif' },
    order: [['id', 'DESC']],
    raw: true,
  });
  if (existing) return existing.id;
  const created = await Percakapan.create({ pengguna_id: Number(penggunaId) });
  return created.id;
};

/**
 * Mengambil ID percakapan aktif milik pengguna tanpa membuat yang baru.
 * @param {number|string} penggunaId - ID pengguna.
 * @returns {Promise<number|null>} ID percakapan aktif atau null.
 */
const aktifSaja = async (penggunaId) => {
  const existing = await Percakapan.findOne({
    where: { pengguna_id: Number(penggunaId), status: 'aktif' },
    order: [['id', 'DESC']],
    raw: true,
  });
  return existing ? existing.id : null;
};

/**
 * Menambahkan satu pesan ke riwayat percakapan.
 * @param {number} percakapanId - ID percakapan.
 * @param {'user'|'bot'|'staf'} pengirim - Pengirim pesan.
 * @param {string} isi - Isi teks pesan.
 * @param {number|null} [ms=null] - Waktu respons bot dalam milidetik.
 * @param {boolean} [gagal=false] - Menandai apakah jawaban bot gagal menjawab.
 * @returns {Promise<void>}
 */
const tambahPesan = async (percakapanId, pengirim, isi, ms = null, gagal = false) => {
  await PesanChat.create({
    percakapan_id: percakapanId,
    pengirim,
    isi: String(isi).slice(0, 4000),
    waktu_respons_ms: ms,
    gagal: gagal ? 1 : 0,
  });
};

/**
 * Menghitung jumlah jawaban bot yang gagal berturut-turut di akhir percakapan.
 * @param {number} percakapanId - ID percakapan.
 * @returns {Promise<number>} Jumlah kegagalan berturut-turut.
 */
const gagalBeruntun = async (percakapanId) => {
  const rows = await PesanChat.findAll({
    attributes: ['gagal'],
    where: { percakapan_id: percakapanId, pengirim: 'bot' },
    order: [['id', 'DESC']],
    limit: 5,
    raw: true,
  });
  let n = 0;
  for (const r of rows) {
    if (r.gagal) n++;
    else break;
  }
  return n;
};

/**
 * Mengambil seluruh riwayat pesan pada satu percakapan secara kronologis.
 * @param {number} percakapanId - ID percakapan.
 * @returns {Promise<Array<Object>>} Daftar pesan.
 */
const riwayat = async (percakapanId) => {
  return PesanChat.findAll({
    where: { percakapan_id: percakapanId },
    order: [['id', 'ASC']],
    raw: true,
  });
};

// ----- Eskalasi -----
const buatEskalasi = async (percakapanId, penggunaId) => {
  const existing = await Eskalasi.findOne({
    where: { percakapan_id: percakapanId, status: 'Menunggu' },
    raw: true,
  });
  if (existing) return existing.id;
  const created = await Eskalasi.create({
    percakapan_id: percakapanId,
    pengguna_id: Number(penggunaId),
  });
  return created.id;
};

const listEskalasi = async () => {
  return sequelize.query(
    `SELECT e.*, u.nama AS nama_pelanggan, u.email
     FROM eskalasi e JOIN pengguna u ON u.id = e.pengguna_id
     ORDER BY (e.status = 'Menunggu') DESC, e.id DESC`,
    { type: QueryTypes.SELECT }
  );
};

const eskalasiById = async (id) => {
  const rows = await sequelize.query(
    `SELECT e.*, u.nama AS nama_pelanggan, u.email
     FROM eskalasi e JOIN pengguna u ON u.id = e.pengguna_id
     WHERE e.id = :id`,
    { replacements: { id: Number(id) }, type: QueryTypes.SELECT }
  );
  return rows[0];
};

const balasEskalasi = async (id, balasan) => {
  const e = await eskalasiById(id);
  if (!e) throw new Error('Eskalasi tidak ditemukan.');
  await Eskalasi.update(
    { status: 'Selesai', balasan_staf: balasan, ditangani_pada: new Date() },
    { where: { id: Number(id) } }
  );
  await tambahPesan(e.percakapan_id, 'staf', balasan);
};

const eskalasiByUser = async (penggunaId) => {
  return Eskalasi.findAll({
    where: { pengguna_id: Number(penggunaId) },
    order: [['id', 'DESC']],
    raw: true,
  });
};

// ----- Rating (sekaligus menandai percakapan selesai) -----
const beriRating = async (penggunaId, nilai) => {
  const [affectedCount] = await Percakapan.update(
    { rating: Number(nilai), status: 'selesai', selesai_pada: new Date() },
    { where: { pengguna_id: Number(penggunaId), status: 'aktif' } }
  );
  return affectedCount > 0;
};

module.exports = {
  Percakapan,
  PesanChat,
  Eskalasi,
  aktifAtauBaru,
  aktifSaja,
  tambahPesan,
  gagalBeruntun,
  riwayat,
  buatEskalasi,
  listEskalasi,
  eskalasiById,
  balasEskalasi,
  eskalasiByUser,
  beriRating,
};
