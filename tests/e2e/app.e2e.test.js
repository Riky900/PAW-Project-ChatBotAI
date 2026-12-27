import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const app = require('../../server.js');
const produkModel = require('../../models/produkModel.js');
const faqModel = require('../../models/faqModel.js');
const geminiService = require('../../services/gemini.service.js');

describe('End-to-End Testing (Server HTTP Nyata)', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('Skenario Berhasil: GET /health mengembalikan 200 dan header X-Request-Id', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.status).toBe('ok');
    expect(res.headers.get('x-request-id')).toMatch(/^req-/);
  });

  it('Skenario Berhasil: GET / merender halaman awal aplikasi (200 HTML)', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('Masuk');
  });

  it('Skenario Berhasil: POST /api/chat memproses pesan valid', async () => {
    vi.spyOn(faqModel, 'cari').mockResolvedValueOnce({
      jawaban: 'Chatbot aktif 24 jam. Tim CS tersedia 08.00-21.00 WIB.',
    });
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'jam layanan toko kapan?' }),
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.reply).toContain('24 jam');
  });

  it('Skenario Gagal (Validasi Ditolak): POST /api/chat dengan pesan kosong mengembalikan 400', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.message).toContain('tidak boleh kosong');
  });

  it('Skenario Gagal (Validasi Ditolak): POST /api/produk tanpa password admin mengembalikan 401', async () => {
    const res = await fetch(`${baseUrl}/api/produk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama: 'Test', kategori: 'Audio', harga: 10000, stok: 5 }),
    });
    const body = await res.json();
    expect(res.status).toBe(401);
    expect(body.success).toBe(false);
  });

  it('Skenario Gagal (404): endpoint tidak dikenal mengembalikan 404 JSON', async () => {
    const res = await fetch(`${baseUrl}/api/endpoint-tidak-ada`);
    const body = await res.json();
    expect(res.status).toBe(404);
    expect(body.status).toBe('error');
  });

  it('Skenario Berhasil: GET /api/metrics merekam total request dan persentil latency', async () => {
    const res = await fetch(`${baseUrl}/api/metrics`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.metrics.total_requests).toBeGreaterThanOrEqual(6);
    expect(typeof body.metrics.latency_ms.p50).toBe('number');
    expect(typeof body.metrics.latency_ms.p95).toBe('number');
    expect(typeof body.metrics.latency_ms.p99).toBe('number');
    expect(body.metrics.memory_mb.rss).toBeGreaterThan(0);
  });
});
