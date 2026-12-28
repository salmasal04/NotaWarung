# Riwayat Kontribusi Anggota

Riwayat di bawah diambil dari `git log` repositori publik `https://github.com/salmasal04/NotaWarung`. Per 26 Desember 2026:

## Muhammad Rizqi Insani (`rizkisttc`)

| Commit | Tanggal | Ringkasan |
|---|---|---|
| `6221407` | 2026-12-24 | chore: setup awal NotaWarung dengan docker-compose dan mini.json |
| `83aad36` | 2026-12-24 | Merge remote-tracking branch 'origin/main' |
| `57738a5` | 2026-12-25 | feat(reports): tambah laporan penjualan & ekspor CSV (FR-REP-1, FR-REP-2, FR-REP-3, FR-USR-2, FR-CFG-2) |
| `ca75650` | 2026-12-25 | chore: hentikan pelacakan server/node_modules di indeks Git |
| `8773d59` | 2026-12-25 | feat(orders-reports): sambungkan kasir ke pembayaran & refresh laporan (FR-REP-1, FR-REP-2, FR-REP-3, FR-USR-2) |

## Salma Salsabila (`salmasal04` / `Salma Sal`)

| Commit | Tanggal | Ringkasan |
|---|---|---|
| `2e498af` | 2026-12-16 | first commit |
| `11f89ff` | 2026-12-25 | srs jadi |
| `0374251` | 2026-12-25 | Lanjut fitur |
| `5ddbd81` | 2026-12-25 | Merge pull request #1 from salmasal04/feat/auth-spl-variants |
| `3581f19` | 2026-12-25 | feat: kategori menu, layar dapur, pembatalan pesanan, dan filter status (FR-MENU-03, FR-KDS-01, FR-KDS-02, FR-ORD-03, FR-ORD-05) |
| `5aee4ca` | 2026-12-26 | feat: pembayaran atomik Bayar di Awal, laporan 5 terlaris, modul CSV, loader config robust, 44 uji + coverage 60%, dan revisi SRS/arsitektur/API/planning/penggunaan AI (FR-PAY-05, FR-REP-01, FR-CFG-01, FR-CFG-02, NFR-08, NFR-09) |

## Anita Dewi Permani (`anitajaa1`)

| Commit | Tanggal | Ringkasan |
|---|---|---|
| `9a01ae1` | 2026-12-27 | Simplify npm install commands in Dockerfile |
| `a771bf7` | 2026-12-27 | Update Dockerfile |
| `9862d2f` | 2026-12-27 | Optimize npm install with cache in Dockerfile |
| `b96b9e5` | 2026-12-27 | fix(deploy): sesuaikan Dockerfile & startCommand untuk Railway (NFR-10, FR-CFG-03) — identitas author `Anitt17`, di-push dengan akun kolaborator `anitajaa1` |

Kontribusi 27 Desember 2026 di atas adalah persiapan dan perbaikan Dockerfile agar build multi-stage (server + client) berhasil dan runner menyertakan Prisma CLI + tsx untuk migrasi/seed otomatis (`server/src/app.ts` tidak berubah), ditambah `railway.json` dan panduan `docs/planning/deploy-railway.md`. Pada 28 Desember 2026, Mini dan Lengkap sudah di-deploy serta diverifikasi publik; link live sudah dicantumkan di README, sedangkan GitHub About masih menunggu Salma sebagai owner repo. Commit Anita akan terus dicatat di berkas ini.

## Cara Memeriksa

```bash
git log --pretty=format:"%h | %an <%ae> | %ad | %s" --date=short
git shortlog -sne
```
