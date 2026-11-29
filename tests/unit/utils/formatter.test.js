import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { formatRupiah, formatTimestamp } = require('../../../utils/formatter');

describe('formatter - formatRupiah', () => {
  it('memformat angka ke Rupiah', () => {
    expect(formatRupiah(450000)).toBe('Rp 450.000');
  });
  it('menerima angka dalam bentuk string', () => {
    expect(formatRupiah('25000')).toBe('Rp 25.000');
  });
  it('angka 0 menjadi Rp 0', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
  });
});

describe('formatter - formatTimestamp', () => {
  it('mengembalikan string tanggal', () => {
    const hasil = formatTimestamp(new Date('2026-11-01T04:20:35Z'));
    expect(typeof hasil).toBe('string');
    expect(hasil).toContain('2026');
  });
});
