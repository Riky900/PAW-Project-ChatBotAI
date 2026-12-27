// models/userModel.js
// Model Sequelize untuk tabel `pengguna`.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { ROLES } = require('../utils/rules');

const Pengguna = sequelize.define(
  'pengguna',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nama: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    role: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: 'pelanggan' },
    dibuat: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  },
  { tableName: 'pengguna', timestamps: false }
);

/**
 * Mencari pengguna berdasarkan alamat email.
 * @param {string} email - Email pengguna.
 * @returns {Promise<Object|undefined>} Data pengguna atau undefined.
 */
const findByEmail = async (email) => {
  const row = await Pengguna.findOne({
    where: { email: String(email).toLowerCase().trim() },
    raw: true,
  });
  return row || undefined;
};

/**
 * Mencari pengguna berdasarkan ID.
 * @param {number|string} id - ID pengguna.
 * @returns {Promise<Object|undefined>} Data pengguna atau undefined.
 */
const findById = async (id) => {
  const row = await Pengguna.findByPk(Number(id), { raw: true });
  return row || undefined;
};

/**
 * Membuat akun pengguna baru.
 * @param {Object} data - Data akun ({ nama, email, passwordHash, role }).
 * @returns {Promise<number>} ID pengguna baru.
 */
const create = async ({ nama, email, passwordHash, role }) => {
  const created = await Pengguna.create({
    nama: String(nama).trim(),
    email: String(email).toLowerCase().trim(),
    password_hash: passwordHash,
    role,
  });
  return created.id;
};

/**
 * Mengambil daftar pengguna berdasarkan role tertentu.
 * @param {string} role - Role pengguna ('pelanggan' | 'admin' | 'manager').
 * @returns {Promise<Array<Object>>} Daftar pengguna (id, nama, email).
 */
const listByRole = async (role) => {
  return Pengguna.findAll({
    attributes: ['id', 'nama', 'email'],
    where: { role },
    order: [['nama', 'ASC']],
    raw: true,
  });
};

module.exports = { Pengguna, findByEmail, findById, create, listByRole };
