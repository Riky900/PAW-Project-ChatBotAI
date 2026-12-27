import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { ai } = require('../../../config/gemini.js');
const produkModel = require('../../../models/produkModel.js');
const { generateChatResponse } = require('../../../services/gemini.service.js');

describe('gemini.service.generateChatResponse', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(produkModel, 'getAll').mockResolvedValue([
      { id: 2, nama: 'Keyboard Mechanical', kategori: 'Komputer', harga: 450000, stok: 15 },
    ]);
  });
  afterEach(() => vi.restoreAllMocks());

  it('mengembalikan teks dari Gemini (API di-mock)', async () => {
    const spy = vi.spyOn(ai.models, 'generateContent').mockResolvedValue({ text: 'Halo dari AI' });
    const hasil = await generateChatResponse('halo');
    expect(hasil).toBe('Halo dari AI');
    expect(spy).toHaveBeenCalledOnce();
  });
  it('mengirim katalog produk ke dalam systemInstruction', async () => {
    const spy = vi.spyOn(ai.models, 'generateContent').mockResolvedValue({ text: 'ok' });
    await generateChatResponse('halo');
    expect(spy.mock.calls[0][0].config.systemInstruction).toContain('Keyboard Mechanical');
  });
  it('fallback ramah jika Gemini error 503', async () => {
    const err = new Error('overloaded');
    err.status = 503;
    vi.spyOn(ai.models, 'generateContent').mockRejectedValue(err);
    const hasil = await generateChatResponse('halo');
    expect(hasil).toContain('503');
  });
  it('melempar error jika Gemini gagal selain 503', async () => {
    vi.spyOn(ai.models, 'generateContent').mockRejectedValue(new Error('boom'));
    await expect(generateChatResponse('halo')).rejects.toThrow('Gagal terhubung ke layanan AI Gemini.');
  });
});
