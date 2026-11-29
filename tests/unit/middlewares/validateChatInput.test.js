import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'module';
import { pesanValid, pesanKosong, pesanPanjang } from '../../fixtures/chat.js';
const require = createRequire(import.meta.url);
const validateChatInput = require('../../../middlewares/validateChatInput');

const buatRes = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('validateChatInput', () => {
  it('memanggil next() jika pesan valid', () => {
    const next = vi.fn();
    const res = buatRes();
    validateChatInput({ body: { message: pesanValid } }, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
  it('400 jika pesan kosong / hanya spasi', () => {
    const next = vi.fn();
    const res = buatRes();
    validateChatInput({ body: { message: pesanKosong } }, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
  it('400 jika message bukan string', () => {
    const res = buatRes();
    validateChatInput({ body: { message: 123 } }, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
  });
  it('400 jika pesan lebih dari 500 karakter', () => {
    const res = buatRes();
    validateChatInput({ body: { message: pesanPanjang } }, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toContain('terlalu panjang');
  });
});
