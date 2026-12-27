import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const produkModel = require('../../../models/produkModel');

const SAMPLE_PRODUK = [
  { id: 1, nama: 'Headset Bluetooth', kategori: 'Audio', harga: 250000, stok: 20 },
  { id: 2, nama: 'Keyboard Mechanical', kategori: 'Komputer', harga: 450000, stok: 15 },
  { id: 3, nama: 'Mouse Wireless', kategori: 'Komputer', harga: 150000, stok: 40 },
  { id: 4, nama: 'Power Bank 10000mAh', kategori: 'Aksesoris', harga: 180000, stok: 30 },
  { id: 5, nama: 'Webcam Full HD', kategori: 'Komputer', harga: 320000, stok: 12 },
];

describe('produkModel (Sequelize)', () => {
  beforeEach(() => {
    vi.spyOn(produkModel.Produk, 'findAll').mockResolvedValue(SAMPLE_PRODUK);
    vi.spyOn(produkModel.Produk, 'findByPk').mockImplementation(async (id) =>
      SAMPLE_PRODUK.find((p) => p.id === Number(id)) || null
    );
  });
  afterEach(() => vi.restoreAllMocks());

  it('getAll mengembalikan 5 produk', async () => {
    expect(await produkModel.getAll()).toHaveLength(5);
  });

  it('getById menemukan produk yang ada', async () => {
    expect((await produkModel.getById(2)).nama).toBe('Keyboard Mechanical');
  });

  it('getById menerima id berupa string', async () => {
    expect((await produkModel.getById('3')).nama).toBe('Mouse Wireless');
  });

  it('getById mengembalikan undefined jika id tidak ada', async () => {
    expect(await produkModel.getById(999)).toBeUndefined();
  });

  it('cariDalamTeks menemukan produk dari teks', async () => {
    expect((await produkModel.cariDalamTeks('harga webcam berapa?')).nama).toBe('Webcam Full HD');
  });

  it('cariDalamTeks mengembalikan undefined jika tidak cocok', async () => {
    expect(await produkModel.cariDalamTeks('halo apa kabar')).toBeUndefined();
  });
});
