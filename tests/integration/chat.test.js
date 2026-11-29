import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createRequire } from 'module';
import { pesanValid, pesanKosong, pesanPanjang, balasanAI } from '../fixtures/chat.js';
const require = createRequire(import.meta.url);
const app = require('../../app.js');
const geminiService = require('../../services/gemini.service.js');

// Alur: request -> route -> middleware validasi -> controller -> service Gemini (di-mock) -> response
describe('Integrasi: POST /api/chat', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('200 + balasan AI untuk pesan valid', async () => {
    vi.spyOn(geminiService, 'generateChatResponse').mockResolvedValue(balasanAI);
    const res = await request(app).post('/api/chat').send({ message: pesanValid });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reply).toBe(balasanAI);
  });
  it('400 jika pesan kosong', async () => {
    const res = await request(app).post('/api/chat').send({ message: pesanKosong });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
  it('400 jika pesan lebih dari 500 karakter', async () => {
    const res = await request(app).post('/api/chat').send({ message: pesanPanjang });
    expect(res.status).toBe(400);
  });
  it('500 jika service AI error', async () => {
    vi.spyOn(geminiService, 'generateChatResponse').mockRejectedValue(new Error('down'));
    const res = await request(app).post('/api/chat').send({ message: pesanValid });
    expect(res.status).toBe(500);
  });
});
