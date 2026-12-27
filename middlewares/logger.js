// middlewares/logger.js
// Middleware request logging terstruktur (JSON), X-Request-Id tracing, dan pencatatan metrik performa.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { recordRequest } = require('../utils/metrics');

const logDir = path.join(__dirname, '..', 'logs');
const logFile = path.join(logDir, 'access.log');

/**
 * Menghasilkan ID unik pendek untuk menelusuri setiap HTTP request.
 * @returns {string} Format req-<8 hex chars>.
 */
function generateRequestId() {
  return 'req-' + crypto.randomBytes(4).toString('hex');
}

/**
 * Middleware Express untuk menyisipkan X-Request-Id, mengukur durasi request,
 * mencatat metrik performa, dan menulis log JSON terstruktur (tanpa data sensitif).
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi next middleware.
 */
const logger = (req, res, next) => {
  const startNs = process.hrtime.bigint();
  const incomingId = req.headers['x-request-id'];
  const requestId =
    typeof incomingId === 'string' && incomingId.trim() ? incomingId.trim().slice(0, 64) : generateRequestId();

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    const roundedMs = Number(durationMs.toFixed(2));

    recordRequest(res.statusCode, roundedMs);

    // Hanya catat path tanpa query string sensitif, tanpa body/header/token/password
    const safePath = (req.originalUrl || req.url || '/').split('?')[0];

    const logEntry = {
      timestamp: new Date().toISOString(),
      request_id: requestId,
      method: req.method,
      path: safePath,
      status: res.statusCode,
      response_time_ms: roundedMs,
    };

    const line = JSON.stringify(logEntry);
    if (process.env.NODE_ENV !== 'test') {
      console.log(line);
      fs.mkdir(logDir, { recursive: true }, () => {
        fs.appendFile(logFile, line + '\n', () => {});
      });
    }
  });

  next();
};

module.exports = logger;
