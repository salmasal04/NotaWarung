# NotaWarung

NotaWarung adalah **software product line (SPL)** untuk mencatat pesanan dan pembayaran di warung makan sederhana. Satu basis kode dan satu repositori menghasilkan beberapa produk; perbedaan fitur diatur lewat berkas JSON di `config/products/` dan variabel lingkungan `PRODUCT_CONFIG`.

## Anggota Kelompok

| Nama | NIM |
|---|---|
| Muhammad Rizqi Insani | 10223062 |
| Anita Dewi Permani | 10223057 |
| Salma Salsabila | 10223084 |

## Daftar Isi Dokumentasi (`docs/`)

- `docs/SRS.pdf` — SRS final (PDF); sumber Markdown ada di `docs/SRS_NotaWarung.md.txt`
- `docs/diagram-srs/` — diagram model domain dan model fitur (SVG)
- `docs/arsitektur/arsitektur.md` — arsitektur, teknologi, penerapan variabilitas, dan deployment
- `docs/arsitektur/diagram/` — diagram komponen, konfigurasi, data, dan deployment (`*.mmd` + `*.png`)
- `docs/planning/` — rencana iterasi, pembagian tugas, progres, riwayat kontribusi, panduan deploy (`deploy-railway.md`), dan catatan ketidaksesuaian
- `docs/api/README.md` — dokumentasi REST API (kontrak, peran, contoh, galat)
- `docs/api/modul.md` — peta modul server ke kebutuhan dan endpoint
- `docs/penggunaan-ai/README.md` — proses penggunaan AI, prompt utama, verifikasi, dan refleksi
- `docs/SRS_NotaWarung.pdf` — arsip berkas PDF SRS lama (tidak diubah)

## Produk dan Konfigurasi

| Produk | Berkas konfigurasi | Fitur utama | Link live |
|---|---|---|---|
| NotaWarung Mini | `mini.json` | Makan di tempat, nomor meja, tunai, bayar di akhir, tanpa kategori/layar dapur/CSV | *(menunggu URL deployment — diisi setelah layanan publik tersedia)* |
| NotaWarung Dapur | `dapur.json` | Kategori menu, nomor telepon, layar dapur, tunai + QRIS, bayar di awal, tanpa CSV | *(menunggu URL deployment — diisi setelah layanan publik tersedia)* |
| NotaWarung Lengkap | `lengkap.json` | Semua kanal & metode bayar, kategori, nomor meja + telepon, layar dapur, bayar di akhir, ekspor CSV | *(menunggu URL deployment — diisi setelah layanan publik tersedia)* |

> Minimal dua produk wajib di-deploy publik (Mini dan Lengkap). Link live setiap produk yang tersedia juga dicantumkan di bagian **About** repositori GitHub. Lihat `docs/planning/progres.md` untuk status terbaru.

## Akun Demo (dari `npm run db:seed`)

| Peran | Email | Kata sandi | Hak akses utama |
|---|---|---|---|
| Pemilik (`OWNER`) | `pemilik@notawarung.test` | `Pemilik123!` | Semua akses staf + kelola kategori/menu penuh, akun staf, rekap penjualan, ekspor CSV |
| Kasir (`CASHIER`) | `kasir@notawarung.test` | `Kasir123!` | Buat/ubah pesanan, catat pembayaran, tandai menu habis/tersedia, lihat layar dapur |
| Dapur (`KITCHEN`) | `dapur@notawarung.test` | `Dapur123!` | Lihat daftar pesanan & layar dapur, majukan status pesanan, tandai menu habis/tersedia |

Akun demo hanya untuk pengembangan dan penilaian; ganti atau nonaktifkan sebelum dipakai produksi. Peran `OWNER` mewarisi seluruh izin `CASHIER` dan `KITCHEN`.

## Menjalankan Secara Lokal

### Opsi A — Docker Compose (disarankan)

1. Salin `server/.env.example` menjadi `server/.env`, lalu isi `SESSION_SECRET` (minimal 16 karakter) dan `PRODUCT_CONFIG` (mis. `lengkap.json`). `DATABASE_URL` untuk Compose diisi otomatis oleh `docker-compose.yml`.
2. Jalankan:

```bash
docker compose up --build
```

3. Buka `http://localhost:5173` (frontend) atau `http://localhost:3000` (API). Layanan `migrasi` menjalankan migrasi dan seed otomatis sebelum server aktif.
4. Hentikan dengan `Ctrl+C`; untuk membersihkan volume basis data lokal: `docker compose down -v`.

### Opsi B — Manual (Node.js 22 LTS + PostgreSQL)

1. Siapkan basis data PostgreSQL lalu salin `server/.env.example` ke `server/.env`; isi `DATABASE_URL`, `SESSION_SECRET` (acak, minimal 16 karakter), dan `PRODUCT_CONFIG`.
2. Dari folder `server/`:

```bash
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

3. Dari folder `client/`: `npm ci && npm run dev`, lalu buka `http://localhost:5173` (Vite mem-proxy `/api` ke `http://localhost:3000`).
4. Build produksi: `npm run build` di `server/` dan `client/`. Server Express dapat menyajikan `client/dist` sehingga UI dan API berbagi satu origin.

## Mengganti Konfigurasi Produk

Variabel `PRODUCT_CONFIG` menerima nama berkas (dicari di `config/products/`), path relatif (mis. `config/products/dapur.json`), atau path absolut.

```bash
# PowerShell
$env:PRODUCT_CONFIG="mini.json"   # atau dapur.json / lengkap.json
npm run dev --prefix server
```

```bash
# bash
PRODUCT_CONFIG=config/products/lengkap.json npm run dev --prefix server
```

Berkas konfigurasi divalidasi dengan Zod dan aturan batasan lintas-fitur saat startup. Contoh aturan:

- **C1** — Bayar di Akhir (`DI_AKHIR`) membutuhkan Nomor Meja.
- **C2** — Layar Dapur membutuhkan penanda (Nomor Meja atau Nomor Telepon).

Jika dilanggar, server berhenti dan menyebut ID batasan tersebut. Format berkas:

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

## Pengujian dan CI

```bash
cd server
npm test               # 44 uji otomatis (Vitest + Supertest)
npm run test:coverage  # ambang cakupan baris minimal 60% ditegakkan vitest.config.ts
```

- Pengujian memakai Prisma palsu (`FakePrisma`) untuk uji API sehingga tidak butuh basis data eksternal.
- GitHub Actions (`.github/workflows/ci.yml`) menjalankan build, uji, dan coverage untuk ketiga konfigurasi (`mini.json`, `dapur.json`, `lengkap.json`), serta type-check dan build frontend.
- Setiap kebutuhan `Must` memiliki minimal satu uji otomatis bertanda ID kebutuhan (mis. `FR-PAY-05`, `FR-ORD-01`, `FR-CFG-02`).

## Ringkasan API

Semua endpoint (kecuali `POST /api/auth/login` dan `GET /api/config`) membutuhkan cookie sesi `httpOnly` `nw_session` (berlaku 12 jam). Bentuk galat seragam: `{ "error": "KODE", "message": "Pesan" }`. Endpoint fitur yang tidak aktif tidak didaftarkan dan menjawab `404`.

| Metode & path | Peran | Ringkasan |
|---|---|---|
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Publik / sesi | Autentikasi dan sesi |
| `GET /api/config` | Publik | Nama produk dan fitur aktif |
| `GET/POST /api/menu`, `PATCH/DELETE /api/menu/{id}` | Baca: semua login; tulis: `OWNER` (staf lain hanya `soldOut`) | Kelola menu; alias lama `/api/menu-items` |
| `GET/POST /api/categories` | Baca: semua login; tulis: `OWNER` | Kategori menu (hanya jika `kategoriMenu` aktif) |
| `GET/POST /api/orders`, `PATCH /api/orders/{id}` | Lihat: semua staf; buat/ubah: `CASHIER`/`OWNER` | Pesanan; `POST` menerima `payment` wajib pada produk Bayar di Awal |
| `POST /api/orders/{id}/status` | Semua staf | Majukan status `NEW → PREPARING → READY → COMPLETED` atau batal dari `NEW` |
| `POST /api/orders/{id}/payments` | `CASHIER`, `OWNER` | Catat satu pembayaran untuk produk Bayar di Akhir |
| `GET /api/kitchen/orders` | Semua staf | Antrean layar dapur (hanya jika `layarDapur` aktif) |
| `GET /api/reports/daily?from=&to=` | `OWNER` | Rekap penjualan harian (alias kompatibel: `/api/reports/sales`), 5 menu terlaris |
| `GET /api/reports/orders.csv?from=&to=` | `OWNER` | Ekspor CSV (hanya jika `eksporCsv` aktif) |
| `GET/POST /api/users`, `PATCH /api/users/{id}` | `OWNER` | Kelola akun staf |

Contoh cepat login dan rekap (ganti `<cookie>` dari header `Set-Cookie`):

```bash
curl -i -c cookie.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"pemilik@notawarung.test","password":"Pemilik123!"}'

curl -i -b cookie.txt "http://localhost:3000/api/reports/daily?from=2026-12-25&to=2026-12-25"
```

Dokumentasi lengkap kontrak, contoh permintaan/jawaban, dan daftar kode galat ada di [`docs/api/README.md`](docs/api/README.md).

### Catatan Cookie, Proxy, dan CORS

- Di balik reverse proxy HTTPS (Railway, Render, nginx), `TRUST_PROXY=1` (default) membuat Express membaca `X-Forwarded-Proto` dan menandai cookie `Secure`.
- Frontend dan API satu origin secara default (Express menyajikan `client/dist`): `COOKIE_SAMESITE=lax`.
- Jika frontend dan API beda origin, isi `CLIENT_ORIGIN` di server, `COOKIE_SAMESITE=none` (wajib HTTPS), dan `VITE_API_BASE` saat build client.
- Jika login mengembalikan `401 AUTH_INVALID`, pastikan `npm run db:seed` dijalankan pada `DATABASE_URL` yang sama.

## Struktur Repositori

```text
config/products/          Konfigurasi produk (mini.json, dapur.json, lengkap.json)
server/
  prisma/                 schema.prisma, migrasi, dan seed.ts
  src/config/             loadConfig.ts, batasanFitur.ts, context, zona waktu
  src/core/               Modul inti: auth, menu, orders, payments, reports, users
  src/features/           Fitur opsional: kategori-menu, layar-dapur, ekspor-csv
  tests/                  Uji otomatis Vitest + Supertest
  Dockerfile              Build server + client menjadi satu image
client/src/               Frontend React + Vite + TypeScript
docs/                     SRS, arsitektur, planning, api, penggunaan-ai
docker-compose.yml        Lingkungan lokal (db, migrasi, server, client)
.github/workflows/ci.yml  CI build, test, coverage, type-check
```

## Deployment

- Target: satu layanan web per produk dari `server/Dockerfile` yang sama dengan `PRODUCT_CONFIG` berbeda, dan satu basis data PostgreSQL terpisah per produk.
- `railway.json` sudah disiapkan: Dockerfile `server/Dockerfile`, healthcheck `/api/config`, serta migrasi + seed otomatis sebelum server mulai (`FR-CFG-03`).
- Langkah rinci deploy (Mini wajib, Lengkap wajib, Dapur opsional), variabel lingkungan, pengaturan akses repositori, dan verifikasi ada di [`docs/planning/deploy-railway.md`](docs/planning/deploy-railway.md).
- Variabel minimum di layanan: `DATABASE_URL` (referensi PostgreSQL), `SESSION_SECRET` (minimal 16 karakter, berbeda tiap produk), `PRODUCT_CONFIG` (`mini.json` / `lengkap.json` / `dapur.json`), `PORT=3000`.
- Layanan gratis dapat tertidur saat tidak dipakai sehingga permintaan pertama lebih lambat; hindari pemantau otomatis yang menghabiskan kuota.

## Aturan Kolaborasi

- Jangan pernah meng-commit `.env`, `DATABASE_URL`, atau `SESSION_SECRET`.
- Cantumkan ID kebutuhan SRS (mis. `FR-ORD-01`) pada nama/deskripsi uji, catatan perubahan, dan pesan commit.
- Jangan mengubah `docs/SRS_NotaWarung.pdf` lama dan diagram arsitektur tanpa persetujuan tim.
- Aturan kerja lengkap ada di `AGENTS.md`.
