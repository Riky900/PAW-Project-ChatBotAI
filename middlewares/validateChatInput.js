// middlewares/validateChatInput.js
// Middleware validasi input pesan chat menggunakan batas karakter dari utils/rules.js.
const { CHAT_RULES } = require('../utils/rules');

/**
 * Memvalidasi bahwa payload pesan chat tidak kosong, berupa string, dan tidak melebihi batas karakter.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi next middleware.
 */
function validateChatInput(req, res, next) {
  const { message } = req.body || {};

  if (!message || typeof message !== 'string' || message.trim() === '') {
    return res.status(400).json({
      success: false,
      message: 'Pesan tidak boleh kosong dan harus berupa teks.',
    });
  }

  if (message.length > CHAT_RULES.maxMessageLength) {
    return res.status(400).json({
      success: false,
      message: `Pesan terlalu panjang (maksimal ${CHAT_RULES.maxMessageLength} karakter).`,
    });
  }

  next();
}

module.exports = validateChatInput;
