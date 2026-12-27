// routes/monitoringRoutes.js
// Endpoint pemantauan kesehatan server, kesiapan database, dan metrik performa.
const express = require('express');
const router = express.Router();
const { getHealth, getReady, getMetrics } = require('../controllers/monitoringController');

router.get('/health', getHealth);
router.get('/ready', getReady);
router.get('/api/metrics', getMetrics);

module.exports = router;
