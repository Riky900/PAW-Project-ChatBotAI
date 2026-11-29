import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const produkModel = require('../../../models/produkModel');

describe('produkModel', () => {
  it('getAll mengembalikan 5 produk', () => {
    expect(produkModel.getAll()).toHaveLength(5);
  });
  it('getById menemukan produk yang ada', () => {
    expect(produkModel.getById(2).nama).toBe('Keyboard Mechanical');
  });
  it('getById menerima id berupa string', () => {
    expect(produkModel.getById('3').nama).toBe('Mouse Wireless');
  });
  it('getById mengembalikan undefined jika id tidak ada', () => {
    expect(produkModel.getById(999)).toBeUndefined();
  });
  it('cariDalamTeks menemukan produk dari teks', () => {
    expect(produkModel.cariDalamTeks('harga webcam berapa?').nama).toBe('Webcam Full HD');
  });
  it('cariDalamTeks mengembalikan undefined jika tidak cocok', () => {
    expect(produkModel.cariDalamTeks('halo apa kabar')).toBeUndefined();
  });
});
