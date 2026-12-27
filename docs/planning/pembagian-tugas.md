# Pembagian Tugas Anggota

| Anggota | NIM | Peran utama | Tugas |
|---|---|---|---|
| Muhammad Rizqi Insani | 10223062 | Backend & pelaporan | Setup awal repositori/Docker, modul laporan penjualan dan ekspor CSV, integrasi kasir–pembayaran–laporan, pembayaran atomik Bayar di Awal (`FR-PAY-05`), laporan 5 menu terlaris, fitur CSV terpisah, loader konfigurasi robust, uji otomatis dan coverage |
| Anita Dewi Permani | 10223057 | Deployment & verifikasi publik | Menyiapkan Dockerfile untuk deployment (commit `9a01ae1`, `a771bf7`, `9862d2f`); lanjut deploy produk Mini, Lengkap (dan opsional Dapur) ke cloud, menyiapkan basis data PostgreSQL per produk, memverifikasi migrasi/seed otomatis dan akun demo tiap peran di lingkungan publik, mengisi link live di README dan GitHub About (Website + Description), dokumentasi deployment dan commit kontribusi |
| Salma Salsabila | 10223084 | Frontend, SRS & dokumentasi | Inisialisasi proyek dan frontend React, penyusunan SRS PDF, modul kategori menu, layar dapur, pembatalan pesanan, filter status, integrasi UI pesanan/pembayaran/struk, revisi SRS/arsitektur/API/planning/penggunaan AI (commit `5aee4ca`), perbaikan Dockerfile + `railway.json` + panduan deploy, review tampilan dan konfigurasi |

## Koordinasi

- **Branch/PR**: perubahan masuk lewat commit di `main` atau pull request; merge PR tercatat di riwayat Git.
- **Keputusan teknis bersama**: perubahan skema Prisma/migrasi, perubahan SRS/arsitektur/diagram, dan penghapusan berkas memerlukan kesepakatan tim (lihat `AGENTS.md`).
- **Status per 27 Desember 2026**: ketiga anggota sudah memiliki commit di repositori (Rizqi, Salma, dan Anita). Anita sudah menambahkan commit persiapan Dockerfile dan lanjut mengerjakan deployment serta link live. Lihat `riwayat-kontribusi.md`, `progres.md`, dan `deploy-railway.md`.
