# UML Structural Diagram - ChatBot AI Store

Proyek: **Implementasi Chatbot Berbasis AI dalam Meningkatkan Interaksi Pengguna pada Platform Web**
Stack: Express.js + EJS + MySQL + Gemini API (pola MVC)

---

## 1. Component / Architecture Diagram

```mermaid
flowchart TB
    subgraph CLIENT["Client (Browser)"]
        VIEW["Views EJS: login, toko, pesanan, admin, manager"]
        JS["public/js/chat-extras.js (widget chat, rating, Hubungi staf)"]
    end

    subgraph SERVER["Express.js Server (server.js)"]
        subgraph MW["Middlewares"]
            LOG["logger"]
            AUTHMW["auth: attachUser, requireLogin, requireRole"]
            VAL["validateChatInput"]
        end
        subgraph RT["Routes"]
            R1["authRoutes"]
            R2["viewRoutes"]
            R3["panelRoutes"]
            R4["chatExtraRoutes"]
            R5["apiRoutes"]
        end
        subgraph CT["Controllers"]
            C1["authController"]
            C2["produkController"]
            C3["panelController"]
            C4["chatCerdasController"]
            C5["chatController"]
            C6["statusController"]
        end
        subgraph SV["Services"]
            S1["gemini.service"]
        end
        subgraph MD["Models"]
            M1["userModel"]
            M2["produkModel"]
            M3["pesananModel"]
            M4["faqModel"]
            M5["percakapanModel"]
            M6["statistikModel"]
        end
        subgraph UT["Utils"]
            U1["auth"]
            U2["sanitize"]
            U3["validasiProduk"]
            U4["formatter"]
        end
    end

    DB[("MySQL: db_chatbot_paw")]
    GEM["Gemini API (gemini-2.5-flash)"]

    VIEW --> RT
    JS --> RT
    RT --> MW
    RT --> CT
    CT --> SV
    CT --> MD
    CT --> UT
    SV --> M2
    MD --> DB
    S1 --> GEM
```

---

## 2. Class Diagram

Catatan: kode project memakai modul JavaScript (bukan class), jadi tiap modul digambar sebagai class dengan stereotype `<<module>>` dan fungsinya sebagai method.

```mermaid
classDiagram
    direction LR

    class authController {
        <<controller>>
        +halamanLogin(req, res)
        +prosesLogin(req, res)
        +prosesDaftar(req, res)
        +keluar(req, res)
    }

    class chatCerdasController {
        <<controller>>
        -BATAS_GAGAL : int
        -TIMEOUT_AI_MS : int
        -jawab(message, user)
        +kirimPesanCerdas(req, res)
        +hubungiStaf(req, res)
        +beriRating(req, res)
        +saya(req, res)
    }

    class panelController {
        <<controller>>
        +halamanPesanan(req, res)
        +buatPesanan(req, res)
        +halamanAdmin(req, res)
        +tambahFaq(req, res)
        +ubahFaq(req, res)
        +hapusFaq(req, res)
        +ubahStatusPesanan(req, res)
        +detailEskalasi(req, res)
        +balasEskalasi(req, res)
        +dashboardManager(req, res)
    }

    class produkController {
        <<controller>>
        +getProdukApi(req, res)
        +tambahProdukApi(req, res)
        +editProdukApi(req, res)
        +hapusProdukApi(req, res)
        +tampilkanHalaman(req, res)
    }

    class geminiService {
        <<service>>
        +generateChatResponse(userMessage) string
    }

    class userModel {
        <<model>>
        +findByEmail(email)
        +findById(id)
        +create(data)
        +listByRole(role)
    }

    class produkModel {
        <<model>>
        +getAll()
        +getById(id)
        +cari(kata)
        +create(data)
        +update(id, data)
        +remove(id)
    }

    class pesananModel {
        <<model>>
        +findForUser(nomor, userId)
        +listByUser(userId)
        +listAll()
        +create(data)
        +updateStatus(id, status, estimasi)
    }

    class faqModel {
        <<model>>
        +getAll()
        +cari(teks)
        +create(data)
        +update(id, data)
        +remove(id)
    }

    class percakapanModel {
        <<model>>
        +aktifAtauBaru(userId)
        +tambahPesan(cid, pengirim, isi, ms, gagal)
        +gagalBeruntun(cid)
        +riwayat(cid)
        +buatEskalasi(cid, userId)
        +listEskalasi()
        +balasEskalasi(id, balasan)
        +beriRating(userId, nilai)
    }

    class statistikModel {
        <<model>>
        +ringkas(hari)
    }

    class authMiddleware {
        <<middleware>>
        +attachUser(req, res, next)
        +requireLogin(req, res, next)
        +requireRole(roles) function
    }

    class validateChatInput {
        <<middleware>>
        +validateChatInput(req, res, next)
    }

    class authUtil {
        <<utility>>
        +hashPassword(password)
        +cekPassword(password, hash)
        +buatToken(user)
        +bacaToken(token)
        +setCookieLogin(res, user)
        +hapusCookie(res)
    }

    class GeminiAPI {
        <<external>>
        +generateContent(model, contents, config)
    }

    authController ..> userModel
    authController ..> authUtil
    chatCerdasController ..> geminiService
    chatCerdasController ..> faqModel
    chatCerdasController ..> pesananModel
    chatCerdasController ..> percakapanModel
    panelController ..> faqModel
    panelController ..> pesananModel
    panelController ..> percakapanModel
    panelController ..> produkModel
    panelController ..> userModel
    panelController ..> statistikModel
    produkController ..> produkModel
    geminiService ..> produkModel
    geminiService ..> GeminiAPI
    authMiddleware ..> authUtil
```

---

## 3. Entity Relationship Diagram (Database `db_chatbot_paw`)

```mermaid
erDiagram
    PENGGUNA ||--o{ PESANAN : "membuat"
    PENGGUNA ||--o{ PERCAKAPAN : "memulai"
    PENGGUNA ||--o{ ESKALASI : "mengajukan"
    PERCAKAPAN ||--o{ PESAN_CHAT : "berisi"
    PERCAKAPAN ||--o{ ESKALASI : "dieskalasi"
    PRODUK ||--o{ PESANAN : "dipesan"

    PENGGUNA {
        int id PK
        varchar nama
        varchar email UK
        varchar password_hash
        enum role "pelanggan, admin, manager"
        timestamp dibuat
    }

    PRODUK {
        int id PK
        varchar gambar
        varchar nama
        varchar kategori
        int harga
        int stok
        text deskripsi
    }

    PESANAN {
        int id PK
        varchar nomor_pesanan UK
        int pengguna_id FK
        int produk_id "nullable"
        varchar nama_produk
        int jumlah
        int total
        varchar status
        date estimasi_tiba
        timestamp dibuat
    }

    FAQ {
        int id PK
        varchar pertanyaan
        varchar kata_kunci
        text jawaban
        tinyint aktif
        timestamp diperbarui
    }

    PERCAKAPAN {
        int id PK
        int pengguna_id FK
        enum status "aktif, selesai"
        tinyint rating
        timestamp dibuat
        timestamp selesai_pada
    }

    PESAN_CHAT {
        int id PK
        int percakapan_id FK
        enum pengirim "user, bot, staf"
        text isi
        int waktu_respons_ms
        tinyint gagal
        timestamp dibuat
    }

    ESKALASI {
        int id PK
        int percakapan_id FK
        int pengguna_id FK
        enum status "Menunggu, Selesai"
        text balasan_staf
        timestamp dibuat
        timestamp ditangani_pada
    }
```

---

## 4. Deployment Diagram

```mermaid
flowchart LR
    subgraph DEV["Perangkat Pengguna"]
        BR["Web Browser"]
    end
    subgraph SRV["Server Aplikasi (Node.js)"]
        EX["Express.js + EJS (port 3000)"]
    end
    subgraph DBS["Database Server"]
        MY[("MySQL: db_chatbot_paw")]
    end
    subgraph CLOUD["Google Cloud"]
        GA["Gemini API"]
    end

    BR -- "HTTP" --> EX
    EX -- "SQL (mysql2)" --> MY
    EX -- "HTTPS + API Key" --> GA
```
