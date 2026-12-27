# UML Behavior Diagram - ChatBot AI Store

Proyek: **Implementasi Chatbot Berbasis AI dalam Meningkatkan Interaksi Pengguna pada Platform Web**
Stack: Express.js + EJS + MySQL + Gemini API (pola MVC)

Aktor: **Pelanggan**, **Admin**, **Manager**, dan sistem eksternal **Gemini AI**.

---

## 1. Use Case Diagram

```mermaid
flowchart LR
    Pelanggan(["Pelanggan"])
    Admin(["Admin"])
    Manager(["Manager"])
    Gemini(["Gemini AI API"])

    subgraph SISTEM["ChatBot AI Store"]
        UC1(["Daftar akun"])
        UC2(["Login dan logout"])
        UC3(["Lihat katalog produk"])
        UC4(["Chat dengan AI Assistant"])
        UC5(["Cek status pesanan via chat"])
        UC6(["Buat pesanan"])
        UC7(["Lihat Pesanan Saya"])
        UC8(["Hubungi staf (eskalasi)"])
        UC9(["Beri rating percakapan"])
        UC10(["Kelola FAQ"])
        UC11(["Kelola pesanan dan status"])
        UC12(["Balas eskalasi pelanggan"])
        UC13(["Kelola produk (CRUD)"])
        UC14(["Lihat dashboard statistik"])
        UC15(["Jawab dengan AI"])
        UC16(["Validasi input chat"])
        UC17(["Verifikasi role"])
    end

    Pelanggan --- UC1
    Pelanggan --- UC2
    Pelanggan --- UC3
    Pelanggan --- UC4
    Pelanggan --- UC6
    Pelanggan --- UC7
    Pelanggan --- UC8
    Pelanggan --- UC9

    Admin --- UC2
    Admin --- UC10
    Admin --- UC11
    Admin --- UC12
    Admin --- UC13

    Manager --- UC2
    Manager --- UC14

    UC4 -. "include" .-> UC16
    UC4 -. "include" .-> UC15
    UC5 -. "extend" .-> UC4
    UC2 -. "include" .-> UC17
    UC15 --- Gemini
```

---

## 2. Sequence Diagram - Login

```mermaid
sequenceDiagram
    autonumber
    actor U as Pengguna
    participant V as Halaman Login (EJS)
    participant AR as authRoutes
    participant AC as authController
    participant UM as userModel
    participant DB as MySQL
    participant AU as utils/auth

    U->>V: Isi email, password, pilih role
    V->>AR: POST /masuk
    AR->>AC: prosesLogin(req, res)
    AC->>UM: findByEmail(email)
    UM->>DB: SELECT * FROM pengguna WHERE email = ?
    DB-->>UM: data pengguna
    UM-->>AC: user atau undefined
    AC->>AU: cekPassword(password, password_hash)
    AU-->>AC: true / false
    alt Email atau password salah
        AC-->>V: render login (401) + pesan error
    else Role tidak sesuai
        AC-->>V: render login (403) + pesan error
    else Valid
        AC->>AU: setCookieLogin(res, user)
        AC-->>U: redirect ke /toko, /admin, atau /manager
    end
```

---

## 3. Sequence Diagram - Chat dengan AI Assistant

```mermaid
sequenceDiagram
    autonumber
    actor P as Pelanggan
    participant W as Widget Chat
    participant MW as attachUser dan validateChatInput
    participant CC as chatCerdasController
    participant PC as percakapanModel
    participant PS as pesananModel
    participant FQ as faqModel
    participant GS as gemini.service
    participant G as Gemini API
    participant DB as MySQL

    P->>W: Ketik pesan
    W->>MW: POST /api/chat {message}
    alt Pesan kosong atau lebih dari 500 karakter
        MW-->>W: 400 Bad Request
    else Pesan valid
        MW->>CC: kirimPesanCerdas(req, res)
        CC->>PC: aktifAtauBaru(user.id)
        PC->>DB: cari atau buat percakapan
        CC->>PC: tambahPesan(cid, 'user', message)
        CC->>CC: jawab(message, user)
        alt Menyebut nomor pesanan atau kata kunci pesanan
            CC->>PS: findForUser(nomor, user.id)
            PS->>DB: SELECT pesanan milik user
            PS-->>CC: data pesanan
            CC-->>CC: teks status pesanan
        else Ada FAQ yang cocok
            CC->>FQ: cari(message)
            FQ->>DB: SELECT faq aktif
            FQ-->>CC: jawaban FAQ
        else Fallback ke AI
            CC->>GS: generateChatResponse(message)
            GS->>DB: ambil katalog produk
            GS->>G: generateContent (system instruction + katalog)
            alt Respons berhasil
                G-->>GS: teks jawaban
                GS-->>CC: reply
            else Error atau timeout 25 detik
                GS-->>CC: pesan cadangan (gagal = true)
            end
        end
        CC->>PC: tambahPesan(cid, 'bot', reply, waktu_ms, gagal)
        CC->>PC: gagalBeruntun(cid)
        PC-->>CC: jumlah gagal beruntun
        CC-->>W: 200 {reply, saran_staf, waktu_ms}
        W-->>P: Tampilkan jawaban (tombol Hubungi staf jika saran_staf)
    end
```

---

## 4. Sequence Diagram - Eskalasi ke Staf dan Balasan Admin

```mermaid
sequenceDiagram
    autonumber
    actor P as Pelanggan
    actor A as Admin
    participant CR as chatExtraRoutes
    participant CC as chatCerdasController
    participant PR as panelRoutes
    participant PN as panelController
    participant PM as percakapanModel
    participant DB as MySQL

    P->>CR: POST /api/chat/eskalasi
    CR->>CR: requireRole('pelanggan')
    CR->>CC: hubungiStaf(req, res)
    CC->>PM: aktifAtauBaru(user.id)
    CC->>PM: buatEskalasi(cid, user.id)
    PM->>DB: INSERT INTO eskalasi (status Menunggu)
    CC-->>P: Percakapan diteruskan ke staf

    A->>PR: GET /admin/eskalasi/:id
    PR->>PN: detailEskalasi
    PN->>PM: eskalasiById(id)
    PN->>PM: riwayat(percakapan_id)
    PM-->>PN: data eskalasi dan riwayat chat
    PN-->>A: Tampilkan detail dan riwayat

    A->>PR: POST /admin/eskalasi/:id {balasan}
    PR->>PN: balasEskalasi
    alt Balasan kosong
        PN-->>A: Pesan error
    else Balasan terisi
        PN->>PM: balasEskalasi(id, balasan)
        PM->>DB: UPDATE eskalasi (status Selesai)
        PN-->>A: Eskalasi selesai
    end

    P->>PR: GET /pesanan
    PR-->>P: Balasan staf tampil di Pesanan Saya
```

---

## 5. Activity Diagram - Alur Menjawab Pesan Chat

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Pelanggan mengirim pesan"]
    B --> C{"Pesan valid? (tidak kosong, maksimal 500 karakter)"}
    C -- "Tidak" --> C1["Kirim error 400"]
    C1 --> Z(["Selesai"])
    C -- "Ya" --> D["Catat pesan user ke percakapan"]
    D --> E{"Menyebut pesanan atau nomor ORD?"}
    E -- "Ya" --> F{"Login sebagai pelanggan?"}
    F -- "Tidak" --> F1["Minta masuk sebagai pelanggan"]
    F -- "Ya" --> G{"Nomor pesanan ditemukan di akun?"}
    G -- "Ya" --> G1["Tampilkan status pesanan"]
    G -- "Tidak" --> G2["Minta nomor pesanan yang benar"]
    E -- "Tidak" --> H{"Ada FAQ yang cocok?"}
    H -- "Ya" --> H1["Jawab dari FAQ"]
    H -- "Tidak" --> I["Kirim ke Gemini AI dengan katalog produk"]
    I --> J{"Berhasil sebelum timeout?"}
    J -- "Ya" --> J1["Gunakan jawaban AI"]
    J -- "Tidak" --> J2["Pakai pesan cadangan dan tandai gagal"]
    F1 --> K["Catat jawaban bot, waktu respons, dan status gagal"]
    G1 --> K
    G2 --> K
    H1 --> K
    J1 --> K
    J2 --> K
    K --> L{"Gagal beruntun 2 kali atau lebih?"}
    L -- "Ya" --> L1["Sarankan Hubungi staf"]
    L -- "Tidak" --> M["Kirim jawaban ke pelanggan"]
    L1 --> M
    M --> Z
```

---

## 6. State Diagram - Percakapan

```mermaid
stateDiagram-v2
    [*] --> Aktif: pesan pertama pelanggan
    Aktif --> Aktif: pesan user dan bot
    Aktif --> Selesai: rating diberikan
    Selesai --> [*]
```

## 7. State Diagram - Eskalasi

```mermaid
stateDiagram-v2
    [*] --> Menunggu: pelanggan Hubungi staf
    Menunggu --> Selesai: admin membalas
    Selesai --> [*]
```
