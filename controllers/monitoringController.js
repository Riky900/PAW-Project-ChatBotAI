// controllers/monitoringController.js
// Controller untuk endpoint pemantauan kesehatan, kesiapan dependensi, dan metrik performa.
const { checkConnection } = require('../config/database');
const { getMetricsSummary } = require('../utils/metrics');
const config = require('../config/config');

/**
 * GET /health
 * Memeriksa apakah proses aplikasi sedang berjalan dan merespons HTTP request.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
const getHealth = (req, res) => {
  res.status(200).json({
    status: 'ok',
    app: config.appName,
    uptime_seconds: Math.round(process.uptime()),
    request_id: req.requestId || null,
    timestamp: new Date().toISOString(),
  });
};

/**
 * GET /ready
 * Memeriksa kesiapan aplikasi beserta konektivitas database MySQL (via Sequelize).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
const getReady = async (req, res) => {
  const dbConnected = await checkConnection();
  const statusCode = dbConnected ? 200 : 503;

  res.status(statusCode).json({
    status: dbConnected ? 'ready' : 'not_ready',
    dependencies: {
      database: dbConnected ? 'connected' : 'disconnected',
    },
    request_id: req.requestId || null,
    timestamp: new Date().toISOString(),
  });
};

/**
 * GET /api/metrics
 * Mengembalikan ringkasan metrik performa (p50, p95, p99, total request, HTTP status, error 5xx, memory usage).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
const getMetrics = (req, res) => {
  res.status(200).json({
    status: 'ok',
    request_id: req.requestId || null,
    metrics: getMetricsSummary(),
  });
};

module.exports = {
  getHealth,
  getReady,
  getMetrics,
};
