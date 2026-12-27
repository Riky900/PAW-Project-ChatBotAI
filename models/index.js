// models/index.js
// Pusat ekspor instance Sequelize dan seluruh model database.
const { sequelize, checkConnection } = require('../config/database');
const { Produk } = require('./produkModel');
const { Pengguna } = require('./userModel');
const { Pesanan } = require('./pesananModel');
const { Faq } = require('./faqModel');
const { Percakapan, PesanChat, Eskalasi } = require('./percakapanModel');

module.exports = {
  sequelize,
  checkConnection,
  Produk,
  Pengguna,
  Pesanan,
  Faq,
  Percakapan,
  PesanChat,
  Eskalasi,
};
