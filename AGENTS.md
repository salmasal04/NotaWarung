# Aturan Kerja AI (OpenCode) — NotaWarung

Dokumen ini adalah panduan wajib untuk AI saat bekerja di repositori **NotaWarung**. Acuan utama proyek adalah `docs/SRS.pdf` dan `docs/arsitektur/arsitektur.md`.

 1. Prinsip & Variabilitas (SPL)
- Satu basis kode, satu repositori.** Dilarang menyalin folder/proyek menjadi aplikasi terpisah untuk tiap produk.
- Variabilitas produk diatur lewat berkas JSON di `config/products/` (`mini.json`, `dapur.json`, `lengkap.json`) dan dibaca saat startup lewat variabel     lingkungan `PRODUCT_CONFIG`.
- Fitur opsional dipisah ke `server/src/features/` (hanya didaftarkan jika aktif); flag aturan ada di modul inti yang membaca `ctx.fitur`.
- Endpoint milik fitur yang tidak aktif wajib mengembalikan `404`. Frontend menyembunyikan layar berdasarkan `GET /api/config`, tetapi penjagaan utama tetap di server.

 2. Dokumen Acuan & Batasan Perubahan
- **Jangan ubah** `docs/SRS.pdf` dan `docs/arsitektur/arsitektur.md` (beserta seluruh isi `docs/arsitektur/diagram/`) tanpa persetujuan eksplisit tim.
- Jika ada perbedaan antara kode dan SRS, ikuti SRS dan catat perubahannya di dokumentasi/issue.

 3. Struktur & Teknologi
- **Backend:** Node.js 22 LTS, Express, TypeScript, Zod, Prisma (`server/prisma/`), uji Vitest & Supertest (`server/tests/`).
- **Frontend:** React + Vite + TypeScript (`client/src/`), disajikan oleh server Express yang sama (satu layanan per produk, tanpa CORS rumit).
- **Database:** PostgreSQL (Railway di cloud, Docker Compose di lokal). Prisma adalah satu-satunya pintu akses data.
- **Lapisan modul server:** `route` -> `service` -> akses data (Prisma). Aturan bisnis dan perhitungan total hanya boleh di `service` (uang disimpan sebagai bilangan bulat rupiah).

 4. Aturan Validasi & Keamanan
- Validasi semua input request dan berkas konfigurasi produk dengan Zod.
- Batasan antarfitur diletakkan sebagai aturan di `server/src/config/`, bukan di dalam logika bisnis.
- Password di-hash dengan bcrypt; sesi pakai cookie `httpOnly` (12 jam).
- Periksa peran (`Pemilik` vs `Staf`) di setiap endpoint.
- Jangan pernah menulis kredensial, `DATABASE_URL`, atau `SESSION_SECRET` ke repositori.

 5. Keterlacakan & Git
- Cantumkan ID kebutuhan (misalnya `FR-ORD`, `FR-CFG`, `FR-KDS`) pada uji otomatis, catatan perubahan, dan pesan commit/PR.
- Setiap kebutuhan berprioritas `Must` harus punya minimal satu uji otomatis.

 6. Mode Aman (Wajib Konfirmasi)
- Sebelum menghapus file, mengubah `server/prisma/schema.prisma`, membuat migrasi, atau merombak banyak berkas sekaligus, jelaskan rencana singkat dulu dan tunggu konfirmasi.
```[cite: 1]

