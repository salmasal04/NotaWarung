# Peta Modul Server NotaWarung

Dokumen ini memetakan modul di `server/src/` ke fitur SRS, endpoint, dan uji otomatisnya. Semua modul mengikuti lapisan `route → service → Prisma`.

## 1. Modul Inti (`server/src/core/`)

| Modul | Tanggung jawab | Endpoint | Kebutuhan SRS | Uji |
|---|---|---|---|---|
| `auth/` | Login/logout, sesi cookie `httpOnly` 12 jam, middleware `requireAuth` dan `requireRole` | `/api/auth/*` | FR-USR-02, NFR-05, NFR-06 | `auth-cookie.test.ts`, `users.api.test.ts` |
| `menu/` | CRUD menu, validasi `photoUrl`, batas ubah staf, larangan hapus menu terpakai | `/api/menu`, `/api/menu-items` | FR-MENU-01, FR-MENU-02 | `menu-orders.api.test.ts` |
| `orders/` | Membuat/mengubah pesanan, penanda, kode harian, status, pembatalan, aturan Bayar di Awal | `/api/orders`, `/api/orders/{id}`, `/api/orders/{id}/status` | FR-ORD-01..08, FR-PAY-05, FR-PAY-06 | `orders-create.api.test.ts`, `menu-orders.api.test.ts`, `dapur-orders.api.test.ts`, `penanda.api.test.ts` |
| `payments/` | Mencatat satu pembayaran, validasi tunai, kelunasan; helper `validasiPembayaran` dipakai bersama orders | `/api/orders/{id}/payments` | FR-PAY-01, FR-PAY-02, FR-PAY-07 | `payments.api.test.ts`, `orders-create.api.test.ts` |
| `reports/` | Rekap penjualan harian/rentang, agregasi per metode/kanal, 5 menu terlaris | `/api/reports/daily`, `/api/reports/sales` (alias) | FR-REP-01, FR-REP-02 | `reports.service.test.ts`, `reports.api.test.ts` |
| `users/` | Manajemen akun staf khusus pemilik | `/api/users`, `/api/users/{id}` | FR-USR-01 | `users.api.test.ts` |

Modul pendukung:

- `errors.ts` — kelas `KesalahanDomain` untuk galat bisnis terstruktur.
- `db.ts` — inisialisasi Prisma Client dengan `@prisma/adapter-pg`.
- `waktu.ts` — utilitas tanggal `Asia/Jakarta` (`YYYY-MM-DD`) untuk kode harian dan rentang laporan.

## 2. Modul Fitur Opsional (`server/src/features/`)

Modul di bawah ini hanya didaftarkan pada `createApp` jika flag konfigurasi produk bernilai `true`. Jika nonaktif, path-nya tidak terdaftar dan dijawab `404 NOT_FOUND` (`FR-CFG-02`, `NFR-08`).

| Modul | Flag konfigurasi | Tanggung jawab | Endpoint | Kebutuhan | Uji |
|---|---|---|---|---|---|
| `kategori-menu/` | `kategoriMenu` | Daftar dan pembuatan kategori; validasi `categoryId` menu | `/api/categories` | FR-MENU-03 | `kategori.api.test.ts` |
| `layar-dapur/` | `layarDapur` | Antrean pesanan `NEW` untuk dapur dari yang paling lama | `/api/kitchen/orders` | FR-KDS-01, FR-KDS-02 | `dapur-orders.api.test.ts` |
| `ekspor-csv/` | `eksporCsv` | Mengunduh pesanan non-`CANCELLED` dalam rentang tanggal sebagai CSV | `/api/reports/orders.csv` | FR-REP-03 | `reports.api.test.ts`, `reports.service.test.ts` |

## 3. Modul Konfigurasi (`server/src/config/`)

| Berkas | Tanggung jawab |
|---|---|
| `loadConfig.ts` | Mencari dan membaca berkas JSON dari `PRODUCT_CONFIG` (nama berkas, path relatif, atau absolut), validasi Zod, dan memeriksa batasan C1/C2 |
| `batasanFitur.ts` | Data batasan lintas-fitur (`BATASAN_ANTARFITUR`), pemetaan metode/kanal konfigurasi ke enum API |
| `context.ts` | Tipe `AppContext` (`produk`, `fitur`, `prisma`, `sessionSecret`) yang diteruskan ke seluruh router/service |

## 4. Aturan Variabilitas di Modul Inti

Fitur yang tidak memiliki endpoint sendiri diwujudkan sebagai flag yang dibaca modul inti:

| Fitur | Flag/field | Dampak pada modul inti |
|---|---|---|
| Bayar di Akhir | `waktuBayar: "DI_AKHIR"` | `orders`: `payment` dilarang saat membuat pesanan; `COMPLETED` menolak pesanan belum lunas; `GET /api/orders?unpaid=true` berguna |
| Bayar di Awal | `waktuBayar: "DI_AWAL"` | `orders`: `payment` wajib dan disimpan atomik bersama pesanan (`FR-PAY-05`) |
| Nomor Meja | `penandaPesanan` memuat `NOMOR_MEJA` | Mengizinkan kanal `DINE_IN` dan isian `nomorMeja` |
| Nomor Telepon | `penandaPesanan` memuat `NOMOR_TELEPON` | Mengizinkan kanal `TAKEAWAY`/`DELIVERY`, isian `nomorTelepon`, dan pencocokan `Customer` |
| Tunai/QRIS/Transfer | `metodeBayar` | `payments`: metode di luar daftar ditolak `404 FEATURE_DISABLED`; `CASH` mewajibkan `cashReceived` |

## 5. Data dan Migrasi

- Skema: `server/prisma/schema.prisma`.
- Migrasi: `server/prisma/migrations/` (termasuk migrasi penanda pesanan).
- Seed: `server/prisma/seed.ts` — akun demo tiap peran, menu, meja, dan pesanan contoh; idempoten (`FR-CFG-03`).
- Pengujian service/API memakai `FakePrisma` di `server/tests/helpers.ts`, termasuk dukungan nested `payments.create` untuk menguji atomisitas `FR-PAY-05`.
