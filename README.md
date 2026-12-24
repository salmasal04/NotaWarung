NotaWarung (Software Product Line)

NotaWarung adalah lini produk perangkat lunak untuk mencatat pesanan dan pembayaran di warung makan sederhana. Proyek ini memakai **satu basis kode dan satu repositori**; variasi produk dibedakan lewat berkas konfigurasi JSON di `config/products/` serta variabel lingkungan `PRODUCT_CONFIG`.

## Dokumen Acuan
- SRS: `docs/SRS.pdf` *(menyusul dari tim bila belum tersedia)*
- Arsitektur & diagram: `docs/arsitektur/arsitektur.md` dan `docs/arsitektur/diagram/`
- Aturan kerja AI (OpenCode): `AGENTS.md`

## Struktur Repositori
- `config/products/` — Konfigurasi produk (`mini.json`, `dapur.json`, `lengkap.json`)
- `server/` — Backend TypeScript (Express, Zod, Prisma di `prisma/`, pengujian di `tests/`)
- `client/` — Frontend React + Vite + TypeScript (disajikan lewat server yang sama)
- `docs/` — SRS, arsitektur, rencana (`planning/`), API (`api/`), catatan penggunaan AI (`penggunaan-ai/`)
- `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml` — Kemasan lokal/cloud dan CI

## Variasi Produk
- Mini — Konfigurasi dasar (di-deploy ke cloud)
- Dapur — Tambahan alur/layar dapur (dijalankan lokal)
- Lengkap — Seluruh fitur aktif (di-deploy ke cloud)

## Menjalankan Proyek
- Lokal (Docker): isi variabel lingkungan sesuai kebutuhan, lalu jalankan layanan aplikasi + PostgreSQL lewat `docker-compose.yml`.
- Variabel lingkungan utama: `PRODUCT_CONFIG`, `DATABASE_URL`, `SESSION_SECRET`, `PORT` (jangan taruh rahasia di repo).

## Deployment & Catatan Layanan Gratis
- Web service: Render (paket gratis bisa tidur setelah 15 menit tanpa permintaan; pembukaan pertama bisa lambat).
- Database: Neon PostgreSQL (satu proyek per produk; compute bisa tidur setelah 5 menit tidak aktif).
- Hindari pemantau otomatis yang terus menembak link agar kuota jam layanan tidak habis.

## Link & Akun Demo
- Link Mini: (isi setelah deploy)
- Link Lengkap: (isi setelah deploy)
- Akun demo (Pemilik / Staf): (isi setelah seed siap)

## Tim & Keterlacakan
- Anggota tim: *(isi nama & NIM)*
- Cantumkan ID kebutuhan (misalnya `FR-ORD`, `FR-CFG`, `FR-KDS`) pada uji, catatan perubahan, dan commit.