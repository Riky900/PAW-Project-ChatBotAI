// Validasi + sanitasi data produk di SISI SERVER (tidak bergantung pada validasi HTML di frontend)
const { bersihkanTeks } = require('./sanitize');

const MAKS_HARGA = 1000000000; // 1 miliar
const MAKS_STOK = 100000;

// Terima number atau string angka murni ("15000"), selain itu dianggap tidak valid
const keAngka = (nilai) => {
  if (typeof nilai === 'number') return nilai;
  if (typeof nilai === 'string' && /^\d+(\.\d+)?$/.test(nilai.trim())) return Number(nilai.trim());
  return NaN;
};

const validasiProduk = (body) => {
  const errors = {};
  const data = {};
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};

  // Teks wajib: nama & kategori
  [['nama', 100], ['kategori', 50]].forEach(([field, maks]) => {
    if (typeof b[field] !== 'string') {
      errors[field] = `${field} wajib diisi dan harus berupa teks.`;
      return;
    }
    const bersih = bersihkanTeks(b[field]);
    if (!bersih) errors[field] = `${field} tidak boleh kosong.`;
    else if (bersih.length > maks) errors[field] = `${field} maksimal ${maks} karakter.`;
    else data[field] = bersih;
  });

  // Angka: harga
  const harga = keAngka(b.harga);
  if (!Number.isFinite(harga)) errors.harga = 'harga harus berupa angka.';
  else if (harga < 0 || harga > MAKS_HARGA) errors.harga = `harga harus antara 0 dan ${MAKS_HARGA}.`;
  else data.harga = harga;

  // Angka bulat: stok
  const stok = keAngka(b.stok);
  if (!Number.isInteger(stok)) errors.stok = 'stok harus berupa bilangan bulat.';
  else if (stok < 0 || stok > MAKS_STOK) errors.stok = `stok harus antara 0 dan ${MAKS_STOK}.`;
  else data.stok = stok;

  // Opsional: deskripsi
  if (b.deskripsi !== undefined && b.deskripsi !== null && b.deskripsi !== '') {
    if (typeof b.deskripsi !== 'string') errors.deskripsi = 'deskripsi harus berupa teks.';
    else {
      const d = bersihkanTeks(b.deskripsi);
      if (d.length > 500) errors.deskripsi = 'deskripsi maksimal 500 karakter.';
      else data.deskripsi = d;
    }
  } else {
    data.deskripsi = '';
  }

  // Opsional: gambar (hanya path lokal /images/... atau URL http/https)
  if (b.gambar !== undefined && b.gambar !== null && b.gambar !== '') {
    if (typeof b.gambar !== 'string' || b.gambar.length > 255 || !/^(\/[\w\-./]+|https?:\/\/[^\s<>"']+)$/.test(b.gambar.trim())) {
      errors.gambar = 'gambar harus berupa path (/images/...) atau URL http(s) yang valid.';
    } else data.gambar = b.gambar.trim();
  }

  return { valid: Object.keys(errors).length === 0, errors, data };
};

module.exports = { validasiProduk, MAKS_HARGA, MAKS_STOK };