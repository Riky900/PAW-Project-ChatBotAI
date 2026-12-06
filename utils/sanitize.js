// Utilitas sanitasi input (Week 12)

// Buang karakter kontrol, hapus tag HTML (<b>, <script>, <img ...>), lalu trim spasi depan/belakang
const bersihkanTeks = (nilai) =>
  String(nilai === undefined || nilai === null ? '' : nilai)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim();

// Escape karakter HTML supaya tampil sebagai teks, bukan diproses browser
const escapeHtml = (nilai) =>
  String(nilai === undefined || nilai === null ? '' : nilai)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

module.exports = { bersihkanTeks, escapeHtml };