// routes/chatRoutes.js
// Penggabungan chat.routes.js dan chatExtraRoutes.js menjadi satu router chat terpadu.
const express = require('express');
const router = express.Router();
const validateChatInput = require('../middlewares/validateChatInput');
const { requireRole } = require('../middlewares/auth');
const chatCerdas = require('../controllers/chatCerdasController');

router.get('/saya', chatCerdas.saya);
router.post('/chat', validateChatInput, chatCerdas.kirimPesanCerdas);
router.post('/chat/eskalasi', requireRole('pelanggan'), chatCerdas.hubungiStaf);
router.post('/chat/rating', requireRole('pelanggan'), chatCerdas.beriRating);

module.exports = router;
