# PAW-Project-ChatBotAI — ChatBot AI Store

Aplikasi web toko aksesori komputer dan gadget berbasis **Express.js**, **EJS**, **Sequelize ORM (MySQL)**, **Google Gemini AI**, dan **Telegram Bot** dengan arsitektur MVC modular, autentikasi 3 role (`pelanggan`, `admin`, `manager`), pemantauan performa (`X-Request-Id`, `/health`, `/ready`, `/api/metrics`), serta pengujian otomatis (Unit, Integration, E2E, dan Load Testing).

---

## Fitur Utama

- **Autentikasi & Otorisasi 3 Role**: Login, registrasi, dan pembatasan akses untuk `pelanggan`, `admin`, dan `manager` (dengan cookie session bertanda tangan HMAC).
- **Katalog Produk & CRUD Admin**: Menampilkan daftar produk, pencarian aman terhadap SQL Injection, serta tambah/edit/hapus produk dengan validasi dan sanitasi server-side.
- **Chatbot AI Cerdas (`POST /api/chat`)**:
  1. Pengecekan status pesanan pribadi pelanggan berdasarkan nomor pesanan (`ORD-XXXX`).
  2. Pencocokan otomatis ke basis pengetahuan **FAQ** yang dikelola admin.
  3. Fallback ke **Google Gemini AI** dengan *guardrails* terpusat (`utils/rules.js`), mekanisme *retry* untuk error sementara (503/429), dan fallback katalog lokal.
  4. Pencatatan percakapan, eskalasi ke staf layanan pelanggan, serta rating kepuasan (1–5).
- **Panel Role**:
  - **Pelanggan (`/pesanan`)**: Membuat pesanan baru, melihat riwayat pesanan, dan balasan eskalasi staf.
  - **Admin (`/admin`)**: Mengelola FAQ, membuat/memperbarui status pesanan, dan membalas eskalasi pelanggan.
  - **Manager (`/manager`)**: Dashboard statistik performa chatbot (waktu respons rata-rata, tingkat kepuasan, penyelesaian tanpa eskalasi, keterlibatan).
- **Integrasi Telegram Bot (`bot/bot.js`)**:
  - Notifikasi otomatis pesanan baru ke Telegram admin (non-blocking).
  - Long polling bot dengan command `/start`, `/bantuan`, `/stok` (admin), dan `/pesanan` (admin).
- **Observability & Performance Monitoring**:
  - Pelacakan `X-Request-Id` pada setiap HTTP request/response.
  - Structured JSON request logging di terminal dan `logs/access.log` (tanpa mencatat password, token, atau API key).
  - Endpoint `GET /health`, `GET /ready` (cek koneksi Sequelize/MySQL), dan `GET /api/metrics` (`p50`, `p95`, `p99`, total request, distribusi HTTP status, error 5xx, penggunaan memori).

---

## Teknologi dan Dependency

| Kategori | Teknologi / Paket |
|---|---|
| Runtime & Web Framework | Node.js, `express` (^4.21.2), `ejs` (^3.1.10) |
| Database & ORM | MySQL (XAMPP), `sequelize`, `mysql2` (^3.24.6) |
| Integrasi AI | `@google/genai` (^2.32.0) |
| Integrasi Bot | Telegram Bot API (native `fetch` long polling) |
| Konfigurasi | `dotenv` (^18.0.9) |
| Testing & Dev Tools | `vitest` (^5.1.2), `supertest` (^7.3.2), `@vitest/coverage-v8`, `nodemon` |

---

## Struktur Folder Project

```text
PAW-Project-ChatBotAI/
├── bot/
│   └── bot.js                      # Entry point & long polling Telegram Bot
├── config/
│   ├── config.js                   # Konfigurasi umum aplikasi & environment
│   ├── configTelegram.js           # Konfigurasi & validasi Telegram Bot
│   ├── database.js                 # Koneksi MySQL menggunakan Sequelize ORM
│   └── gemini.js                   # Konfigurasi Google Gemini SDK
├── controllers/
│   ├── authController.js           # Login, daftar, logout 3 role
│   ├── chatCerdasController.js     # Handler chat cerdas (pesanan, FAQ, AI, eskalasi, rating)
│   ├── chatController.js           # Handler chat dasar
│   ├── monitoringController.js     # Handler /health, /ready, /api/metrics
│   ├── panelController.js          # Panel pelanggan, admin, manager
│   ├── produkController.js         # API CRUD & halaman katalog produk
│   └── statusController.js         # Handler /api/status
├── database/
│   ├── schema.sql                  # Schema tabel produk & data awal
│   └── schema_auth.sql             # Schema pengguna, pesanan, faq, percakapan, pesan_chat, eskalasi
├── docs/
│   ├── README-AUTH.md              # Dokumentasi autentikasi 3 role
│   └── uml/
│       ├── diagram-behavior.md     # Diagram UML Behavior
│       └── diagram-structural.md   # Diagram UML Structural
├── handler/
│   └── botCommandHandler.js        # Handler command Telegram (/start, /bantuan, /stok, /pesanan)
├── logs/
│   └── access.log                  # Log request terstruktur (JSON Lines)
├── middlewares/
│   ├── auth.js                     # Autentikasi & otorisasi role
│   ├── logger.js                   # Structured JSON logger, X-Request-Id, pencatat metrik
│   └── validateChatInput.js        # Validasi payload pesan chat
├── models/
│   ├── index.js                    # Ekspor terpusat Sequelize & seluruh model
│   ├── faqModel.js                 # Model Sequelize tabel faq
│   ├── percakapanModel.js          # Model Sequelize tabel percakapan, pesan_chat, eskalasi
│   ├── pesananModel.js             # Model Sequelize tabel pesanan
│   ├── produkModel.js              # Model Sequelize tabel produk
│   ├── statistikModel.js           # Query agregasi dashboard manager
│   └── userModel.js                # Model Sequelize tabel pengguna
├── public/                         # Aset statis (gambar SVG produk & chat-extras.js)
├── routes/
│   ├── apiRoutes.js                # Route API status & CRUD produk
│   ├── authRoutes.js               # Route autentikasi
│   ├── chatRoutes.js               # Route terpadu chat, eskalasi, rating, /saya
│   ├── monitoringRoutes.js         # Route /health, /ready, /api/metrics
│   ├── panelRoutes.js              # Route panel pelanggan, admin, manager
│   ├── securityDemoRoutes.js       # Route demo HTML escaping (Week 12)
│   └── viewRoutes.js               # Route halaman katalog toko
├── scripts/
│   ├── evaluasi-ai.js              # Evaluasi prompt, latency, dan token AI (Week 13)
│   ├── load-test.js                # Script uji beban HTTP (Week 15)
│   └── seed-akun.js                # Seeder akun demo, FAQ, dan contoh pesanan
├── services/
│   ├── chatbot.service.js          # Layanan chatbot lokal + Gemini fallback
│   ├── gemini.service.js           # Layanan Google Gemini AI (retry & guardrails)
│   └── telegram.service.js         # Client HTTP Telegram Bot API
├── tests/
│   ├── e2e/                        # End-to-End tests terhadap server HTTP nyata
│   ├── fixtures/                   # Data uji
│   ├── integration/                # Integration tests Supertest
│   ├── setup/                      # Setup environment test
│   └── unit/                       # Unit tests controller, middleware, model, service, utils, handler
├── tugas/                          # Laporan praktikum Week 11 - Week 15 & screenshots
├── utils/
│   ├── auth.js                     # Hash password & manajemen cookie login
│   ├── formatter.js                # Format Rupiah & timestamp
│   ├── metrics.js                  # Pelacakan metrik p50, p95, p99, status HTTP, memori
│   ├── notifikasi.js               # Penyusun & pengirim notifikasi Telegram
│   ├── rules.js                    # Aturan bisnis, guardrails AI, konstanta role & status
│   ├── sanitize.js                 # Sanitasi teks input
│   └── validasiProduk.js           # Validasi & sanitasi payload produk
├── views/                          # Template EJS (auth, toko, pelanggan, admin, manager)
├── .env.example
├── package.json
├── server.js                       # Satu-satunya entry point aplikasi web
└── vitest.config.js
```

---

## Persyaratan & Konfigurasi Environment

1. **Node.js** versi 18 atau lebih baru.
2. **MySQL** (misal melalui XAMPP) berjalan pada port default `3306`.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan nilainya:

```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=ganti-dengan-teks-acak-panjang

DB_HOST=localhost
DB_PORT=3306
DB_NAME=db_chatbot_paw
DB_USER=root
DB_PASSWORD=

ADMIN_CODE=makkauhijau
MANAGER_CODE=manager2026

GEMINI_API_KEY=ISI_API_KEY_GEMINI_KAMU
GEMINI_MODEL=gemini-3.5-flash-lite

TELEGRAM_BOT_TOKEN=ISI_TOKEN_DARI_BOTFATHER
TELEGRAM_CHAT_ID=ISI_CHAT_ID_ADMIN
```

---

## Instalasi dan Menjalankan Aplikasi

```bash
# 1. Install dependencies
npm install

# 2. Import schema database (via phpMyAdmin atau MySQL CLI)
#    Jalankan urutan: database/schema.sql lalu database/schema_auth.sql

# 3. (Opsional) Seed akun demo, FAQ, dan contoh pesanan
node scripts/seed-akun.js

# 4. Jalankan server web
npm start
# atau mode development dengan auto-reload:
npm run dev

# 5. (Opsional, di terminal terpisah) Jalankan Telegram Bot long polling
npm run bot
```

Aplikasi dapat diakses di `http://localhost:3000`.

---

## Daftar Endpoint Utama

| Method | Endpoint | Keterangan |
|---|---|---|
| `GET` | `/` atau `/masuk` | Halaman login / registrasi (EJS) |
| `GET` | `/toko` | Halaman katalog produk & widget chatbot (wajib login) |
| `GET` | `/pesanan` | Halaman pesanan pelanggan (role `pelanggan`) |
| `GET` | `/admin` | Panel admin FAQ, pesanan, eskalasi (role `admin`) |
| `GET` | `/manager` | Dashboard statistik chatbot (role `manager`) |
| `GET` | `/health` | Health check proses server |
| `GET` | `/ready` | Readiness check server dan konektivitas database MySQL |
| `GET` | `/api/metrics` | Ringkasan metrik performa (`p50`, `p95`, `p99`, status HTTP, error 5xx, memori) |
| `GET` | `/api/status` | Status singkat aplikasi dan uptime |
| `GET` | `/api/produk` | Daftar katalog produk JSON (mendukung pencarian `?q=kata`) |
| `POST` | `/api/produk` | Tambah produk baru (membutuhkan `x-admin-password`) |
| `PUT` | `/api/produk/:id` | Perbarui data produk (membutuhkan `x-admin-password`) |
| `DELETE` | `/api/produk/:id` | Hapus produk (membutuhkan `x-admin-password`) |
| `POST` | `/api/chat` | Kirim pesan ke chatbot (`{ "message": "..." }`) |
| `POST` | `/api/chat/eskalasi` | Teruskan percakapan aktif ke staf (role `pelanggan`) |
| `POST` | `/api/chat/rating` | Kirim rating kepuasan 1–5 (role `pelanggan`) |

---

## Pengujian Aplikasi

```bash
# Jalankan seluruh test suite (Unit, Integration, E2E)
npm test

# Jalankan per kategori
npm run test:unit
npm run test:integration
npm run test:e2e

# Jalankan laporan code coverage
npm run test:coverage

# Jalankan Load Testing terhadap server yang sedang aktif (pastikan `npm start` berjalan)
npm run load-test
# Atau dengan parameter kustom:
node scripts/load-test.js --target=http://localhost:3000 --requests=200 --concurrency=20
```
