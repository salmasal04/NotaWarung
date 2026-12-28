# Dokumentasi Arsitektur NotaWarung

NotaWarung adalah lini produk perangkat lunak (SPL) untuk mencatat pesanan dan pembayaran di warung makan sederhana. Satu basis kode menghasilkan beberapa produk, dan setiap produk dibedakan oleh satu berkas konfigurasi JSON. Dokumen ini melengkapi SRS (`docs/SRS.pdf`): SRS menjelaskan **apa** yang harus dilakukan sistem, dokumen ini menjelaskan **bagaimana** sistem disusun.

## 1. Prinsip Arsitektur

1. **Satu basis kode, satu repositori.** Produk tidak dibuat dengan menyalin kode.
2. **Monolit modular.** Seluruh sisi server berjalan sebagai satu aplikasi Express yang dibagi menjadi modul inti dan modul fitur opsional.
3. **Fitur dipilih lewat konfigurasi.** Berkas JSON di `config/products/` menentukan fitur aktif; mengganti produk cukup mengganti variabel `PRODUCT_CONFIG`.
4. **Satu produk, satu layanan web, satu basis data.** Setiap produk punya alamat sendiri dan datanya terpisah.
5. **Teknologi umum dan satu bahasa.** TypeScript di frontend dan backend, validasi dengan Zod, akses data hanya lewat Prisma.

## 2. Gambaran Arsitektur

![Diagram komponen NotaWarung](diagram/komponen.png)

*Gambar 1. Komponen NotaWarung*

Frontend React meminta `GET /api/config` untuk mengetahui fitur aktif lalu hanya menampilkan layar milik fitur itu. Semua data lewat REST API JSON di bawah `/api`. Saat startup, server membaca berkas konfigurasi, memvalidasinya terhadap skema dan batasan lintas-fitur, lalu mendaftarkan router inti dan router fitur opsional yang dipilih. Frontend hasil build (`client/dist`) dapat disajikan oleh Express yang sama sehingga UI dan API berbagi satu origin.

### 2.1 Komponen

| Komponen | Tanggung jawab | Selalu ada? |
|---|---|---|
| Frontend (React + Vite) | Layar staf/pemilik, polling 5 detik, menyesuaikan tampilan dari `GET /api/config` | Ya |
| Pemuat dan validator konfigurasi | Membaca JSON, validasi Zod, memeriksa batasan C1/C2 | Ya |
| Lapisan API (Express) | Routing, cookie sesi, CORS opsional, validasi masukan, pemeriksaan peran | Ya |
| Modul `auth` | Login, logout, sesi cookie `httpOnly`, pembacaan pengguna aktif | Ya |
| Modul `menu` | Menu, harga, status habis, validasi URL foto, kategori opsional | Ya |
| Modul `orders` | Membuat/mengubah pesanan, item, penanda, status, kode harian | Ya |
| Modul `payments` | Pencatatan pembayaran, validasi tunai, kelunasan, aturan Bayar di Awal | Ya |
| Modul `reports` | Rekap penjualan harian/rentang tanggal, 5 menu terlaris | Ya |
| Modul `users` | Pengelolaan akun staf (khusus `OWNER`) | Ya |
| Modul `features/kategori-menu` | Kategori menu dan pengelompokan menu | Hanya jika `kategoriMenu` |
| Modul `features/layar-dapur` | Antrean pesanan untuk dapur | Hanya jika `layarDapur` |
| Modul `features/ekspor-csv` | Unduhan pesanan dalam bentuk CSV | Hanya jika `eksporCsv` |
| Akses data (Prisma + `@prisma/adapter-pg`) | Satu-satunya pintu ke PostgreSQL, termasuk transaksi atomik | Ya |
| PostgreSQL | Menyimpan seluruh data | Ya |

### 2.2 Susunan di Dalam Server

Setiap modul memakai lapisan yang sama:

- **Route** (`*.routes.ts`): menerima permintaan HTTP, memvalidasi query/body dengan Zod, memeriksa sesi dan peran (`requireAuth`, `requireRole`).
- **Service** (`*.service.ts`): berisi aturan bisnis, perhitungan total, validasi status, dan pemanggilan data. Uang disimpan sebagai bilangan bulat rupiah.
- **Akses data (Prisma)**: modul memakai `ctx.prisma` (klien Prisma) untuk membaca/menulis; tidak ada SQL mentah tersebar di modul.

Aturan bisnis dan perhitungan total hanya berada di service. Frontend tidak menghitung total yang dipercaya; total dihitung ulang di server.

## 3. Teknologi

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Bahasa | TypeScript | Satu bahasa di frontend dan backend; tipe membantu menangkap kesalahan lebih awal |
| Frontend | React 18 + Vite 6 | Umum dipakai, build statis ringan |
| Backend | Node.js 22 LTS, Express 4, Zod | Sederhana, cocok untuk REST API; Zod dipakai untuk request dan konfigurasi |
| Basis data | PostgreSQL | Berjalan di cloud tanpa disk lokal; terkelola di Railway (satu instance per produk) atau Docker Compose di lokal |
| Akses data | Prisma ORM 7 + `@prisma/adapter-pg` | Akses bertipe, migrasi bernomor di `server/prisma/migrations/`, `nested create` untuk operasi atomik, seed di `server/prisma/seed.ts` |
| Autentikasi | `bcryptjs` + cookie `httpOnly` `nw_session` (12 jam) | Tidak menyimpan kata sandi mentah; sesi aman dari JavaScript klien |
| Pembaruan layar | Polling 5 detik | Cukup untuk layar dapur dan daftar pesanan; sederhana diuji |
| Pengujian | Vitest 5, Supertest, `@vitest/coverage-v8` | Uji unit service dan uji API; ambang cakupan baris 60% |
| CI | GitHub Actions | Build, uji, dan coverage untuk tiga konfigurasi; type-check dan build client |
| Kemasan | Dockerfile | Lingkungan sama di lokal dan cloud; satu image server+client |
| Hosting | Railway (web service Docker + PostgreSQL) dengan konfigurasi `railway.json` | Satu project/layanan dan basis data per produk; domain HTTPS tersedia; arsitektur berbasis container mudah dipindah |

## 4. Struktur Repositori

```text
NotaWarung/
├─ README.md
├─ docker-compose.yml            # db + migrasi + server + client (nginx) untuk lokal
├─ .github/workflows/ci.yml      # uji otomatis, coverage, build
├─ config/
│  └─ products/
│     ├─ mini.json
│     ├─ dapur.json
│     └─ lengkap.json
├─ server/
│  ├─ prisma/
│  │  ├─ schema.prisma
│  │  ├─ migrations/
│  │  └─ seed.ts
│  ├─ src/
│  │  ├─ app.ts                  # createApp + jalankanServer
│  │  ├─ config/                 # loadConfig, batasanFitur, context, zona waktu
│  │  ├─ core/                   # auth, menu, orders, payments, reports, users, db, errors
│  │  └─ features/               # kategori-menu, layar-dapur, ekspor-csv
│  ├─ tests/                     # uji Vitest + Supertest (FakePrisma)
│  ├─ vitest.config.ts           # ambang cakupan baris 60%
│  └─ Dockerfile                 # build server + client
├─ client/
│  ├─ src/                       # App.tsx, api.ts, komponen layar
│  └─ Dockerfile / nginx.conf
└─ docs/
   ├─ SRS.pdf
   ├─ SRS_NotaWarung.md.txt
   ├─ diagram-srs/
   ├─ arsitektur/
   ├─ planning/
   ├─ api/
   └─ penggunaan-ai/
```

Folder `core` dan `features` dipisah agar jelas mana yang selalu ada di semua produk dan mana yang hanya muncul jika fiturnya dipilih (`NFR-08`).

## 5. Penerapan Variabilitas

### 5.1 Berkas Konfigurasi

Setiap produk punya satu berkas JSON di `config/products/`. Contoh untuk produk Dapur:

```json
{
  "produk": "NotaWarung Dapur",
  "fitur": {
    "kategoriMenu": true,
    "penandaPesanan": ["NOMOR_TELEPON"],
    "layarDapur": true,
    "metodeBayar": ["TUNAI", "QRIS"],
    "waktuBayar": "DI_AWAL",
    "eksporCsv": false
  }
}
```

Server dijalankan dengan `PRODUCT_CONFIG` berisi nama berkas (`dapur.json`), path relatif (`config/products/dapur.json`), atau path absolut. `loadProductConfig()` mencari kandidat path tersebut, memvalidasi dengan skema Zod, dan memeriksa batasan lintas-fitur. Galat bentuk maupun pelanggaran batasan menghentikan startup dengan pesan yang jelas.

### 5.2 Dua Cara Mewujudkan Fitur

| Cara | Dipakai untuk fitur yang... | Contoh | Bentuk di kode |
|---|---|---|---|
| Modul terpisah | punya layar atau endpoint sendiri | Kategori menu, Layar dapur, Ekspor CSV | Folder di `server/src/features/`, didaftarkan di `app.ts` hanya bila `ctx.fitur.*` aktif |
| Flag konfigurasi | hanya mengubah aturan/validasi modul inti | Penanda pesanan, metode bayar QRIS/transfer, waktu bayar | Modul inti dan `server/src/config/batasanFitur.ts` membaca `ctx.fitur` |

Jika fitur opsional tidak dipilih, router-nya tidak didaftarkan sehingga permintaan ke endpoint-nya jatuh ke handler `/api` dan dijawab `404 NOT_FOUND`. Penanda atau metode bayar yang tidak aktif pada produk aktif ditolak dengan `404 FEATURE_DISABLED`. Frontend menyembunyikan layar berdasarkan `GET /api/config`, tetapi penjagaan utama tetap di server.

Pemetaan nilai konfigurasi ke enum API ada di `server/src/config/batasanFitur.ts`:

- Metode: `TUNAI → CASH`, `QRIS → QRIS`, `TRANSFER → BANK_TRANSFER`.
- Kanal: `NOMOR_MEJA` mengizinkan `DINE_IN`; `NOMOR_TELEPON` mengizinkan `TAKEAWAY` dan `DELIVERY`.

### 5.3 Pemeriksaan Batasan Fitur

![Alur pemuatan konfigurasi](diagram/konfigurasi.png)

*Gambar 2. Alur pemuatan dan pemeriksaan konfigurasi saat server dijalankan*

Batasan lintas-pohon didefinisikan sebagai data di `server/src/config/batasanFitur.ts` (`BATASAN_ANTARFITUR`), bukan di logika bisnis:

| ID | Aturan | Alasan |
|---|---|---|
| C1 | Bayar di Akhir (`DI_AKHIR`) membutuhkan Nomor Meja | Pesanan belum dibayar harus bisa ditemukan/dilayani lewat meja (`FR-PAY-06`, `FR-ORD-07`) |
| C2 | Layar Dapur membutuhkan Nomor Meja atau Nomor Telepon | Dapur butuh penanda pesanan yang jelas (`FR-KDS-01`) |

Karena aturan berupa data, menambah batasan baru tidak mengubah modul lain. Uji `server/tests/config.test.ts` memverifikasi ketiga konfigurasi resmi lolos dan konfigurasi tidak valid ditolak dengan pesan yang menyebut batasan.

### 5.4 Tiga Produk Resmi

| Fitur | Mini | Dapur | Lengkap |
|---|---|---|---|
| Kategori menu | tidak | ya | ya |
| Penanda pesanan | Nomor meja | Nomor telepon | Nomor meja dan telepon |
| Layar dapur | tidak | ya | ya |
| Metode bayar | Tunai | Tunai, QRIS | Tunai, QRIS, Transfer |
| Waktu bayar | Di akhir | Di awal | Di akhir |
| Ekspor CSV | tidak | tidak | ya |

## 6. Data dan Transaksi

![Diagram data NotaWarung](diagram/data.png)

*Gambar 3. Struktur basis data (skema Prisma)*

Semua produk memakai **satu skema** di `server/prisma/schema.prisma` dengan migrasi bernomor di `server/prisma/migrations/`. Kolom/tabel milik fitur yang tidak dipilih tetap ada tetapi tidak dipakai (mis. `categoryId` pada produk Mini).

### 6.1 Model Utama

| Model Prisma | Isi utama | Keterangan |
|---|---|---|
| `Staff` | `id`, `name`, `email` unik, `passwordHash`, `roles` (`OWNER`/`CASHIER`/`KITCHEN`), `active` | Peran disimpan sebagai array enum `Role` |
| `Category` | `id`, `name`, `sortOrder` | Hanya dipakai jika `kategoriMenu` aktif |
| `MenuItem` | `id`, `name`, `price` (int rupiah), `description`, `photoUrl`, `soldOut`, `categoryId?` | Menu yang pernah dipesan tidak dihapus permanen |
| `Customer` | `id`, `name`, `phone` unik, `points` | Dicocokkan dari nomor telepon yang dinormalisasi |
| `Order` | `id`, `code` (`A-001`), `orderDate` (`YYYY-MM-DD` Asia/Jakarta), `channel`, `status`, `customerName?`, `customerId?`, `nomorMeja?`, `nomorTelepon?`, `cancelReason?`, `total`, `tableId?` | Unik `(orderDate, code)` |
| `OrderItem` | `id`, `orderId`, `menuItemId`, `quantity`, `unitPrice`, `note?` | `unitPrice` menyalin harga saat dipesan |
| `Payment` | `id`, `orderId`, `method`, `amount`, `cashReceived?`, `senderName?`, `paidAt` | Maksimal satu per pesanan ditegakkan di service |
| `DeliveryInfo` | `id`, `orderId` unik, `recipientName`, `phone`, `address`, `fee` | Untuk kanal `DELIVERY` |
| `DiningTable`, `Outlet`, `PointEntry` | Disiapkan di skema | Belum memiliki endpoint khusus |

### 6.2 Aturan yang Dijaga Server

- Total dihitung di server: `sum(quantity × unitPrice)` item, ditambah `DeliveryInfo.fee` bila ada. Uang selalu bilangan bulat rupiah.
- Kode pesanan `A-` + nomor urut tiga angka yang mulai ulang tiap hari (`A-001`, `A-002`, ...).
- Status hanya maju: `NEW → PREPARING → READY → COMPLETED`; pembatalan hanya dari `NEW`, wajib `cancelReason`, dan hanya jika belum dibayar.
- Satu pesanan hanya punya satu pembayaran; `amount` wajib sama dengan total; untuk `CASH`, `cashReceived` wajib dan tidak boleh kurang dari total.
- Pada produk Bayar di Awal (`DI_AWAL`), `POST /api/orders` wajib menyertakan objek `payment`; pesanan dan pembayaran disimpan atomik lewat nested `payments.create` Prisma (`FR-PAY-05`). Tanpa `payment` → `400 PAYMENT_REQUIRED`; menyertakan `payment` pada produk `DI_AKHIR` → `400 PAYMENT_NOT_ALLOWED`.
- Pesanan `CANCELLED` tidak dihitung dalam laporan; pendapatan dihitung dari `Payment.amount` dan daftar item terlaris dibatasi 5 menu (`FR-REP-01`).

## 7. Deployment

![Diagram deployment NotaWarung](diagram/deployment.png)

*Gambar 4. Deployment produk dari satu repositori*

### 7.1 Susunan

- Minimal dua produk di-deploy publik, yaitu **Mini** dan **Lengkap**; **Dapur** dapat di-deploy tambahan atau dijalankan lokal.
- Setiap produk adalah satu web service yang dibangun dari `server/Dockerfile` yang sama dengan `PRODUCT_CONFIG` berbeda. Image tersebut membangun frontend dan menyajikannya dari Express, sehingga satu layanan melayani UI dan API pada satu origin.
- Setiap produk memakai basis data PostgreSQL terpisah (satu layanan PostgreSQL Railway per produk).
- Integrasi GitHub Railway (GitHub App) memungkinkan deploy otomatis setiap push ke `main`; selama integrasi belum terhubung pada project, pembaruan dikirim lewat `railway up` atau redeploy manual.
- Tahap migrasi dan seed dijalankan sebelum server menerima trafik: di lokal oleh layanan `migrasi` pada `docker-compose.yml`; di Railway oleh `startCommand` pada `railway.json` (`npm run db:migrate && npm run db:seed && node dist/app.js`) dengan healthcheck `/api/config` (toleransi 120 detik) dan restart `ON_FAILURE` maksimal 5 kali.
- Status 28 Desember 2026: Mini (`https://app-production-7a9d3848.up.railway.app`) dan Lengkap (`https://notawarung-production.up.railway.app`) sudah live di Railway dengan PostgreSQL masing-masing; Dapur opsional belum di-deploy.

### 7.2 Variabel Lingkungan

| Variabel | Fungsi | Contoh |
|---|---|---|
| `PRODUCT_CONFIG` | Nama/path berkas konfigurasi produk | `mini.json`, `config/products/lengkap.json` |
| `DATABASE_URL` | Alamat PostgreSQL produk | referensi variabel PostgreSQL di dashboard Railway (mis. `Postgres.DATABASE_URL`) |
| `SESSION_SECRET` | Kunci tanda tangan cookie sesi (minimal 16 karakter, berbeda tiap produk) | teks acak panjang |
| `NODE_ENV` | Mode aplikasi; `production` mengaktifkan cookie `Secure` dan menyajikan build produksi | `production` |
| `PORT` | Port server | `3000` (port target domain Railway) |
| `TRUST_PROXY` | Jumlah hop proxy tepercaya untuk deteksi HTTPS cookie | default `1` |
| `CLIENT_ORIGIN` | Daftar origin frontend bila beda origin (opsional) | `https://frontend.example` |

Nilai rahasia disimpan di variabel service Railway (atau `.env` lokal yang tidak di-commit) dan tidak pernah masuk repositori.

### 7.3 Urutan Saat Layanan Dijalankan

1. Validator memeriksa bentuk berkas konfigurasi dan batasan C1/C2; jika gagal, proses berhenti dengan pesan galat.
2. Pemeriksaan `SESSION_SECRET` (minimal 16 karakter) dan `DATABASE_URL`.
3. Migrasi lalu seed dijalankan (di lokal otomatis oleh layanan `migrasi` Compose; di Railway oleh `startCommand` sebelum `node dist/app.js`).
4. Server melayani `/api` dan frontend hasil build.

### 7.4 Pengujian Otomatis

GitHub Actions menjalankan `npm run build` dan `npm run test:coverage` untuk matriks `PRODUCT_CONFIG` (`mini.json`, `dapur.json`, `lengkap.json`), serta type-check dan build frontend. `vitest.config.ts` menegakkan cakupan baris minimal 60% untuk `server/src/**/*.ts` (di luar generated/`db.ts`/`app.ts`). Status 26 Desember 2026: 44 uji lulus, cakupan baris ±88%.

### 7.5 Batasan Layanan Railway

| Rencana | Batasan | Dampak pada rancangan |
|---|---|---|
| Railway Trial (akun baru) | Kredit sekali $5 untuk 30 hari; maksimal 2 replika, 1 GB RAM, 2 vCPU per layanan; layanan tidak tidur saat idle | Dipakai selama masa trial; setelah 30 hari atau kredit habis layanan berhenti kecuali beralih ke Free atau upgrade Hobby |
| Railway Free | $5 penggunaan per bulan; 1 project maksimal 3 layanan; 1 vCPU dan 0.5 GB RAM per layanan; layanan dan PostgreSQL tidur setelah 5–10 menit tanpa aktivitas keluar lalu bangun saat permintaan | Permintaan pertama setelah tidur lebih lambat; bila $5 habis layanan berhenti sampai siklus berikutnya; volume Trial dihapus 30 hari setelah kedaluwarsa |
| Railway Hobby | $5 per bulan termasuk $5 penggunaan; layanan selalu aktif | Opsi bila layanan perlu selalu aktif; belum dipilih untuk proyek |

Jangan membuka link produk lewat pemantau otomatis yang terus menembak, karena kredit penggunaan ($5) dipakai bersama oleh layanan aplikasi dan basis data.

## 8. Keamanan dan Mutu

- Kata sandi di-hash dengan `bcryptjs`; sesi memakai cookie `httpOnly` `nw_session` berlaku 12 jam.
- Semua endpoint diperiksa peran di server: `401` tanpa sesi, `403` peran tidak berhak.
- Semua masukan request divalidasi Zod; konfigurasi produk juga divalidasi Zod.
- Transaksi pembuatan pesanan Bayar di Awal bersifat atomik sehingga tidak ada pesanan belum lunas yang tersimpan.
- Tidak ada integrasi payment gateway; QRIS/transfer dicatat manual setelah dana dicek.
- Pesan galat internal disensor dari kredensial; hanya `{ error, message }` yang dikirim ke klien.
- Setiap kebutuhan `Must` punya minimal satu uji otomatis bertanda ID kebutuhan.

## 9. Keputusan Arsitektur dan Risiko

| Keputusan | Pilihan | Pertimbangan |
|---|---|---|
| Gaya sistem | Monolit modular | Satu deploy, mudah di-debug, cukup untuk skala warung |
| Skema basis data | Satu skema untuk semua produk | Satu set migrasi; kolom kosong di sebagian produk dianggap wajar |
| ORM | Prisma + `@prisma/adapter-pg` | Tipe aman, migrasi bernomor, nested write atomik |
| Pembayaran Bayar di Awal | Nested `payments.create` dalam `POST /api/orders` | Atomik, mencegah pesanan tanpa pembayaran |
| Pembaruan layar | Polling 5 detik | Sederhana dan memenuhi `NFR-02`; bukan real-time penuh |
| Penyajian frontend | Dari server yang sama | Satu link per produk, tanpa CORS |
| Variabilitas | Konfigurasi JSON dibaca saat startup | Satu basis kode; perubahan fitur butuh restart |

| Risiko | Dampak | Penanganan |
|---|---|---|
| Kredit/rencana Railway habis atau aturan berubah | Layanan tidur, lambat, atau berhenti saat penilaian | Pilih rencana yang sesuai, uji link sebelum batas waktu; catatan di README |
| Konfigurasi tidak valid | Produk gagal berjalan | Validator dengan pesan jelas; CI menguji semua konfigurasi |
| Kode dan SRS tidak sinkron | Keterlacakan buruk | ID kebutuhan di uji, commit, dan dokumen; tinjauan berkala |
| Cakupan terlalu besar | Fitur tidak selesai | Utamakan inti, lalu fitur variabel; status dicatat di `docs/planning/progres.md` |

## 10. Keterlacakan ke SRS

| Modul | Fitur | Area kebutuhan | Endpoint utama |
|---|---|---|---|
| Autentikasi | Inti | FR-USR | `/api/auth`, `/api/users` |
| Menu | Inti | FR-MENU | `/api/menu` |
| Pesanan | Inti | FR-ORD | `/api/orders` |
| Pembayaran | Inti | FR-PAY | `/api/orders` (Bayar di Awal), `/api/orders/{id}/payments` |
| Rekap harian | Inti | FR-REP | `/api/reports/daily` (alias `/api/reports/sales`) |
| Konfigurasi | Inti | FR-CFG | `loadConfig`, `/api/config` |
| Kategori menu | Opsional | FR-MENU-03 | `/api/categories` |
| Layar dapur | Opsional | FR-KDS | `/api/kitchen/orders` |
| Ekspor CSV | Opsional | FR-REP-03 | `/api/reports/orders.csv` |

Daftar endpoint lengkap beserta contoh permintaan dan jawabannya ada di [`docs/api/README.md`](../api/README.md).

## Sumber

- Railway. *Config as Code*. https://docs.railway.com/reference/config-as-code (diakses 28 Desember 2026).
- Railway. *Pricing Plans* dan *Free Plan*. https://docs.railway.com/reference/pricing/plans ; https://docs.railway.com/pricing/free-plan (diakses 28 Desember 2026).
- Prisma. *Prisma ORM Documentation*. https://www.prisma.io/docs (diakses 26 Desember 2026).
