import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const app = require('../../server.js');
const produkModel = require('../../models/produkModel.js');

const SAMPLE_PRODUK = [
  { id: 1, nama: 'Headset Bluetooth', kategori: 'Audio', harga: 250000, stok: 20 },
  { id: 2, nama: 'Keyboard Mechanical', kategori: 'Komputer', harga: 450000, stok: 15 },
  { id: 3, nama: 'Mouse Wireless', kategori: 'Komputer', harga: 150000, stok: 40 },
  { id: 4, nama: 'Power Bank 10000mAh', kategori: 'Aksesoris', harga: 180000, stok: 30 },
  { id: 5, nama: 'Webcam Full HD', kategori: 'Komputer', harga: 320000, stok: 12 },
];

describe('Integrasi: endpoint produk, status, monitoring, halaman, 404', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(produkModel, 'getAll').mockResolvedValue(SAMPLE_PRODUK);
  });
  afterEach(() => vi.restoreAllMocks());

  it('GET /api/produk mengembalikan daftar produk', async () => {
    const res = await request(app).get('/api/produk');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body[0]).toHaveProperty('nama');
  });

  it('GET /api/status mengembalikan status ok', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /health mengembalikan status ok dan X-Request-Id', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toMatch(/^req-/);
  });

  it('GET /api/metrics mengembalikan ringkasan metrik performa', async () => {
    const res = await request(app).get('/api/metrics');
    expect(res.status).toBe(200);
    expect(res.body.metrics).toHaveProperty('total_requests');
    expect(res.body.metrics.latency_ms).toHaveProperty('p50');
    expect(res.body.metrics.latency_ms).toHaveProperty('p95');
    expect(res.body.metrics.latency_ms).toHaveProperty('p99');
  });

  it('GET / merender halaman login EJS', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Masuk');
  });

  it('404 untuk endpoint yang tidak ada', async () => {
    const res = await request(app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('error');
  });
});
