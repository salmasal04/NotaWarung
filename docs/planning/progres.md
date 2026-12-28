# Progres NotaWarung

Diperbarui: 28 Desember 2026.

## Ringkasan Status

| Area | Status | Bukti |
|---|---|---|
| Kode server (inti + 3 fitur opsional) | Selesai | `server/src/core/`, `server/src/features/` |
| Kode client (React + Vite) | Selesai | `client/src/`, build `tsc && vite build` lulus |
| Skema Prisma, migrasi, seed | Selesai | `server/prisma/schema.prisma`, `server/prisma/migrations/`, `server/prisma/seed.ts` |
| Tiga konfigurasi produk | Selesai | `config/products/mini.json`, `dapur.json`, `lengkap.json` |
| Uji otomatis | Selesai | 44 uji di 11 berkas, semuanya lulus |
| Coverage | Selesai | Cakupan baris ±88% (ambang 60% di `server/vitest.config.ts`) |
| CI | Selesai | `.github/workflows/ci.yml`: matriks 3 konfigurasi, coverage, type-check & build client |
| SRS PDF + diagram | Selesai | `docs/SRS.pdf`, `docs/diagram-srs/` |
| Arsitektur + diagram | Selesai | `docs/arsitektur/arsitektur.md`, `docs/arsitektur/diagram/*.png` |
| Dokumentasi API | Selesai | `docs/api/README.md`, `docs/api/modul.md` |
| Dokumentasi penggunaan AI | Selesai | `docs/penggunaan-ai/README.md` |
| README + daftar dokumen | Selesai | `README.md` (link live Mini & Lengkap sudah terisi; Dapur opsional belum di-deploy) |
| Dockerfile + `railway.json` siap deploy | Selesai | Container menjalankan migrasi + seed otomatis sejak `b96b9e5`; panduan di `docs/planning/deploy-railway.md` |
| Deployment publik & link live | **Selesai untuk Mini & Lengkap** | Mini: https://app-production-7a9d3848.up.railway.app · Lengkap: https://notawarung-production.up.railway.app (masing-masing 1 web service + PostgreSQL Railway + domain HTTPS). Dapur opsional belum di-deploy; GitHub About masih menunggu owner repo |
| Verifikasi akun demo di lingkungan publik | **Selesai** | 28 Des 2026: login 3 peran (`OWNER`/`CASHIER`/`KITCHEN`) `200`, `403` pada `/api/users` & rekap untuk `CASHIER`/`KITCHEN`, `200` fitur opsional di Lengkap dan `404` di Mini |
| Uji kegunaan/kinerja formal (NFR-01, NFR-03, NFR-04, NFR-11) | **Belum formal** | Implementasi ada; pengujian lapangan belum dilakukan |

## Status Kebutuhan Fungsional

Seluruh 28 kebutuhan fungsional sudah diimplementasikan dan diuji otomatis.

| Kebutuhan | Prioritas | Status | Uji utama |
|---|---|---|---|
| FR-MENU-01, FR-MENU-02 | Must | Selesai | `menu-orders.api.test.ts` |
| FR-MENU-03 | Should | Selesai | `kategori.api.test.ts` |
| FR-ORD-01, FR-ORD-02 | Must | Selesai | `orders-create.api.test.ts` |
| FR-ORD-03..05 | Must/Should | Selesai | `dapur-orders.api.test.ts`, `menu-orders.api.test.ts` |
| FR-ORD-06, FR-ORD-07 | Must | Selesai | `penanda.api.test.ts` |
| FR-ORD-08 | Should | Selesai | `penanda.api.test.ts` |
| FR-PAY-01, FR-PAY-02 | Must | Selesai | `payments.api.test.ts` |
| FR-PAY-03, FR-PAY-04 | Should/Could | Selesai | `payments.api.test.ts` |
| FR-PAY-05 | Must | Selesai | `orders-create.api.test.ts`, `dapur-orders.api.test.ts`, `penanda.api.test.ts` |
| FR-PAY-06 | Must | Selesai | `dapur-orders.api.test.ts`, `payments.api.test.ts` |
| FR-PAY-07 | Should | Selesai | `payments.api.test.ts` + komponen struk |
| FR-KDS-01, FR-KDS-02 | Must | Selesai | `dapur-orders.api.test.ts` |
| FR-REP-01, FR-REP-02 | Must/Should | Selesai | `reports.service.test.ts`, `reports.api.test.ts` |
| FR-REP-03 | Could | Selesai | `reports.api.test.ts`, `reports.service.test.ts` |
| FR-USR-01, FR-USR-02 | Must | Selesai | `users.api.test.ts`, `auth-cookie.test.ts` |
| FR-CFG-01 | Must | Selesai | `config.test.ts` |
| FR-CFG-02 | Must | Selesai | `kategori.api.test.ts`, `dapur-orders.api.test.ts`, `reports.api.test.ts` |
| FR-CFG-03 | Should | Selesai | Seed idempoten di `server/prisma/seed.ts`, dijalankan layanan `migrasi` |

## Status Kebutuhan Non-Fungsional

| ID | Status | Catatan |
|---|---|---|
| NFR-01 (kinerja <1 dtk p95) | Belum diukur formal | Perlu uji beban dengan ±200 pesanan/hari |
| NFR-02 (pembaruan ≤5 dtk) | Terpenuhi lewat desain | Polling 5 detik di daftar pesanan dan layar dapur |
| NFR-03 (kegunaan <60 dtk) | Belum diuji | Perlu uji dengan 3 pengguna di luar kelompok |
| NFR-04 (responsif 360–1280 px) | Perlu cek formal | Layout responsif tersedia; belum ada catatan pengujian perangkat |
| NFR-05 (bcrypt, sesi 12 jam, HTTPS) | Terpenuhi | `bcryptjs`, cookie `httpOnly` 12 jam, dukungan `trust proxy`/HTTPS |
| NFR-06 (401/403 per peran) | Terpenuhi | `requireAuth` + `requireRole`; diuji di beberapa berkas uji API |
| NFR-07 (rupiah bulat, total di server) | Terpenuhi | Total dihitung di service; `unitPrice` disalin |
| NFR-08 (modul fitur terpisah) | Terpenuhi | `features/kategori-menu`, `layar-dapur`, `ekspor-csv` |
| NFR-09 (uji tiap Must, coverage ≥60%) | Terpenuhi | 44 uji, coverage ±88%, ambang di `vitest.config.ts`, CI matriks |
| NFR-10 (deploy otomatis, satu perintah lokal) | Sebagian | Lokal: `docker compose up` & `railway up` berhasil; cloud auto-deploy GitHub belum aktif (`NO_INSTALLATION` — GitHub App Railway perlu dipasang owner repo) |
| NFR-11 (form tidak hilang saat galat jaringan) | Perlu uji formal | Form mempertahankan keranjang saat permintaan gagal; belum diuji dengan pembatasan jaringan |

## Langkah Tersisa Sebelum Pengumpulan

1. ✅ Deploy Mini (`mini.json`) dan Lengkap (`lengkap.json`) selesai dengan PostgreSQL terpisah; migrasi + seed berjalan otomatis saat container mulai (`b96b9e5`).
2. ✅ Verifikasi login akun demo tiap peran dan perbedaan fitur di link publik (`/api/config`, rekap, CSV, layar dapur).
3. ✅ Link live sudah terisi di `README.md`; **GitHub About (Website + Description) masih perlu diisi Salma** sebagai owner repo (`anitajaa1` hanya kolaborator).
4. Perbarui `riwayat-kontribusi.md` (sudah), lalu commit/push perubahan dokumentasi bila disetujui tim; samakan penyebutan hosting di SRS/arsitektur dengan Railway **hanya setelah persetujuan tim** (`AGENTS.md` aturan 2).
5. (Opsional) Pasang GitHub App Railway pada `salmasal04/NotaWarung` untuk mengaktifkan auto-deploy, deploy Dapur, dan jalankan uji kegunaan/kinerja formal (NFR-01/03/04/11).
