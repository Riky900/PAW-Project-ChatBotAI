// server.js
// Satu-satunya entry point server aplikasi (menggantikan app.js).
// Jalankan dengan: npm start  atau  npm run dev
const express = require('express');
const path = require('path');

const config = require('./config/config');
const configTelegram = require('./config/configTelegram');
const logger = require('./middlewares/logger');
const { attachUser, requireLogin } = require('./middlewares/auth');
const { formatRupiah, formatTimestamp } = require('./utils/formatter');

const monitoringRoutes = require('./routes/monitoringRoutes');
const securityDemoRoutes = require('./routes/securityDemoRoutes');
const chatRoutes = require('./routes/chatRoutes');
const apiRoutes = require('./routes/apiRoutes');
const authRoutes = require('./routes/authRoutes');
const viewRoutes = require('./routes/viewRoutes');
const panelRoutes = require('./routes/panelRoutes');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.locals.formatRupiah = formatRupiah;
app.locals.formatTimestamp = formatTimestamp;

app.use(logger);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(attachUser);

/**
 * Memvalidasi konfigurasi Telegram Bot saat server dijalankan.
 * @returns {{ valid: boolean, hasToken: boolean, hasChatId: boolean, warnings: string[] }}
 */
function validasiKonfigurasiBot() {
  const hasil = configTelegram.validate();
  if (!hasil.valid && process.env.NODE_ENV !== 'test') {
    hasil.warnings.forEach((w) => console.warn(`[bot-config] ${w}`));
  }
  return hasil;
}

// Menyisipkan skrip tambahan (Hubungi staf, rating, menu per role) ke halaman toko
const sisipkanChatExtras = (req, res, next) => {
  const renderAsli = res.render.bind(res);
  res.render = (view, options, cb) => {
    renderAsli(view, options, (err, html) => {
      if (err) return cb ? cb(err) : next(err);
      res.send(html.replace('</body>', '<script src="/js/chat-extras.js"></script>\n</body>'));
    });
  };
  next();
};

// Monitoring endpoints (/health, /ready, /api/metrics)
app.use('/', monitoringRoutes);

// Demo HTML escaping (Week 12, lokal)
app.use('/', securityDemoRoutes);

// API Routes (chatRoutes & apiRoutes terpisah rapi tanpa konflik)
app.use('/api', chatRoutes);
app.use('/api', apiRoutes);

// Halaman Web
app.use('/', authRoutes);
app.use('/toko', requireLogin, sisipkanChatExtras, viewRoutes);
app.use('/', panelRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Endpoint tidak ditemukan',
    request_id: req.requestId || null,
  });
});

// Global Error Handler
app.use((err, req, res, _next) => {
  console.error(`[error][${req.requestId || '-'}]`, err.message);
  res.status(err.status || 500).json({
    status: 'error',
    message: 'Terjadi kesalahan internal pada server.',
    request_id: req.requestId || null,
  });
});

if (require.main === module) {
  validasiKonfigurasiBot();
  app.listen(config.port, () => {
    console.log(`Server berjalan di http://localhost:${config.port}`);
  });
}

module.exports = app;
module.exports.validasiKonfigurasiBot = validasiKonfigurasiBot;
