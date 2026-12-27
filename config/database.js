// config/database.js
// Koneksi database MySQL menggunakan Sequelize ORM.
require('dotenv').config();
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
  process.env.DB_NAME || 'db_chatbot_paw',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD || '',
  {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      timestamps: false,
      freezeTableName: true,
    },
  }
);

/**
 * Menguji konektivitas ke database MySQL melalui Sequelize.
 * @returns {Promise<boolean>} True jika koneksi berhasil, false jika gagal.
 */
async function checkConnection() {
  try {
    await sequelize.authenticate();
    return true;
  } catch (err) {
    return false;
  }
}

if (process.env.NODE_ENV !== 'test') {
  sequelize
    .authenticate()
    .then(() => {
      console.log('Berhasil terhubung ke MySQL via Sequelize!');
    })
    .catch((err) => {
      console.error('Gagal terhubung ke database:', err.message);
    });
}

module.exports = { sequelize, checkConnection };
