# Panduan Deploy ke Railway

Panduan langkah demi langkah untuk tim NotaWarung. Target minimal: **dua produk publik** (Mini dan Lengkap) dengan basis data terpisah. Produk Dapur boleh ditambahkan sebagai produk ketiga.

> Catatan akses: repositori dimiliki akun GitHub `salmasal04`. Railway hanya menampilkan repositori yang dapat diakses akun GitHub yang login (umumnya butuh izin admin pada repositori). Karena itu ada dua opsi:
> 1. **Salma men-deploy sendiri** dari akun Railway-nya (paling cepat), atau
> 2. Salma menambahkan Anita (`anitajaa1`) sebagai kolaborator di GitHub: `Settings → Collaborators → Add people → anitajaa1`, lalu beri akses repositori ke GitHub App Railway. Jika Railway tetap tidak menampilkan repo, beri peran Admin atau deploy dari akun Salma.

## 1. Prasyarat

- Repositori `https://github.com/salmasal04/NotaWarung` sudah berisi `railway.json` dan `server/Dockerfile` terbaru (container menjalankan migrasi + seed otomatis sebelum server mulai).
- Akun Railway (login dengan GitHub) dan sudah terhubung ke repositori.
- Tidak perlu menaruh `.env` atau kredensial di repositori; semua rahasia diisi di dashboard Railway.

## 2. Deploy Produk Mini

1. Buka [railway.com](https://railway.com) → login dengan GitHub.
2. **New Project** → **Deploy from GitHub repo** → pilih `salmasal04/NotaWarung`.
   - Jika repo tidak muncul: atur akses GitHub App Railway (`GitHub Settings → Applications → Railway → Configure → Repository access`) atau tambahkan Anita sebagai kolaborator/admin.
3. Setelah service dibuat, buka **Settings → Build**:
   - Builder: `Dockerfile` (terdeteksi dari `railway.json`).
   - Dockerfile Path: `server/Dockerfile`.
   - Root Directory: kosongkan / root repositori (build context harus root karena Dockerfile menyalin `server/`, `client/`, dan `config/`).
4. Tambahkan database: di halaman project → **Create / Add → Database → PostgreSQL**. Beri nama service `Postgres`.
5. Buka service aplikasi → **Variables**, isi:

| Variable | Nilai |
|---|---|
| `DATABASE_URL` | referensi ke `Postgres.DATABASE_URL` (klik *Add Reference* → Postgres → `DATABASE_URL`) |
| `SESSION_SECRET` | teks acak minimal 16 karakter, buat baru untuk produk ini |
| `PRODUCT_CONFIG` | `mini.json` |
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `TRUST_PROXY` | `1` (opsional, default sudah 1) |

6. **Settings → Networking → Public Networking → Generate Domain**. Buka port/target `3000` bila diminta. Salin URL publik, misalnya `https://notawarung-mini-production.up.railway.app`.
7. Buka **Deployments → View Logs** untuk memastikan urutan ini terjadi:
   - `Prisma migrations ... No pending migrations` / migrasi diterapkan,
   - `[NotaWarung] Seed selesai: akun demo, menu, meja, dan data contoh siap.`,
   - `[NotaWarung] NotaWarung Mini berjalan di port 3000`.
8. Uji cepat:
   - `https://<domain-mini>/api/config` → `"produk":"NotaWarung Mini"`, `"eksporCsv":false`, `"kategoriMenu":false`.
   - `https://<domain-mini>/` → halaman login tampil.
   - Login `pemilik@notawarung.test` / `Pemilik123!`, buka rekap penjualan, pastikan `/api/reports/orders.csv` → 404 (fitur CSV tidak aktif).
   - Login `kasir@notawarung.test` / `Kasir123!`, buat pesanan tunai (Bayar di Akhir).

## 3. Deploy Produk Lengkap

Buat **project terpisah** (disarankan) agar basis data dan environment tidak tercampur:

1. **New Project** → **Deploy from GitHub repo** → pilih repo yang sama.
2. Settings Build: Dockerfile Path `server/Dockerfile`, root kosong.
3. Tambahkan **PostgreSQL** baru di project tersebut.
4. Variables: `DATABASE_URL` = referensi `Postgres.DATABASE_URL`, `SESSION_SECRET` acak baru (berbeda dari Mini), `PRODUCT_CONFIG=lengkap.json`, `NODE_ENV=production`, `PORT=3000`, `TRUST_PROXY=1`.
5. Generate domain di Networking (port 3000).
6. Uji:
   - `https://<domain-lengkap>/api/config` → `"produk":"NotaWarung Lengkap"`, `"kategoriMenu":true`, `"layarDapur":true`, `"eksporCsv":true`, `"waktuBayar":"DI_AKHIR"`.
   - Login `pemilik@notawarung.test`, buka Rekap → tombol ekspor CSV (`/api/reports/orders.csv`) mengembalikan 200.
   - Login `dapur@notawarung.test` / `Dapur123!` → tab Layar Dapur tampil.

## 4. (Opsional) Deploy Produk Dapur

Ulangi langkah project terpisah dengan `PRODUCT_CONFIG=dapur.json`, `SESSION_SECRET` baru, dan PostgreSQL sendiri. Produk ini memakai Bayar di Awal; uji membuat pesanan dengan pembayaran.

## 5. Verifikasi Setelah Deploy

- Semua akun demo bisa login di link publik: `pemilik@notawarung.test` / `Pemilik123!`, `kasir@notawarung.test` / `Kasir123!`, `dapur@notawarung.test` / `Dapur123!`.
- Perbedaan fitur Mini vs Lengkap terlihat (kategori menu, layar dapur, ekspor CSV, dan metode bayar).
- Perintah curl cepat (ganti URL):

```bash
curl -s https://<domain-mini>/api/config
curl -s https://<domain-lengkap>/api/config
curl -i -c cookie.txt -X POST https://<domain-lengkap>/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"pemilik@notawarung.test","password":"Pemilik123!"}'
curl -i -b cookie.txt "https://<domain-lengkap>/api/reports/daily?from=2026-12-25&to=2026-12-27"
```

## 6. Setelah Link Publik Tersedia

1. Isi link live di `README.md` (bagian **Produk dan Konfigurasi**, beserta nama konfigurasi `mini.json` / `lengkap.json` / `dapur.json`) dan di **GitHub About**:
   - Kolom **Website**: URL produk Mini (atau produk pertama yang live).
   - Kolom **Description**: sebutkan nama produk + URL semua produk live, mis. `Mini (mini.json): https://... | Lengkap (lengkap.json): https://...`.
2. Perbarui `docs/planning/progres.md` (status deployment selesai) dan `docs/planning/riwayat-kontribusi.md`.
3. Jika platform final adalah Railway, samakan penyebutan hosting di `docs/SRS_NotaWarung.md.txt` → regenerasi `docs/SRS.pdf`, `docs/arsitektur/arsitektur.md`, dan diagram deployment (`docs/arsitektur/diagram/deployment.mmd` → render PNG).
4. Commit dan push perubahan dokumentasi.

## 7. Troubleshooting

| Gejala | Penyebab / Solusi |
|---|---|
| Repo tidak muncul di Railway | Akun GitHub belum diberi akses ke repo/app Railway; tambahkan kolaborator admin atau deploy dari akun pemilik repo (`salmasal04`). |
| Build gagal `COPY server/... not found` | Root Directory/Railway build context bukan root repo; kosongkan Root Directory dan set Dockerfile Path `server/Dockerfile`. |
| Container berhenti: `DATABASE_URL wajib diisi` | Variable `DATABASE_URL` belum diisi/direferensikan ke PostgreSQL. |
| Container berhenti: `SESSION_SECRET wajib diisi (minimal 16 karakter)` | Tambahkan `SESSION_SECRET` minimal 16 karakter. |
| Build npm gagal karena jaringan | Dockerfile sudah memakai retry/timeout; klik **Redeploy**. |
| Login 401 `AUTH_INVALID` | Seed belum jalan atau basis data bukan milik layanan ini; cek log `db:seed` dan pastikan `DATABASE_URL` benar. |
| Link terbuka lama | Paket gratis dapat menidurkan layanan; tunggu ±1 menit lalu muat ulang. |
| Railway meminta verifikasi/pembayaran dan tidak bisa dipakai | Alternatif: Render Web Service (Dockerfile `server/Dockerfile`, root repo) + PostgreSQL Neon, atau layanan cloud lain yang mendukung Docker; sesuaikan dokumentasi hosting. |
