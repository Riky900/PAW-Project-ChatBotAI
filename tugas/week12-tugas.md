# Tugas Praktikum 12 - Implementasi dan Pengujian Keamanan Aplikasi

Nama : Fadlan Nasrizal Parma
NIM  : 20240140224
Project : PAW-Project-ChatBotAI (lanjutan dari minggu sebelumnya, tidak bikin repo baru)

Semua pengujian dilakukan di project lokal (`npm start`, http://localhost:3000).

## 1. Validasi Input Server-Side

Sebelum diperbaiki, endpoint tambah dan edit produk cuma mengecek password admin, datanya langsung masuk ke query. Aku tambah `utils/validasiProduk.js` dan dipanggil di `produkController`, jadi validasi jalan di backend walaupun validasi HTML di frontend dilewati.

| Skenario | Payload | Hasil |
|---|---|---|
| Angka sangat besar | `harga: 99999999999999999999` | 400, error di field harga |
| Satu field kosong | tanpa `nama` | 400, error di field nama |
| Tipe data salah | `harga: "abc"` | 400, error di field harga |

![angka besar](./screenshots/week12/01-validasi-angka-besar.png)
![field kosong](./screenshots/week12/02-validasi-field-kosong.png)
![tipe data](./screenshots/week12/03-validasi-tipe-data.png)

**Analisis:** Backend menolak data yang tidak valid dengan status 400 dan pesan error per field. Data yang salah tidak masuk database karena `produkModel.create` tidak dipanggil kalau validasi gagal. Ini penting karena orang bisa kirim request langsung lewat Postman atau console tanpa lewat form, jadi validasi frontend saja tidak cukup.

## 2. Sanitasi Input

Payload: `  Rizki Ramadan  ` dan `<b>tes</b>`. Aku tambah `utils/sanitize.js` (`bersihkanTeks`) untuk trim spasi dan buang tag HTML.

| Input | Setelah sanitasi |
|---|---|
| `  Rizki Ramadan  ` | `Rizki Ramadan` |
| `<b>tes</b>` | `tes` |

![sanitasi](./screenshots/week12/04-sanitasi.png)

**Analisis:** Spasi di awal dan akhir hilang, tag HTML dibuang tapi isi teksnya tetap ada, jadi makna input yang valid tidak berubah. Kekurangannya, teks yang memang memakai tanda `<...>` ikut terhapus, tapi untuk nama produk itu masih wajar.

## 3. HTML Escaping

Halaman uji: `/demo-escape?input=<img src=x onerror=alert(1)>`.

| Output EJS | Hasil |
|---|---|
| `<%= input %>` | Tampil sebagai teks biasa, gambar tidak diproses browser |
| `<%- input %>` | Diproses sebagai HTML, `onerror` jalan dan muncul alert |

Untuk payload `<b>apa gitu</b>`: dengan `<%=` tampil apa adanya sebagai teks, dengan `<%-` tulisannya jadi tebal.

![escaping](./screenshots/week12/05-html-escaping.png)

**Analisis:** `<%= %>` mengubah karakter seperti `<` jadi `&lt;`, jadi browser hanya menampilkannya sebagai teks. `<%- %>` tidak mengubah apa-apa, jadi script ikut dijalankan. Makanya input user sebaiknya selalu pakai `<%= %>`. Di project ini data user di view sudah pakai `<%= %>`, dan `<%- %>` hanya dipakai untuk `include` partial.

## 4. SQL Injection

Payload: `' OR '1'='1` pada pencarian `GET /api/produk?q=...`.

![sql injection](./screenshots/week12/06-sql-injection.png)

**Hasil:** AMAN, hasil pencarian `[]`. **Analisis:** Semua query memakai parameterized query (tanda `?` di mysql2), misalnya `WHERE nama LIKE ? OR kategori LIKE ?`. Input dikirim terpisah dari perintah SQL, jadi payload hanya dianggap teks pencarian dan tidak bisa mengubah logika query.

## 5. XSS

Payload: `<script>alert('XSS dari ' + document.cookie)</script>`

**a) Chat AI.** Pesan tampil sebagai teks biasa, script tidak jalan.

![xss chat](./screenshots/week12/07-xss-chat.png)

**b) Tabel produk di panel admin (rentan, sudah diperbaiki).** Tabelnya dibuat dengan `innerHTML` dan nama produk dimasukkan mentah, jadi produk dengan nama berisi tag `<img onerror=...>` bisa menjalankan script saat admin membuka panel (stored XSS). Perbaikannya ada dua lapis: backend membuang tag HTML dari input, dan frontend memakai fungsi `esc()` sebelum data masuk `innerHTML`. Setelah diperbaiki, nama produk tampil sebagai teks dan tidak ada popup.

![xss admin](./screenshots/week12/08-xss-admin-setelah.png)

**Analisis:** Chat aman karena pesan ditampilkan lewat `textContent`, bukan `innerHTML`. Cookie login (`sid`) memakai flag `HttpOnly`, jadi `document.cookie` tidak bisa membaca cookie sesi walaupun ada XSS. Yang belum ada adalah Content Security Policy (CSP), itu bisa jadi perbaikan berikutnya.

## Ringkasan

| Pengujian | Sebelum | Perbaikan | Sesudah |
|---|---|---|---|
| Validasi server-side | Rentan | `validasiProduk` di controller | Aman |
| Sanitasi | Belum ada | `bersihkanTeks` | Sesuai |
| HTML escaping | Aman | - | Aman |
| SQL injection | Aman | - | Aman |
| XSS chat | Aman | - | Aman |
| XSS tabel admin | Rentan | `esc()` + sanitasi backend | Aman |