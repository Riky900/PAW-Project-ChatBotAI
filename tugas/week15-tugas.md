# Laporan Praktikum Week 15 — Pengujian Menyeluruh, Monitoring Performa, dan Refactoring Aplikasi

## 1. Identitas Project dan Deskripsi Aplikasi

- **Nama Mahasiswa**: Fadlan Nasrizal Parma
- **NIM**: 20240140224
- **Nama Aplikasi**: ChatBot AI Store (`PAW-Project-ChatBotAI`)
- **Repository**: https://github.com/Riky900/PAW-Project-ChatBotAI
- **Deskripsi Singkat**: Aplikasi web katalog aksesori komputer dan gadget dengan asisten virtual berbasis Google Gemini AI, FAQ berbasis database, autentikasi 3 role (`pelanggan`, `admin`, `manager`), serta integrasi notifikasi dan command Telegram Bot.
- **Fungsi Utama**:
  - Manajemen autentikasi dan panel khusus 3 role (`pelanggan`, `admin`, `manager`).
  - Katalog produk dengan pencarian aman dan CRUD produk oleh admin.
  - Chatbot cerdas 3 lapis: pengecekan status pesanan pelanggan, pencocokan FAQ, dan fallback Google Gemini AI lengkap dengan eskalasi ke staf dan rating kepuasan.
  - Notifikasi pesanan baru serta command administratif Telegram Bot (`/start`, `/bantuan`, `/stok`, `/pesanan`).
  - Pemantauan performa dan kesehatan server (`/health`, `/ready`, `/api/metrics`, `X-Request-Id`, dan structured JSON logging).
- **Teknologi yang Digunakan**: Node.js, Express.js, EJS, MySQL, Sequelize ORM, `@google/genai`, Telegram Bot API, Vitest, Supertest.

### Screenshot Tampilan Aplikasi
![Halaman Katalog dan Chatbot](./screenshots/week15/01-tampilan-aplikasi.png)
![Halaman login](./screenshots/week15/02-login.png)
![Panel Admin](./screenshots/week15/03-panel-admin.png)


Tampilan halaman katalog produk dengan widget chatbot setelah login sebagai pelanggan.

---

## 2. Hasil Review Kode Bersama Asisten

Pada sesi review kode sebelum refactoring, struktur folder dan kode aplikasi diperiksa bersama asisten. Berikut temuan utama beserta rekomendasi perbaikannya:

| No | Area Review | Temuan Masalah | Rekomendasi Perbaikan |
|---|---|---|---|
| 1 | Entry Point Ganda | Terdapat `app.js` dan `server.js` di root yang memiliki konfigurasi Express terpisah sehingga membingungkan dan menyebabkan inkonsistensi saat testing. | Gunakan satu entry point saja yaitu `server.js` (ekspor `app` untuk kebutuhan testing) dan hapus `app.js`. |
| 2 | Struktur Bot & Command | File `bot.js` berada di root dan logika polling + command tercampur di `services/telegramBot.js`. Validasi konfigurasi bot juga belum terpusat. | Pisahkan bot ke folder `bot/bot.js`, pindahkan command handler ke `handler/botCommandHandler.js`, buat konfigurasi khusus `config/configTelegram.js`, dan panggil validasi konfigurasi bot di `server.js`. |
| 3 | Penempatan Utilitas & Service | `services/notifikasi.service.js` lebih tepat sebagai utility, `models/chatbotModel.js` bukan model DB melainkan service AI, `models/claudeModel.js` adalah *dead code* yang tidak dipakai, serta aturan bisnis & guardrails tersebar di banyak file. | Pindahkan notifikasi ke `utils/notifikasi.js`, pindahkan `chatbotModel.js` ke `services/chatbot.service.js`, hapus `claudeModel.js`, dan satukan aturan bisnis/guardrails ke `utils/rules.js`. |
| 4 | Duplikasi Route & Middleware | Terdapat dua file route chat (`routes/chat.routes.js` dan `routes/chatExtraRoutes.js`) serta duplikasi `POST /chat` dan middleware `logger` di `routes/apiRoutes.js`. | Gabungkan menjadi satu `routes/chatRoutes.js`, hapus duplikasi `/chat` dan `logger` per route pada `apiRoutes.js`. |
| 5 | Akses Database & Organisasi File | Query SQL manual tersebar di tiap model, file schema SQL tercecer di root (`schema.sql`, `schema_auth.sql`), dan diagram UML di folder terpisah (`uml/`). | Migrasikan layer database dan model ke **Sequelize ORM**, pindahkan schema SQL ke folder `database/`, dan pindahkan dokumentasi UML & auth ke folder `docs/`. |
| 6 | Logging & Monitoring | `middlewares/logger.js` hanya mencatat log teks polos tanpa `X-Request-Id`, belum ada metrik `p50/p95/p99`, dan belum ada endpoint `/health`, `/ready`, `/api/metrics`. | Ubah logger menjadi structured JSON + `X-Request-Id`, tambahkan `utils/metrics.js`, dan sediakan endpoint monitoring. |

### Contoh Kondisi Kode Sebelum dan Sesudah Perbaikan

**1) Penggabungan Route Chat & Penghapusan Duplikasi Logger**

*Sebelum (`routes/chat.routes.js` + `routes/chatExtraRoutes.js` + `routes/apiRoutes.js`):*
```js
// routes/chat.routes.js (tidak terpakai di server.js)
router.post('/chat', logger, validateChatInput, chatController.kirimPesan);

// routes/chatExtraRoutes.js (dipasang sebelum apiRoutes agar menimpa /api/chat)
router.get('/saya', chat.saya);
router.post('/chat', validateChatInput, chat.kirimPesanCerdas);
router.post('/chat/eskalasi', requireRole('pelanggan'), chat.hubungiStaf);
router.post('/chat/rating', requireRole('pelanggan'), chat.beriRating);
```

*Sesudah (`routes/chatRoutes.js`):*
```js
// Satu router terpadu tanpa konflik dengan apiRoutes.js
const express = require('express');
const router = express.Router();
const validateChatInput = require('../middlewares/validateChatInput');
const { requireRole } = require('../middlewares/auth');
const chatCerdas = require('../controllers/chatCerdasController');

router.get('/saya', chatCerdas.saya);
router.post('/chat', validateChatInput, chatCerdas.kirimPesanCerdas);
router.post('/chat/eskalasi', requireRole('pelanggan'), chatCerdas.hubungiStaf);
router.post('/chat/rating', requireRole('pelanggan'), chatCerdas.beriRating);

module.exports = router;
```

**2) Pemusatan Aturan & Guardrails AI (`utils/rules.js`)**

*Sebelum (`services/gemini.service.js`):*
```js
// System instruction dan aturan ditulis langsung (hardcoded) di dalam generateChatDetail
const systemInstruction = `
  Kamu adalah AI Assistant resmi untuk aplikasi katalog aksesori komputer dan gadget...
`;
```

*Sesudah (`services/gemini.service.js` memanggil `utils/rules.js`):*
```js
const { buildSystemInstruction } = require('../utils/rules');
// ...
const systemInstruction = buildSystemInstruction(daftarProduk);
```

---

## 3. Minimal Dua Sesi Refactoring

### Sesi Refactoring 1 — Restrukturisasi Folder, Pemisahan Modul Bot, dan Migrasi Sequelize ORM

- **Bagian yang Diperbaiki**:
  - Menghapus `app.js` sehingga hanya menggunakan `server.js` sebagai entry point tunggal sekaligus memanggil `validasiKonfigurasiBot()` saat startup.
  - Memindahkan bot ke `bot/bot.js`, command handler ke `handler/botCommandHandler.js`, konfigurasi Telegram ke `config/configTelegram.js`, notifikasi ke `utils/notifikasi.js`, `chatbotModel.js` ke `services/chatbot.service.js`, dan menghapus *dead code* `models/claudeModel.js`.
  - Memindahkan `schema.sql` dan `schema_auth.sql` ke `database/`, serta memindahkan `uml/` dan `README-AUTH.md` ke `docs/`.
  - Memusatkan aturan bisnis & guardrails ke `utils/rules.js`.
  - Menggabungkan `chat.routes.js` dan `chatExtraRoutes.js` menjadi `routes/chatRoutes.js` dan membersihkan duplikasi pada `routes/apiRoutes.js`.
  - Memigrasikan `config/database.js` dan seluruh model (`produkModel`, `userModel`, `faqModel`, `pesananModel`, `percakapanModel`, `statistikModel`, `models/index.js`) agar menggunakan **Sequelize ORM** (termasuk transaksi atomik pada pembuatan pesanan).
- **Alasan**: Struktur folder sebelumnya memiliki file tercecer di root, tanggung jawab bercampur (service di folder model, command di dalam service polling), duplikasi route, serta query mentah tanpa ORM.
- **Hasil Perubahan**: Struktur direktori menjadi bersih, modular, mudah dipelihara, dan seluruh kontrak fungsi antar layer tetap kompatibel.

### Sesi Refactoring 2 — Observability, Structured Request Logging, dan Endpoint Monitoring

- **Bagian yang Diperbaiki**:
  - Memperbarui `middlewares/logger.js` untuk menghasilkan/meneruskan header `X-Request-Id`, mengukur durasi request presisi tinggi (`process.hrtime.bigint()`), merekam metrik, dan menulis log dalam format JSON terstruktur tanpa mencatat data sensitif.
  - Menambahkan `utils/metrics.js` untuk menghitung `total_requests`, distribusi `http_status`, `error_5xx`, persentil latensi (`p50`, `p95`, `p99`, `avg`), serta penggunaan memori (`process.memoryUsage()`).
  - Menambahkan `controllers/monitoringController.js` dan `routes/monitoringRoutes.js` untuk menyediakan endpoint `GET /health`, `GET /ready` (mengecek `sequelize.authenticate()`), dan `GET /api/metrics`.
  - Menambahkan global error handler di `server.js` agar setiap error tak terduga mengembalikan JSON terstandarisasi lengkap dengan `request_id`.
- **Alasan**: Sebelumnya tidak ada cara menelusuri request individual (`X-Request-Id`), format log belum terstruktur untuk analisis, dan belum tersedia endpoint untuk memeriksa kesiapan database maupun metrik performa.
- **Hasil Perubahan**: Server kini menyediakan visibilitas penuh terhadap kesehatan proses, kesiapan database, dan performa latensi secara *real-time*.

---

## 4. Hasil Pengujian Ulang Setelah Refactoring

Pengujian ulang dilakukan menggunakan **Vitest** (Unit Test, Integration Test, dan End-to-End Test terhadap server HTTP nyata) serta pengujian server langsung.

| Kategori Pengujian | File Uji | Jumlah Test | Status |
|---|---|---:|---|
| Unit Test — Formatter | `tests/unit/utils/formatter.test.js` | 4 | Lulus |
| Unit Test — Monitoring & Bot Handler | `tests/unit/utils/monitoringAndBot.test.js` | 4 | Lulus |
| Unit Test — Validasi Chat Input | `tests/unit/middlewares/validateChatInput.test.js` | 4 | Lulus |
| Unit Test — Produk Model (Sequelize) | `tests/unit/models/produkModel.test.js` | 6 | Lulus |
| Unit Test — Chat Controller | `tests/unit/controllers/chatController.test.js` | 4 | Lulus |
| Unit Test — Gemini Service | `tests/unit/services/gemini.service.test.js` | 4 | Lulus |
| Integration Test — Chat API | `tests/integration/chat.test.js` | 4 | Lulus |
| Integration Test — Produk, Status, Monitoring, 404 | `tests/integration/produk.test.js` | 6 | Lulus |
| End-to-End Test — Server HTTP Nyata | `tests/e2e/app.e2e.test.js` | 7 | Lulus |
| **Total** | **9 file test** | **43 tests** | **100% Lulus (0 Error)** |

**Catatan Pengujian Ulang**:
- Sempat ditemukan 1 kegagalan awal pada `tests/unit/services/gemini.service.test.js` karena `produkModel.getAll()` belum di-mock saat MySQL lokal sedang nonaktif. Setelah mock ditambahkan pada unit test tersebut, seluruh 43 test lulus tanpa error.
- Fitur skenario berhasil (`GET /health`, `GET /`, `POST /api/chat` valid, `GET /api/metrics`) dan skenario gagal/validasi ditolak (`POST /api/chat` pesan kosong `400`, `POST /api/produk` tanpa password admin `401`, endpoint tidak ditemukan `404`) seluruhnya berjalan sesuai ekspektasi.

---

## 5. Link Video End-to-End Testing

Video berupa screen recording yang menampilkan server berjalan, endpoint monitoring, login pelanggan, chatbot, pembuatan pesanan (skenario berhasil), serta validasi yang ditolak (skenario gagal).

- **Tautan Video E2E Testing**: https://drive.google.com/file/d/1dAgACPDNct0Wu4dDGS1qyMmW5WWpMRUp/view?usp=sharing

---

## 6. Konfigurasi dan Hasil Load Testing

Pengujian beban dijalankan terhadap server aplikasi nyata (`node server.js`) menggunakan script `scripts/load-test.js`.

### Konfigurasi Pengujian
- **Target URL**: `http://localhost:3000`
- **Jumlah Request**: `200` request per endpoint (total `800` request)
- **Concurrency**: `20` worker paralel
- **Endpoint yang Diuji**: `/health`, `/`, `/api/status`, `/api/metrics`
- **Perintah Eksekusi**: `node scripts/load-test.js --requests=200 --concurrency=20 --target=http://localhost:3000`

### Tabel Hasil Load Testing

| Endpoint | p50 | p95 | p99 | RPS | HTTP Status |
|---|---:|---:|---:|---:|---|
| `/health` | 18.55 ms | 82.38 ms | 93.13 ms | 643.03 | `200: 200` |
| `/` | 46.55 ms | 60.67 ms | 67.91 ms | 399.23 | `200: 200` |
| `/api/status` | 12.48 ms | 17.26 ms | 17.61 ms | 1531.74 | `200: 200` |
| `/api/metrics` | 12.86 ms | 17.69 ms | 19.17 ms | 1445.83 | `200: 200` |

### Ringkasan Metrik Server (`GET /api/metrics` pasca Load Test)
- **Total Request Tercatat**: `800`
- **Server-side Latency**: `p50 = 6.07 ms`, `p95 = 30.78 ms`, `p99 = 40.99 ms`, `avg = 9.38 ms`
- **Error 5xx**: `0`
- **Memory Usage**: `RSS = 110.17 MB`, `Heap Total = 65.81 MB`, `Heap Used = 34.85 MB`

---

## 7. Analisis Log, Error, dan Kendala

### Contoh Request Log Terstruktur (`logs/access.log`)
```json
{"timestamp":"2026-12-27T03:26:19.120Z","request_id":"req-808cc84e","method":"GET","path":"/api/metrics","status":200,"response_time_ms":1.42}
```
Format log telah memastikan tidak ada password, token, API key, atau data sensitif pengguna yang tercatat.

### Rekapitulasi Status & Error Load Testing

| Status | Jumlah | Keterangan |
|---|---:|---|
| `200 OK` | 800 | Seluruh request berhasil diproses server. |
| `4xx` | 0 | Tidak ada client error selama load test. |
| `5xx` | 0 | Tidak ada server error selama load test. |
| `Timeout` | 0 | Tidak ada request yang melewati batas waktu (5000 ms). |
| `Network Error` | 0 | Tidak ada kegagalan koneksi. |

### Analisis & Kendala
- Pengujian load testing sebanyak 800 request dengan concurrency 20 berjalan **tanpa error** (`0` error 4xx, `0` error 5xx, `0` timeout).
- Endpoint render HTML EJS (`GET /`) memiliki latensi `p50` lebih tinggi (`46.55 ms`, `399.23 RPS`) dibanding endpoint JSON ringan (`/api/status` `12.48 ms`, `1531.74 RPS`) karena adanya proses kompilasi/rendering template EJS.
- Saat pengujian manual melalui browser sempat muncul dua gangguan sesaat: (1) satu permintaan chat dijawab pesan cadangan "layanan AI sedang lambat" (`AI_GAGAL`) padahal pemanggilan langsung ke Gemini berhasil, dan (2) satu notifikasi Telegram gagal dengan pesan timeout. Pada kedua kasus aplikasi tidak crash dan proses utama (chat dan pembuatan pesanan) tetap berjalan, sesuai mekanisme error handling. Setelah diulang, keduanya berhasil.
- Pada lingkungan pengujian saat MySQL XAMPP tidak aktif, endpoint `GET /ready` secara tepat mengembalikan status `503 Service Unavailable` dengan `database: "disconnected"` sehingga status kesiapan dependensi dapat terdeteksi tanpa menjatuhkan proses server.

---

## 8. Implementasi JSDoc

Dokumentasi JSDoc (`@param`, `@returns`, `@throws`) telah ditambahkan pada fungsi-fungsi inti aplikasi, antara lain:
- `config/configTelegram.js` (`getToken`, `getChatId`, `validate`, `isAdminChat`)
- `config/database.js` (`checkConnection`)
- `utils/rules.js` (`buildSystemInstruction`, `extractOrderNumber`)
- `utils/metrics.js` (`calculatePercentile`, `recordRequest`, `getMetricsSummary`, `resetMetrics`)
- `utils/notifikasi.js` (`susunPesananBaru`, `susunDaftarStok`, `susunDaftarPesanan`, `kirimPesananBaru`)
- `middlewares/logger.js` (`generateRequestId`, `logger`)
- `middlewares/validateChatInput.js` (`validateChatInput`)
- `controllers/monitoringController.js` (`getHealth`, `getReady`, `getMetrics`)
- `controllers/chatCerdasController.js` (`jawab`, `kirimPesanCerdas`, `hubungiStaf`, `beriRating`, `saya`)
- `handler/botCommandHandler.js` (`adalahAdmin`, `bacaCommand`, `tanganiPesan`)
- `services/gemini.service.js`, `services/telegram.service.js`, `services/chatbot.service.js`
- Seluruh model Sequelize di `models/` dan fungsi load tester di `scripts/load-test.js`.

### Contoh Implementasi JSDoc pada Aplikasi (`utils/metrics.js`)
```js
/**
 * Menghitung persentil dari array angka durasi.
 * @param {number[]} sortedValues - Array durasi yang sudah terurut menaik.
 * @param {number} percentile - Persentil yang diinginkan (0-100), misal 50, 95, 99.
 * @returns {number} Nilai persentil dibulatkan 2 desimal.
 */
function calculatePercentile(sortedValues, percentile) {
  if (!sortedValues.length) return 0;
  const idx = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(idx, sortedValues.length - 1));
  return Number(sortedValues[clamped].toFixed(2));
}
```

---

## 9. Ringkasan Perubahan README.md dan Dokumentasi Aplikasi

`README.md` telah diperbarui secara menyeluruh agar mencerminkan kondisi aplikasi terkini:
- **Deskripsi & Fitur Utama**: Menambahkan penjelasan autentikasi 3 role, chatbot 3 lapis (pesanan, FAQ, Gemini AI), panel pelanggan/admin/manager, Telegram Bot, dan fitur monitoring performa.
- **Teknologi & Dependency**: Memperbarui daftar stack termasuk `sequelize`, `mysql2`, `@google/genai`, `vitest`, dan `supertest`.
- **Struktur Folder Project**: Memperbarui pohon direktori sesuai hasil refactoring (`bot/`, `database/`, `docs/`, `handler/`, `models/`, `routes/chatRoutes.js`, `services/chatbot.service.js`, `utils/notifikasi.js`, `utils/rules.js`, `utils/metrics.js`, `server.js`).
- **Konfigurasi Environment & Instalasi**: Melengkapi variabel `.env` untuk database Sequelize (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`), AI, dan Telegram Bot, serta langkah import schema dari `database/`.
- **Daftar Endpoint & Pengujian**: Mendokumentasikan seluruh endpoint web, API, dan monitoring (`/health`, `/ready`, `/api/metrics`), serta perintah untuk `npm test`, `npm run test:e2e`, dan `npm run load-test`.