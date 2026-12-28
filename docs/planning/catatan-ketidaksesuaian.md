# Catatan Penyelarasan SRS, Kode, dan Dokumen — NotaWarung

Berkas ini mencatat ketidaksesuaian yang ditemukan antara SRS, kode, dan dokumen pendukung, beserta keputusan penyelesaiannya. Sejak revisi SRS versi 1.1 (26 Desember 2026), SRS (`docs/SRS.pdf`) sudah diselaraskan dengan implementasi. SRS lama diarsipkan sebagai `docs/SRS_NotaWarung.pdf` dan tidak diubah. Revisi 1.2 (28 Desember 2026) menyelaraskan penyebutan hosting dari Render + Neon ke Railway tanpa mengubah kebutuhan fungsional maupun nonfungsional.

## 1. Penyelarasan Identitas dan Model

| Aspek | Kondisi Awal | Keputusan / Kondisi Sekarang |
|---|---|---|
| Nama lini produk | SRS sempat memakai nama lain (WarungKu) | Memakai **NotaWarung** secara konsisten di SRS, README, kode, dan dokumen |
| Varian produk | P1/P2/P3 | Tiga berkas resmi: `mini.json` (P1 Mini), `dapur.json` (P2 Dapur), `lengkap.json` (P3 Lengkap) |
| Peran | Sempat berbeda antara SRS dan skema | SRS mengikuti skema aktual: enum `Role` = `OWNER`, `CASHIER`, `KITCHEN`; `Staff.roles` berupa array peran, `OWNER` mewarisi izin peran lain |
| Status pesanan | Sempat berbeda antara SRS dan skema | SRS mengikuti skema aktual: `NEW`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED` |
| Metode bayar | Konfigurasi memakai nama Indonesia | Konfigurasi: `TUNAI`, `QRIS`, `TRANSFER`; API/DB: `CASH`, `QRIS`, `BANK_TRANSFER`; pemetaan di `server/src/config/batasanFitur.ts` |
| Kanal & penanda | Aturan kanal tersebar | `NOMOR_MEJA` mengizinkan `DINE_IN`; `NOMOR_TELEPON` mengizinkan `TAKEAWAY`/`DELIVERY`; aturan sebagai data di `batasanFitur.ts` |
| Skema Prisma | SRS lama menyebut SQL/`pg` langsung | SRS dan arsitektur diperbarui: Prisma ORM 7 + `@prisma/adapter-pg`, migrasi di `server/prisma/migrations/`, seed di `server/prisma/seed.ts`; model aktual (`Staff`, `Category`, `MenuItem`, `Order`, `OrderItem`, `Payment`, `Customer`, `DeliveryInfo`, `DiningTable`, `Outlet`, `PointEntry`) |
| Kontrak JSON | SRS lama memakai nama field berbeda | SRS mengikuti kontrak aktual: `customerName`, `items[{ menuItemId, quantity }]`, `payment { method, cashReceived?, senderName? }`, galat `{ error, message }`, kode pesanan `A-001` |
| Perubahan skema | Role/status sempat tidak cocok dengan SRS | **Tidak mengubah `schema.prisma`/migrasi** pada revisi ini; SRS yang diselaraskan ke kode aktual |

## 2. Perbaikan Kode Batch 26 Desember 2026

| ID | Temuan | Perbaikan | Uji |
|---|---|---|---|
| FR-PAY-05 | Produk `DI_AWAL` masih membuat pesanan lalu pembayaran terpisah sehingga bisa menyisakan pesanan belum lunas | `POST /api/orders` mewajibkan `payment` pada `DI_AWAL` dan menyimpannya atomik lewat nested `payments.create`; `DI_AKHIR` menolak `payment` (`400 PAYMENT_NOT_ALLOWED`); tanpa `payment` → `400 PAYMENT_REQUIRED`; helper `validasiPembayaran` dipakai bersama `catatPembayaran` | `orders-create.api.test.ts`, `dapur-orders.api.test.ts`, `penanda.api.test.ts` |
| FR-REP-01 | SRS meminta 5 menu terlaris, kode hanya 3 | `slice(0, 5)` di `reports.service.ts`; dokumentasi disesuaikan | `reports.service.test.ts`, `reports.api.test.ts` |
| FR-REP-01/02 | SRS menyebut `/api/reports/daily`, kode hanya `/api/reports/sales` | `/api/reports/daily` menjadi kanal utama; `/api/reports/sales` dipertahankan sebagai alias dengan handler sama; frontend memakai `/api/reports/daily` | `reports.api.test.ts` |
| NFR-08 | Ekspor CSV masih berada di modul inti `core/reports` | Dipindah ke `server/src/features/ekspor-csv/` dan hanya didaftarkan bila `ctx.fitur.eksporCsv` aktif | `reports.api.test.ts`, `reports.service.test.ts` |
| FR-CFG-01 | Loader konfigurasi hanya mengenal `../config/products/<nama>`; batasan C1/C2 belum menjadi aturan data | Loader menerima nama berkas, path relatif, atau absolut; `batasanFitur.ts` memuat `BATASAN_ANTARFITUR` (C1: Bayar di Akhir butuh Nomor Meja, C2: Layar Dapur butuh penanda) dengan pesan yang menyebut ID batasan | `config.test.ts` |
| NFR-09 | Ambang coverage 60% belum ditegakkan | `server/vitest.config.ts` + `@vitest/coverage-v8`, script `test:coverage`, CI diperbarui | Hasil coverage ±88% baris |

## 3. Keputusan Perhitungan Laporan

- **Pesanan yang dihitung:** semua `Order` non-`CANCELLED` yang `createdAt`-nya berada dalam rentang tanggal.
- **Pendapatan:** `Payment.amount` milik pesanan non-`CANCELLED`; `pendapatan = sum(pendapatanPerMetode) = sum(pendapatanPerKanal)`.
- **Rentang tanggal:** `from`/`to` berformat `YYYY-MM-DD` dalam batas hari `Asia/Jakarta`; default keduanya hari ini.
- **Item terlaris:** maksimal **5** menu dengan total `quantity` terbesar dari pesanan non-`CANCELLED` dalam rentang.
- **Ekspor CSV:** satu baris per `OrderItem` dari pesanan non-`CANCELLED`; hanya terdaftar bila `eksporCsv` aktif (di luar itu `404`).

## 4. Ketidaksesuaian yang Masih Terbuka / Catatan

| Hal | Status | Tindak lanjut |
|---|---|---|
| Link live produk dan GitHub About | **Selesai** (28 Des 2026): Mini & Lengkap live di README; GitHub About (Website + Description) sudah diisi owner repo | URL Mini & Lengkap tercantum di README dan GitHub About |
| Verifikasi akun demo di lingkungan publik | **Selesai** (28 Des 2026) | Login 3 peran (`OWNER`/`CASHIER`/`KITCHEN`) dan hak akses 401/403 serta 404 fitur nonaktif terverifikasi di Mini & Lengkap |
| Uji formal NFR-01 (beban), NFR-03 (kegunaan), NFR-04 (responsif perangkat), NFR-11 (gangguan jaringan) | Ditunda/tidak dilakukan (28 Des 2026) | Pertimbangan masa kredit Railway; implementasi ada, pengujian lapangan tidak dijalankan (catatan di `docs/planning/progres.md`) |
| Model pendukung `Outlet`, `DiningTable`, `PointEntry` | Ada di skema, belum punya endpoint | Dinyatakan di SRS bagian 3.5 sebagai disiapkan untuk pengembangan lanjutan |
| Seed otomatis saat startup aplikasi | **Sudah otomatis sejak `b96b9e5`** | `CMD` `server/Dockerfile` menjalankan migrasi + `npm run db:seed` sebelum server (`FR-CFG-03`); pada Docker Compose lokal tetap ada layanan `migrasi` |
| Auto-deploy Railway (NFR-10) | **Belum terverifikasi** | GitHub App Railway sudah dipasang owner repo pada `salmasal04/NotaWarung` (28 Des 2026); Anita akan mengecek koneksi project live di akun Railway-nya pada 29 Des 2026 agar push `main` memicu deploy (lihat `docs/planning/deploy-railway.md` Opsi A) |
| Commit kontribusi Anita | Sudah ada (`b96b9e5`, Dockerfile & startCommand, 27 Des; `1f6f071`, dokumentasi live, 28 Des) | Sudah di-push ke `main`; penyelarasan SRS/arsitektur/diagram ke Railway ada di commit `6d77958` (28 Des 2026) |
| `AGENTS.md` aturan lingkungan | Tetap berlaku | Diperbarui penyebutan database cloud dari Neon ke Railway (28 Des 2026) |

## 5. Keterlacakan Uji

| ID | Berkas uji |
|---|---|
| FR-USR-01, FR-USR-02 | `users.api.test.ts`, `auth-cookie.test.ts` |
| FR-MENU-01, FR-MENU-02 | `menu-orders.api.test.ts` |
| FR-MENU-03 | `kategori.api.test.ts` |
| FR-ORD-01..05 | `orders-create.api.test.ts`, `menu-orders.api.test.ts`, `dapur-orders.api.test.ts` |
| FR-ORD-06..08 | `penanda.api.test.ts` |
| FR-PAY-01..07 | `payments.api.test.ts`, `orders-create.api.test.ts`, `dapur-orders.api.test.ts` |
| FR-KDS-01, FR-KDS-02 | `dapur-orders.api.test.ts` |
| FR-REP-01..03 | `reports.service.test.ts`, `reports.api.test.ts` |
| FR-CFG-01 | `config.test.ts` |
| FR-CFG-02 | `kategori.api.test.ts`, `dapur-orders.api.test.ts`, `reports.api.test.ts` |
| FR-CFG-03 | Seed di `server/prisma/seed.ts` (diuji lewat layanan `migrasi`) |
