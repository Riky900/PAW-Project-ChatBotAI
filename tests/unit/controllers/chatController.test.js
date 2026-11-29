import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';
import { pesanValid, balasanAI } from '../../fixtures/chat.js';
const require = createRequire(import.meta.url);
const geminiService = require('../../../services/gemini.service.js');
const { kirimPesan } = require('../../../controllers/chatController');

const buatRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('chatController.kirimPesan', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('200 dan balasan AI jika pesan valid (service di-mock)', async () => {
    vi.spyOn(geminiService, 'generateChatResponse').mockResolvedValue(balasanAI);
    const res = buatRes();
    await kirimPesan({ body: { message: pesanValid } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].data.reply).toBe(balasanAI);
  });
  it('mendukung key "pesan" dari frontend', async () => {
    vi.spyOn(geminiService, 'generateChatResponse').mockResolvedValue(balasanAI);
    const res = buatRes();
    await kirimPesan({ body: { pesan: pesanValid } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
  });
  it('400 jika pesan kosong', async () => {
    const res = buatRes();
    await kirimPesan({ body: {} }, res);
    expect(res.status).toHaveBeenCalledWith(400);
  });
  it('500 jika service melempar error', async () => {
    vi.spyOn(geminiService, 'generateChatResponse').mockRejectedValue(new Error('gagal'));
    const res = buatRes();
    await kirimPesan({ body: { message: pesanValid } }, res);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json.mock.calls[0][0].success).toBe(false);
  });
});
