// utils/metrics.js
// Pelacakan metrik performa HTTP in-memory (total request, p50/p95/p99, status HTTP, error 5xx, memory usage).

const MAX_SAMPLES = 10000;

const state = {
  totalRequests: 0,
  error5xx: 0,
  statusCounts: {},
  durationsMs: [],
  startedAt: Date.now(),
};

/**
 * Menghitung persentil dari array angka durasi.
 * @param {number[]} sortedValues - Array durasi yang sudah terurut menaik.
 * @param {number} percentile - Persentil yang diinginkan (0-100), misal 50, 95, 99.
 * @returns {number} Nilai persentil dibulatkan 2 desimal.
 */
function calculatePercentile(sortedValues, percentile) {
  if (!sortedValues.length) return 0;
  const idx = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(idx, sortedValues.length - 1));
  return Number(sortedValues[clamped].toFixed(2));
}

/**
 * Mencatat satu request yang selesai diproses server.
 * @param {number} statusCode - Kode status HTTP respons.
 * @param {number} durationMs - Durasi pemrosesan request dalam milidetik.
 */
function recordRequest(statusCode, durationMs) {
  state.totalRequests += 1;
  const codeKey = String(statusCode);
  state.statusCounts[codeKey] = (state.statusCounts[codeKey] || 0) + 1;

  if (statusCode >= 500) {
    state.error5xx += 1;
  }

  state.durationsMs.push(Number(durationMs));
  if (state.durationsMs.length > MAX_SAMPLES) {
    state.durationsMs.shift();
  }
}

/**
 * Mengambil ringkasan metrik performa aplikasi saat ini.
 * @returns {Object} Ringkasan metrik termasuk p50, p95, p99, status HTTP, error 5xx, dan penggunaan memori.
 */
function getMetricsSummary() {
  const sorted = [...state.durationsMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const avg = sorted.length ? Number((sum / sorted.length).toFixed(2)) : 0;
  const mem = process.memoryUsage();

  return {
    total_requests: state.totalRequests,
    error_5xx: state.error5xx,
    http_status: { ...state.statusCounts },
    latency_ms: {
      p50: calculatePercentile(sorted, 50),
      p95: calculatePercentile(sorted, 95),
      p99: calculatePercentile(sorted, 99),
      avg,
      samples: sorted.length,
    },
    memory_mb: {
      rss: Number((mem.rss / 1024 / 1024).toFixed(2)),
      heap_total: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
      heap_used: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
      external: Number((mem.external / 1024 / 1024).toFixed(2)),
    },
    uptime_seconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Mereset state metrik (digunakan untuk pengujian).
 */
function resetMetrics() {
  state.totalRequests = 0;
  state.error5xx = 0;
  state.statusCounts = {};
  state.durationsMs = [];
  state.startedAt = Date.now();
}

module.exports = {
  calculatePercentile,
  recordRequest,
  getMetricsSummary,
  resetMetrics,
};
