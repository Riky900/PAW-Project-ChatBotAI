// scripts/load-test.js
// Script Uji Beban (Load Testing) HTTP untuk mengukur p50, p95, p99, RPS, dan distribusi HTTP status.
// Jalankan terhadap server yang sedang aktif:
//   node scripts/load-test.js
//   node scripts/load-test.js --target=http://localhost:3000 --requests=200 --concurrency=20
const { performance } = require('perf_hooks');
const { calculatePercentile } = require('../utils/metrics');

/**
 * Mem-parsing argumen CLI (--key=value) dengan nilai default.
 * @param {string[]} argv - Argumen proses (process.argv.slice(2)).
 * @returns {{ target: string, requests: number, concurrency: number, timeoutMs: number, endpoints: string[] }}
 */
function parseArgs(argv) {
  const map = {};
  argv.forEach((arg) => {
    const m = arg.match(/^--([^=]+)=(.*)$/);
    if (m) map[m[1]] = m[2];
  });

  const target = (map.target || process.env.LOAD_TARGET || 'http://localhost:3000').replace(/\/+$/, '');
  const requests = Math.max(1, Number(map.requests || process.env.LOAD_REQUESTS || 200));
  const concurrency = Math.max(1, Number(map.concurrency || process.env.LOAD_CONCURRENCY || 20));
  const timeoutMs = Math.max(500, Number(map.timeout || process.env.LOAD_TIMEOUT_MS || 5000));
  const endpointsRaw = map.endpoints || process.env.LOAD_ENDPOINTS || '/health,/,/api/status,/api/metrics';
  const endpoints = endpointsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return { target, requests, concurrency, timeoutMs, endpoints };
}

/**
 * Menjalankan satu HTTP GET request dan mengukur durasinya.
 * @param {string} url - URL lengkap endpoint.
 * @param {number} timeoutMs - Batas waktu tunggu dalam milidetik.
 * @returns {Promise<{ status: string, durationMs: number, error?: string }>}
 */
async function sendOneRequest(url, timeoutMs) {
  const start = performance.now();
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs),
    });
    // Konsumsi body agar koneksi benar-benar selesai
    await res.arrayBuffer();
    const durationMs = performance.now() - start;
    return { status: String(res.status), durationMs };
  } catch (err) {
    const durationMs = performance.now() - start;
    const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
    return {
      status: isTimeout ? 'TIMEOUT' : 'ERROR',
      durationMs,
      error: err.message,
    };
  }
}

/**
 * Menjalankan load test pada satu endpoint dengan concurrency worker pool.
 * @param {string} target - Base URL server (contoh: http://localhost:3000).
 * @param {string} endpoint - Path endpoint (contoh: /health).
 * @param {number} totalRequests - Total jumlah request.
 * @param {number} concurrency - Jumlah request paralel bersamaan.
 * @param {number} timeoutMs - Batas waktu per request.
 * @returns {Promise<Object>} Hasil statistik load testing untuk endpoint tersebut.
 */
async function runEndpointLoadTest(target, endpoint, totalRequests, concurrency, timeoutMs) {
  const url = `${target}${endpoint}`;
  const durations = [];
  const statusCounts = {};
  let nextIndex = 0;

  const startAll = performance.now();

  const worker = async () => {
    while (true) {
      const idx = nextIndex++;
      if (idx >= totalRequests) break;
      const result = await sendOneRequest(url, timeoutMs);
      durations.push(result.durationMs);
      statusCounts[result.status] = (statusCounts[result.status] || 0) + 1;
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, totalRequests) }, () => worker());
  await Promise.all(workers);

  const totalTimeSec = (performance.now() - startAll) / 1000;
  const sorted = [...durations].sort((a, b) => a - b);
  const rps = totalTimeSec > 0 ? Number((totalRequests / totalTimeSec).toFixed(2)) : 0;

  const statusSummary = Object.entries(statusCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, count]) => `${code}: ${count}`)
    .join(', ');

  return {
    endpoint,
    totalRequests,
    p50: calculatePercentile(sorted, 50),
    p95: calculatePercentile(sorted, 95),
    p99: calculatePercentile(sorted, 99),
    rps,
    statusCounts,
    statusSummary,
  };
}

/**
 * Menghitung rekapitulasi status/error gabungan dari seluruh hasil endpoint.
 * @param {Array<Object>} results - Array hasil dari runEndpointLoadTest.
 * @returns {Array<{ Status: string, Jumlah: number, Keterangan: string }>}
 */
function buildErrorRecap(results) {
  let ok2xx = 0;
  let err4xx = 0;
  let err5xx = 0;
  let timeout = 0;
  let networkErr = 0;

  results.forEach((r) => {
    Object.entries(r.statusCounts).forEach(([code, count]) => {
      if (code === 'TIMEOUT') timeout += count;
      else if (code === 'ERROR') networkErr += count;
      else {
        const num = Number(code);
        if (num >= 200 && num < 400) ok2xx += count;
        else if (num >= 400 && num < 500) err4xx += count;
        else if (num >= 500) err5xx += count;
      }
    });
  });

  return [
    { Status: '2xx/3xx OK', Jumlah: ok2xx, Keterangan: 'Request berhasil diproses server.' },
    { Status: '4xx', Jumlah: err4xx, Keterangan: 'Client error.' },
    { Status: '5xx', Jumlah: err5xx, Keterangan: 'Server error.' },
    { Status: 'Timeout', Jumlah: timeout, Keterangan: 'Request melewati batas waktu.' },
    { Status: 'Network Error', Jumlah: networkErr, Keterangan: 'Gagal terhubung ke server.' },
  ];
}

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  console.log('\n=== LOAD TESTING APLIKASI ===');
  console.log(`Target         : ${cfg.target}`);
  console.log(`Jumlah request : ${cfg.requests} per endpoint`);
  console.log(`Concurrency    : ${cfg.concurrency}`);
  console.log(`Endpoint       : ${cfg.endpoints.join(', ')}\n`);

  const results = [];
  for (const ep of cfg.endpoints) {
    const res = await runEndpointLoadTest(cfg.target, ep, cfg.requests, cfg.concurrency, cfg.timeoutMs);
    results.push(res);
  }

  console.log('--- Tabel Hasil Load Testing ---');
  console.table(
    results.map((r) => ({
      Endpoint: r.endpoint,
      p50: `${r.p50} ms`,
      p95: `${r.p95} ms`,
      p99: `${r.p99} ms`,
      RPS: r.rps,
      'HTTP Status': r.statusSummary,
    }))
  );

  console.log('--- Rekapitulasi Status & Error ---');
  console.table(buildErrorRecap(results));
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Load test gagal:', err.message);
    process.exit(1);
  });
}

module.exports = { parseArgs, sendOneRequest, runEndpointLoadTest, buildErrorRecap };
