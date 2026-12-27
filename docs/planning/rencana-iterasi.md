# Rencana Iterasi NotaWarung

Batas pengumpulan: **8 Januari 2027 pukul 23.59 WIB**. Iterasi dibagi pendek karena waktu pengerjaan terbatas, dengan 8 Januari sebagai cadangan. Setiap iterasi diakhiri dengan build, uji otomatis, dan commit bertanda ID kebutuhan SRS.

| Iterasi | Tanggal | Fokus | Kebutuhan terkait | Keluaran |
|---|---|---|---|---|
| 1 — Persiapan & domain | 24–27 Des 2026 | Repositori, Docker Compose, CI, skema Prisma + migrasi, pemuat/validator konfigurasi, autentikasi & peran, kerangka deploy | FR-CFG-01, FR-CFG-02, FR-CFG-03, FR-USR-01, FR-USR-02, NFR-05, NFR-06, NFR-08, NFR-09 | Satu basis kode dengan tiga konfigurasi, login cookie, CI matriks tiga produk |
| 2 — Menu & pesanan | 28–31 Des 2026 | CRUD menu, status habis, pesanan, item, penanda, kode harian, status, pembatalan, pembayaran dasar | FR-MENU-01, FR-MENU-02, FR-ORD-01..07, FR-PAY-01, FR-PAY-02, FR-PAY-07 | Alur kasir → pesanan → pembayaran → struk berjalan; uji API |
| 3 — Pembayaran & rekap | 1–4 Jan 2027 | Pembayaran atomik Bayar di Awal, aturan Bayar di Akhir, rekap penjualan, seed, rilis produk Mini ke cloud | FR-PAY-05, FR-PAY-06, FR-REP-01, FR-REP-02, FR-CFG-03, NFR-10 | `FR-PAY-05` atomik, laporan 5 menu terlaris, produk Mini live |
| 4 — Fitur variabel & penutupan | 5–8 Jan 2027 | Kategori menu, nomor telepon, QRIS/transfer, layar dapur, tabel terlaris 5, ekspor CSV sebagai fitur terpisah, rilis produk Lengkap/Dapur, dokumentasi, verifikasi link & akun demo | FR-MENU-03, FR-ORD-08, FR-PAY-03, FR-PAY-04, FR-KDS-01, FR-KDS-02, FR-REP-03, NFR-04, NFR-10 | Ketiga varian lolos uji; minimal dua link publik aktif; README, SRS PDF, arsitektur, API, planning, penggunaan AI lengkap |

## Status Per 27 Desember 2026

- Iterasi 1–4 untuk **implementasi kode dan pengujian otomatis** sudah selesai lebih awal: 44 uji lulus, cakupan baris ±88% (ambang 60%), build server dan client berhasil.
- Persiapan deployment: `server/Dockerfile` diperbaiki dan `railway.json` ditambahkan; container sudah diuji lokal menjalankan migrasi + seed otomatis, menyajikan `/api/config` dan frontend. Panduan langkah deploy ada di `deploy-railway.md`.
- Yang masih berjalan: deployment publik (Mini dan Lengkap, opsional Dapur) ke Railway/cloud, pengisian link live di README dan GitHub About, verifikasi akun demo di lingkungan publik, serta penyelarasan penyebutan hosting di SRS/arsitektur. Rincian di `progres.md` dan `pembagian-tugas.md`.
