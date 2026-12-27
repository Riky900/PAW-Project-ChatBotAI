// routes/apiRoutes.js
// Route API untuk status aplikasi dan manajemen katalog produk (tanpa duplikasi logger & /chat).
const express = require('express');
const router = express.Router();
const { getStatus } = require('../controllers/statusController');
const {
  getProdukApi,
  loginAdmin,
  tambahProdukApi,
  editProdukApi,
  hapusProdukApi,
} = require('../controllers/produkController');

router.get('/status', getStatus);
router.get('/produk', getProdukApi);

// Endpoint Admin (CRUD Produk)
router.post('/admin/login', loginAdmin);
router.post('/produk', tambahProdukApi);
router.put('/produk/:id', editProdukApi);
router.delete('/produk/:id', hapusProdukApi);

module.exports = router;
