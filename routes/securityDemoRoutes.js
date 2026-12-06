// Halaman demo untuk Week 12: membandingkan <%= %> (auto-escape) dan <%- %> (raw HTML).
// Hanya aktif di lingkungan lokal (bukan production).
const express = require('express');
const router = express.Router();

router.get('/demo-escape', (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ status: 'error', message: 'Endpoint tidak ditemukan' });
  }
  const input = typeof req.query.input === 'string' ? req.query.input : '<b>apa gitu</b>';
  res.render('demo-escape', { input });
});

module.exports = router;