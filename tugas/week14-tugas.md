# Laporan Praktikum 14 - Integrasi Telegram Bot pada Aplikasi Web

## Identitas
- Nama: Fadlan Nasrizal Parma
- NIM: 20240140224
- Repository: https://github.com/Riky900/PAW-Project-ChatBotAI
- Tanggal pengujian: 20 Desember 2026
- Project: ChatBot AI Store (lanjutan Week 13, tanpa repository baru)

## 1. Pembuatan Bot
Bot dibuat lewat @BotFather dengan perintah `/newbot`. Nama bot: (isi), username: `fadlan_chatbotai_bot`. Token disimpan di `.env`. Setelah itu saya mengirim pesan awal ke bot dan mengambil Chat ID dari balasan command `/start` (bot menampilkan Chat ID pengirim).

![BotFather](./screenshots/week14/01-botfather.png)

## 2. Konfigurasi
Kredensial dibaca dari `.env` lewat `config/config.js`. File `.env` ada di `.gitignore`, sedangkan `.env.example` hanya berisi placeholder.

```
TELEGRAM_BOT_TOKEN=ISI_TOKEN_DARI_BOTFATHER
TELEGRAM_CHAT_ID=ISI_CHAT_ID_ADMIN
```

| Variabel | Fungsi |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Token bot dari BotFather, dipakai untuk memanggil Telegram Bot API |
| `TELEGRAM_CHAT_ID` | Tujuan notifikasi sekaligus satu-satunya chat yang boleh memakai command admin |

Struktur kode (pemisahan tanggung jawab dan DRY):

| File | Tanggung jawab |
|---|---|
| `services/telegram.service.js` | Satu-satunya tempat yang memanggil Telegram Bot API (`sendMessage`, `getUpdates`). Menyembunyikan token dari log dan meng-escape HTML |
| `services/notifikasi.service.js` | Menyusun isi pesan dari data aplikasi. Dipakai bersama oleh notifikasi pesanan dan command bot |
| `services/telegramBot.js` | Long polling dan handler command |
| `bot.js` | Entry point bot (`npm run bot`), proses terpisah dari web server |
| `models/pesananModel.js` | Ditambah `findByNomor` dan `listTerbaru` untuk data notifikasi dan command |
| `controllers/panelController.js` | Memanggil notifikasi setelah pesanan berhasil dibuat |

## 3. Notifikasi Pesanan Baru
Proses bisnis yang dipilih: **pembuatan pesanan** (oleh pelanggan di `/pesanan` atau oleh admin di tab Pesanan). Notifikasi dikirim di `panelController` hanya setelah `pesananModel.create()` berhasil, yaitu setelah stok dikurangi dan pesanan tersimpan. Kalau pembuatan pesanan gagal (misalnya stok tidak cukup), tidak ada notifikasi.

Isi notifikasi: nomor pesanan, nama pelanggan, produk, jumlah, total, sisa stok, status, dan waktu.

Pengiriman dibungkus `try/catch` di `kirimNotifikasi` dan tidak di-`await` oleh controller, sehingga kegagalan atau lambatnya Telegram tidak menggagalkan atau menunda pesanan.

![Buat pesanan di web](./screenshots/week14/02-web-pesanan.png)
![Notifikasi di Telegram](./screenshots/week14/03-notifikasi-telegram.png)

Pesanan ORD-1001 (Power Bank 10000mAh x2, Rp 360.000) dibuat untuk pelanggan Rina. Notifikasi yang masuk ke Telegram memuat nomor pesanan, pelanggan, produk, jumlah, dan total yang sama dengan di web. Sisa stok 28 sesuai (stok awal 30 dikurangi 2).

## 4. Bot Command
Bot memakai **long polling**: `getUpdates` dengan timeout 30 detik, `offset` dinaikkan setelah tiap update diproses, dan error jaringan diulang dengan jeda bertahap. Hanya satu proses `npm run bot` yang boleh aktif per token. Kalau ada proses kedua, Telegram membalas 409 dan bot mencatat pesan konflik.

| Command | Akses | Fungsi |
|---|---|---|
| `/start` | Semua | Info awal dan Chat ID pengirim |
| `/bantuan` | Semua | Daftar perintah |
| `/stok` | Admin | Stok semua produk dari database (ditandai menipis atau habis) |
| `/pesanan` | Admin | 5 pesanan terbaru dari database |

Pembatasan admin: command `/stok` dan `/pesanan` hanya dijalankan kalau Chat ID pengirim sama dengan `TELEGRAM_CHAT_ID`. Selain itu bot membalas "hanya untuk admin".

![start](./screenshots/week14/04-command-start.png)
![stok](./screenshots/week14/05-command-stok.png)
![pesanan](./screenshots/week14/06-command-pesanan.png)

Respons `/stok` menampilkan stok setiap produk dari database. Angkanya sama dengan data di aplikasi, termasuk Power Bank yang sudah berkurang setelah pesanan ORD-1001 (isi juga hasil `/start` dan `/pesanan`).

## 5. Pengujian

| No | Skenario | Langkah | Hasil yang diharapkan | Hasil sebenarnya |
|---|---|---|---|---|
| 1 | Notifikasi pesanan | Buat pesanan di web | Pesan "PESANAN BARU" masuk ke Telegram | Berhasil, notifikasi ORD-1001 masuk dengan data yang sama dengan web |
| 2 | Command `/stok` (admin) | Kirim `/stok` dari akun admin | Daftar stok sama dengan database | Berhasil, stok semua produk tampil dan sesuai |
| 3 | Command `/stok` (bukan admin) | Kirim `/stok` dari akun lain | Ditolak | (isi, atau tulis tidak diuji) |
| 4 | Telegram gagal | Isi token salah di `.env`, buat pesanan | Pesanan tetap berhasil, tidak ada notifikasi, ada peringatan di terminal | (isi) |
| 5 | Pesanan gagal | Pesan jumlah melebihi stok | Tidak ada notifikasi | (isi) |

![token salah, pesanan tetap berhasil](./screenshots/week14/07-telegram-gagal.png)

### Analisis Singkat
bot gagal jalan dengan error `Cannot find module './telegram.service'` karena nama file memakai tanda hubung (`telegram-service.js`) padahal kode memanggil `telegram.service.js`. Diperbaiki dengan me-rename file. Selain itu, `/start` awalnya menampilkan "bukan admin" karena `TELEGRAM_CHAT_ID` belum diisi, lalu bot di-restart setelah `.env` diperbarui.

## Kesimpulan
Notifikasi Telegram sudah terhubung ke proses pembuatan pesanan dan hanya terkirim setelah pesanan tersimpan. Command `/stok` dan `/pesanan` mengambil data nyata dari database dan dibatasi untuk admin lewat Chat ID. Kegagalan Telegram tidak menggagalkan proses bisnis.