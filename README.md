NotaWarung (Software Product Line)

NotaWarung adalah lini produk perangkat lunak untuk mencatat pesanan dan pembayaran di warung makan sederhana. Proyek ini memakai **satu basis kode dan satu repositori**; variasi produk dibedakan lewat berkas konfigurasi JSON di `config/products/` serta variabel lingkungan `PRODUCT_CONFIG`.

## Dokumen Acuan
- SRS: `docs/SRS.pdf` *(acuan utama; jangan diubah tanpa persetujuan tim)*
- Arsitektur & diagram: `docs/arsitektur/arsitektur.md` dan `docs/arsitektur/diagram/`
- Catatan penyelarasan SRS vs README/AGENTS: `docs/planning/catatan-ketidaksesuaian.md`
- Aturan kerja AI (OpenCode): `AGENTS.md`

## Struktur Repositori
- `config/products/` — Konfigurasi produk (`mini.json`, `dapur.json`, `lengkap.json`)
- `server/prisma/` — Skema tunggal PostgreSQL, migrasi, dan seed (`seed.ts`)
- `server/src/config/` — Pemuat konfigurasi Zod, batasan antarfitur, zona waktu Asia/Jakarta, konteks aplikasi
- `server/src/core/` — Modul inti aktif di semua varian: `auth`, `menu`, `orders`, `payments`, `reports`
- `server/src/features/` — Fitur opsional (didaftarkan hanya bila aktif)
- `server/tests/` — Uji otomatis Vitest + Supertest (bertanda ID kebutuhan)
- `client/src/` — Frontend React + Vite + TypeScript (disajikan lewat server Express yang sama)
- `docs/`, `docker-compose.yml`, `.github/workflows/ci.yml` — Dokumentasi, kemasan lokal, dan CI

## Variasi Produk
- Mini (`mini.json`) — Kanal makan di tempat, tunai, bayar di akhir; **tanpa ekspor CSV**
- Dapur (`dapur.json`) — Kanal bawa pulang, tunai/QRIS, bayar di awal, layar dapur; **tanpa ekspor CSV**
- Lengkap (`lengkap.json`) — Semua kanal & metode bayar, layar dapur, **ekspor CSV aktif**

Rekap penjualan (`FR-REP-1`, `FR-REP-2`) adalah **modul inti**: aktif di ketiga varian dan hanya dapat diakses peran `OWNER` (Pemilik).

## Menjalankan Proyek
1. Salin `server/.env.example` ke `server/.env` lalu isi `DATABASE_URL` (PostgreSQL lokal/Neon) dan `SESSION_SECRET` (teks acak ≥ 16 karakter). **Jangan commit `.env`.**
2. Dari folder `server/`:
   - `npm ci`
   - `npm run db:migrate` (menerapkan seluruh migrasi di `prisma/migrations/`, termasuk migrasi penanda pesanan)
   - `npm run db:seed` (akun demo, menu, meja, dan data pesanan contoh)
   - `npm run dev` dengan `PRODUCT_CONFIG=mini.json` (atau `dapur.json` / `lengkap.json`)
3. Dari folder `client/`: `npm ci && npm run dev`
4. Uji otomatis: dari folder `server/`, jalankan `npm test`; build: `npm run build`.
5. Variabel lingkungan utama: `PRODUCT_CONFIG`, `DATABASE_URL`, `SESSION_SECRET`, `PORT`.

## Verifikasi Cepat Login & Rekap

Jika login gagal, jalankan pemeriksaan berikut dari folder `server/` (ganti `https://localhost:3000` dengan URL HTTPS Anda):

```bash
# 1. Pastikan variabel lingkungan ada (jangan commit .env)
npm run db:migrate        # menerapkan migrasi pertama ke DATABASE_URL
npm run db:seed           # membuat akun demo & data contoh bila DB masih kosong

# 2. Cek respons asli login (harus 200 + Set-Cookie HttpOnly)
curl -i -k -X POST https://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"pemilik@notawarung.test","password":"Pemilik123!"}'

# 3. Pakai cookie dari header Set-Cookie di atas untuk cek sesi & laporan
curl -i -k -b "nw_session=<nilai cookie>" https://localhost:3000/api/auth/me
curl -i -k -b "nw_session=<nilai cookie>" "https://localhost:3000/api/reports/sales?from=2026-12-25&to=2026-12-25"
```

Arti respons:
- `401 AUTH_INVALID` pada `/api/auth/login` → akun belum ada / kata sandi salah: jalankan `npm run db:seed` pada database yang sama dengan `DATABASE_URL` aktif.
- `500 INTERNAL_ERROR` → lihat log server (mis. koneksi `DATABASE_URL` gagal, tabel belum dimigrasi, atau `SESSION_SECRET` < 16 karakter); pesan kesalahan sudah disensor dari kredensial.
- Login `200` tetapi `/api/auth/me` atau rekap `401` → cookie tidak sampai/ditolak browser: atur `TRUST_PROXY=1` bila di balik reverse proxy HTTPS, dan pastikan `Secure`/`SameSite` sesuai (lihat bawah).
- `404` pada `/api/auth/login` → permintaan tidak sampai ke Express (cek proxy/nginx atau URL yang diakses).

### Cookie & CORS untuk HTTPS / beda origin
- Di balik reverse proxy (Render, nginx, tunnel HTTPS), biarkan `TRUST_PROXY=1` (default). Express lalu membaca `X-Forwarded-Proto` dan menandai cookie `Secure` saat request masuk via HTTPS. Set `TRUST_PROXY=0` hanya jika Express langsung menangani TLS/tanpa proxy.
- Frontend & API **satu origin** (Express menyajikan `client/dist`): `COOKIE_SAMESITE=lax`, `Secure` otomatis.
- Frontend & API **beda origin/site**: set di server `CLIENT_ORIGIN=https://url-frontend-anda` (boleh beberapa, pisah koma; `*` tidak didukung untuk sesi cookie), `COOKIE_SAMESITE=none` (memaksa `Secure`, wajib HTTPS), dan di build client `VITE_API_BASE=https://url-api-anda`. Client selalu mengirim `credentials: "include"`.
- Opsi tambahan: `COOKIE_SECURE=true|false` untuk menimpa deteksi otomatis (mis. `false` hanya untuk HTTP lokal).

## API Rekap (SRS `FR-REP`)
| Endpoint | Peran | Varian | Keterangan |
|---|---|---|---|
| `GET /api/reports/sales?from=YYYY-MM-DD&to=YYYY-MM-DD` | `OWNER` | mini, dapur, lengkap | Jumlah pesanan non-`CANCELLED`, pendapatan dari `Payment.amount`, per metode bayar, per kanal, 3 item terlaris. Default rentang: hari ini (Asia/Jakarta). |
| `GET /api/reports/orders.csv?from=YYYY-MM-DD&to=YYYY-MM-DD` | `OWNER` | lengkap saja | Satu baris per item pesanan non-`CANCELLED`; menjawab `404` di `mini`/`dapur` (`FR-CFG-2`). |

## API Menu, Pesanan, dan Akun Staf

| Endpoint | Peran | Keterangan |
|---|---|---|
| `GET/POST /api/menu` | Baca: semua pengguna login. Tulis: `OWNER` | Daftar dan tambah menu (`name`, `price`, `description`, `photoUrl`). `photoUrl` harus tautan langsung gambar (`http/https`), path lokal `/...`, atau kosong; tautan halaman berbagi seperti `share.google`/Google Drive ditolak `400`. Alias lama: `/api/menu-items`. |
| `PATCH /api/menu/{id}` | `OWNER` semua kolom; staf lain hanya `soldOut` | Ubah menu atau tandai habis/tersedia (`FR-MENU-01`, `FR-MENU-02`). |
| `DELETE /api/menu/{id}` | `OWNER` | Hapus menu yang belum pernah dipesan; menu yang pernah dipesan ditolak `409` (`FR-MENU-01`). |
| `PATCH /api/orders/{id}` | `CASHIER`, `OWNER` | Ganti daftar item `{ "items": [{ "menuItemId": 1, "quantity": 2 }] }`; hanya status `NEW` dan belum ada pembayaran (`FR-ORD-04`). |
| `GET /api/orders?status=&from=&to=&unpaid=true` | Semua staf | Daftar pesanan; saring menurut status, rentang tanggal, atau `unpaid=true` untuk yang belum lunas (`FR-ORD-05`, `FR-PAY-06`). Memuat `nomorMeja`, `nomorTelepon`, dan `customer`. |
| `POST /api/orders` | `CASHIER`, `OWNER` | Buat pesanan; wajib mengisi minimal satu penanda aktif (`nomorMeja` dan/atau `nomorTelepon`) sesuai konfigurasi (`FR-ORD-06`, `FR-ORD-07`, `FR-ORD-08`). Nomor telepon dinormalisasi dan dicocokkan ke `Customer` lama atau membuat pelanggan baru. |
| `POST /api/orders/{id}/status` | Semua staf | Majukan status berurutan atau batalkan dengan `cancelReason`; pembatalan hanya dari `NEW` dan belum dibayar (`FR-ORD-03`). |
| `POST /api/orders/{id}/payments` | `CASHIER`, `OWNER` | Catat satu pembayaran per pesanan dengan `amount` sama dengan total (`FR-PAY-01`); pembayaran kedua ditolak `409`. Untuk `CASH`, `cashReceived` wajib diisi dan tidak boleh kurang dari total (`FR-PAY-02`); respons memuat `change` dan `payment.paidAt` untuk struk cetak (`FR-PAY-07`). |
| `GET, POST /api/categories` | Baca: semua pengguna login. Tulis: `OWNER` | Kategori menu (`FR-MENU-03`); hanya terdaftar bila `kategoriMenu` aktif, selain itu `404`. Menu dapat diberi `categoryId`. |
| `GET /api/kitchen/orders` | Semua staf | Antrean layar dapur: pesanan `NEW` dari yang paling lama beserta item & penanda (`FR-KDS-01`); `404` bila `layarDapur` nonaktif. Tandai Disajikan lewat `POST /api/orders/{id}/status` (`FR-KDS-02`). |
| `GET/POST /api/users` | `OWNER` | Daftar dan buat akun staf (`FR-USR-01`). |
| `PATCH /api/users/{id}` | `OWNER` | Ubah nama/email/peran/kata sandi atau nonaktifkan akun (`active: false`). |

Autentikasi memakai cookie `httpOnly` berumur 12 jam (`POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`). Tanpa sesi → `401`; peran bukan `OWNER` → `403`.

## Deployment & Catatan Layanan Gratis
- Web service: Render (paket gratis bisa tidur setelah 15 menit tanpa permintaan; pembukaan pertama bisa lambat).
- Database: Neon PostgreSQL (satu proyek per produk; compute bisa tidur setelah 5 menit tidak aktif).
- Hindari pemantau otomatis yang terus menembak link agar kuota jam layanan tidak habis.

## Link & Akun Demo (dari `npm run db:seed`)
- Link Mini: (isi setelah deploy)
- Link Lengkap: (isi setelah deploy)

| Email | Kata sandi | Peran |
|---|---|---|
| `pemilik@notawarung.test` | `Pemilik123!` | `OWNER` — satu-satunya peran yang dapat melihat rekap & ekspor CSV |
| `kasir@notawarung.test` | `Kasir123!` | `CASHIER` — mencatat pesanan & pembayaran |
| `dapur@notawarung.test` | `Dapur123!` | `KITCHEN` — mengubah status pesanan |

> Akun demo di atas hanya untuk pengembangan/pengujian; ganti atau nonaktifkan sebelum produksi.

## Tim & Keterlacakan
- Anggota tim: *(isi nama & NIM)*
- Cantumkan ID kebutuhan (misalnya `FR-ORD`, `FR-REP`, `FR-CFG`, `FR-KDS`) pada uji, catatan perubahan, dan commit.
