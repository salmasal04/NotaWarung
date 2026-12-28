# Panduan Deploy ke Railway

Panduan langkah demi langkah untuk tim NotaWarung. Target minimal: **dua produk publik** (Mini dan Lengkap) dengan basis data terpisah. Produk Dapur boleh ditambahkan sebagai produk ketiga.

> **Status aktual 28 Desember 2026:** Mini (`mini.json`) live di https://app-production-7a9d3848.up.railway.app dan Lengkap (`lengkap.json`) live di https://notawarung-production.up.railway.app, masing-masing dengan PostgreSQL Railway sendiri. GitHub App Railway sudah dipasang owner repo di `salmasal04/NotaWarung`; project live di akun Railway Anita masih perlu dihubungkan/diverifikasi agar push `main` memicu deploy otomatis. Sampai itu terverifikasi, pembaruan dilakukan lewat `railway up` atau redeploy manual.

## 0. Akses Repositori dan Siapa yang Bisa Deploy

Repositori `salmasal04/NotaWarung` adalah repositori akun pribadi GitHub. Pada akun pribadi, GitHub hanya mengenal dua peran: **Owner** (`salmasal04`) dan **Collaborator** (akses tulis/`Write`, bukan Admin). Jadi Anita tidak bisa dijadikan Admin di repositori ini.

Anita tetap bisa menjadi pihak yang men-deploy lewat salah satu dari dua cara berikut:

### Opsi A — GitHub App + kolaborator (autodeploy)

1. Salma menambahkan Anita (`anitajaa1`) sebagai collaborator: `Settings → Collaborators → Add people → anitajaa1`.
2. Salma sebagai owner memasang GitHub App Railway di repositori ini satu kali: buka `https://github.com/apps/railway-app/installations/new` → pilih akun `salmasal04` → **Only select repositories** → centang `salmasal04/NotaWarung` → Install/Authorize.
3. Anita login ke [railway.com](https://railway.com) dengan akun GitHub-nya sendiri dan menghubungkan GitHub di Railway.
4. Anita membuat project dan memilih repositori `salmasal04/NotaWarung`.

> **Penting (kasus yang sering terjadi):** memasang GitHub App Railway di akun GitHub pribadi Anita (halaman `github.com/settings/installations/...`, pilihan *All repositories*) **tidak** membuat repo milik Salma muncul. Instalasi pada akun pribadi hanya mencakup repositori milik akun itu sendiri, bukan repo orang lain tempat ia menjadi collaborator. Instalasi untuk `NotaWarung` harus dilakukan Salma sebagai owner (langkah 2). Jika setelah itu repo tetap tidak muncul di daftar Railway Anita, hentikan percobaan koneksi GitHub dan langsung gunakan Opsi B — Opsi B tidak memerlukan koneksi GitHub sama sekali.

### Opsi B — Railway CLI dari komputer Anita (paling pasti)

Cara ini tidak bergantung pada daftar repo di dashboard GitHub/Railway; kode diunggah langsung dari checkout lokal Anita. Di PowerShell Windows:

```powershell
# 1) clone repositori publik ke folder khusus produk Mini
cd $HOME\Documents
git clone https://github.com/salmasal04/NotaWarung.git notawarung-mini
cd notawarung-mini

# 2) install & login Railway CLI dengan akun Railway milik Anita
npm install -g @railway/cli
railway login

# 3) buat project + database + service aplikasi
railway init --name notawarung-mini
railway add --database postgres
railway add --service app

# 4) buka dashboard untuk mengisi Variables service "app"
railway open
```

Di dashboard yang terbuka: pilih service `app` → **Variables** → isi `DATABASE_URL` sebagai referensi ke `Postgres.DATABASE_URL` (atau nama service PostgreSQL yang dibuat), `SESSION_SECRET` acak ≥16 karakter, `PRODUCT_CONFIG=mini.json`, `NODE_ENV=production`, `PORT=3000`, `TRUST_PROXY=1`.

```powershell
# 5) deploy dari root repo (railway.json menunjuk server/Dockerfile)
railway up

# 6) buat domain publik (port 3000)
railway domain
```

Untuk produk Lengkap: clone ke folder terpisah (`notawarung-lengkap`), lalu ulangi dengan `railway init --name notawarung-lengkap`, PostgreSQL baru, `SESSION_SECRET` baru, dan `PRODUCT_CONFIG=lengkap.json`. Jika ada perubahan kode, cukup `git pull` lalu `railway up` lagi dari root repo (atau hubungkan GitHub App pada Opsi A untuk autodeploy).

### Opsi C — Salma yang deploy (alternatif tercepat)

Salma login Railway dengan akun GitHub `salmasal04`, lalu mengikuti langkah di bawah. Ini tidak mengubah aturan proyek, hanya pelaksana deployment.

> Ketiga opsi menghasilkan repositori dan basis kode yang sama. Yang dilaporkan di README/riwayat kontribusi adalah kontribusi nyata masing-masing anggota.

## 1. Prasyarat

- Repositori `https://github.com/salmasal04/NotaWarung` sudah berisi `railway.json` dan `server/Dockerfile` terbaru (container menjalankan migrasi + seed otomatis sebelum server mulai).
- Akun Railway (login dengan GitHub) dan project Railway untuk produk tersebut.
- Tidak perlu menaruh `.env` atau kredensial di repositori; semua rahasia diisi di dashboard Railway.

## 2. Deploy Produk Mini

1. Buka [railway.com](https://railway.com) → login dengan GitHub.
2. **New Project** → **Deploy from GitHub repo** → pilih `salmasal04/NotaWarung` (atau `railway init` + `railway up` sesuai Opsi B).
   - Jika repo tidak muncul di daftar Anita: Salma perlu memasang GitHub App Railway untuk repo ini (Opsi A langkah 2), atau gunakan Opsi B.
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
   - migrasi Prisma diterapkan,
   - `[NotaWarung] Seed selesai: akun demo, menu, meja, dan data contoh siap.`,
   - `[NotaWarung] NotaWarung Mini berjalan di port 3000`.
8. Uji cepat:
   - `https://<domain-mini>/api/config` → `"produk":"NotaWarung Mini"`, `"eksporCsv":false`, `"kategoriMenu":false`.
   - `https://<domain-mini>/` → halaman login tampil.
   - Login `pemilik@notawarung.test` / `Pemilik123!`, buka rekap penjualan, pastikan `/api/reports/orders.csv` → 404 (fitur CSV tidak aktif).
   - Login `kasir@notawarung.test` / `Kasir123!`, buat pesanan tunai (Bayar di Akhir).

## 3. Deploy Produk Lengkap

Buat **project terpisah** (disarankan) agar basis data dan environment tidak tercampur:

1. **New Project** → **Deploy from GitHub repo** → pilih repo yang sama (atau Opsi B `railway init` + `railway up` di project baru).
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
2. Perbarui `docs/planning/progres.md` dan `docs/planning/riwayat-kontribusi.md`.
3. Penyelarasan hosting ke Railway sudah dilakukan (28 Desember 2026): `docs/SRS_NotaWarung.md.txt` → `docs/SRS.pdf`, `docs/arsitektur/arsitektur.md`, dan diagram deployment (`docs/arsitektur/diagram/deployment.mmd` → `deployment.png`).
4. Commit dan push perubahan dokumentasi.

## 7. Troubleshooting

| Gejala | Penyebab / Solusi |
|---|---|
| Repo tidak muncul di Railway untuk Anita | Bisa jadi Railway App terpasang di akun GitHub Anita (hanya mencakup repo milik Anita), bukan di akun Salma; atau keterbatasan integrasi repo akun pribadi. Solusi pasti: pakai Opsi B (Railway CLI `railway up`), yang tidak memerlukan koneksi GitHub. |
| Ingin Anita punya akses penuh tanpa ketergantungan Salma | Buat GitHub Organization gratis, transfer repo ke organisasi, lalu jadikan Anita owner organisasi. Konsekuensi: URL repo berubah (URL lama diarahkan GitHub) dan link di README/SRS harus diperbarui. |
| Build gagal `COPY server/... not found` | Root Directory/Railway build context bukan root repo; kosongkan Root Directory dan set Dockerfile Path `server/Dockerfile`. |
| Container berhenti: `DATABASE_URL wajib diisi` | Variable `DATABASE_URL` belum diisi/direferensikan ke PostgreSQL. |
| Container berhenti: `SESSION_SECRET wajib diisi (minimal 16 karakter)` | Tambahkan `SESSION_SECRET` minimal 16 karakter. |
| Build npm gagal karena jaringan | Dockerfile sudah memakai retry/timeout; klik **Redeploy** atau ulangi `railway up`. |
| Login 401 `AUTH_INVALID` | Seed belum jalan atau basis data bukan milik layanan ini; cek log `db:seed` dan pastikan `DATABASE_URL` benar. |
| Link terbuka lama | Paket gratis dapat menidurkan layanan (5–10 menit tanpa aktivitas keluar); tunggu beberapa saat lalu muat ulang. |
| Railway meminta verifikasi/pembayaran dan tidak bisa dipakai | Alternatif: layanan cloud lain yang mendukung Docker (Dockerfile `server/Dockerfile`, root repo) dan PostgreSQL terkelola; sesuaikan dokumentasi hosting. |
