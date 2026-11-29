import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const app = require('../../app2.js');

describe('Integrasi: endpoint produk, status, halaman, 404', () => {
  beforeEach(() => vi.spyOn(console, 'log').mockImplementation(() => {}));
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
  it('GET / merender halaman EJS dengan produk', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Keyboard Mechanical');
  });
  it('404 untuk endpoint yang tidak ada', async () => {
    const res = await request(app).get('/api/tidak-ada');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('error');
  });
});
