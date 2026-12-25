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
| Batch 26 Des 2026 | 2026-12-26 | feat: pembayaran atomik Bayar di Awal, 5 menu terlaris, fitur CSV terpisah, loader config robust, 44 uji + coverage 60%, penyelarasan SRS/arsitektur/API/planning/penggunaan AI (FR-PAY-05, FR-REP-01, FR-CFG-01, FR-CFG-02, NFR-08, NFR-09) |

## Salma Salsabila (`salmasal04` / `Salma Sal`)

| Commit | Tanggal | Ringkasan |
|---|---|---|
| `2e498af` | 2026-12-16 | first commit |
| `11f89ff` | 2026-12-25 | srs jadi |
| `0374251` | 2026-12-25 | Lanjut fitur |
| `5ddbd81` | 2026-12-25 | Merge pull request #1 from salmasal04/feat/auth-spl-variants |
| `3581f19` | 2026-12-25 | feat: kategori menu, layar dapur, pembatalan pesanan, dan filter status (FR-MENU-03, FR-KDS-01, FR-KDS-02, FR-ORD-03, FR-ORD-05) |

## Anita Dewi Permani (`10223057`)

Belum ada commit atas nama Anita di repositori per 26 Desember 2026. Kontribusi yang direncanakan dan sedang berjalan: deployment produk Mini, Lengkap (dan opsional Dapur) ke cloud, penyiapan basis data Neon, verifikasi akun demo publik, pengisian link live di README dan GitHub About, serta commit dokumentasi deployment. Commit Anita akan ditambahkan melalui akun GitHub-nya sendiri (atau dengan atribusi penulis yang sesuai) dan dicatat di berkas ini.

## Cara Memeriksa

```bash
git log --pretty=format:"%h | %an <%ae> | %ad | %s" --date=short
git shortlog -sne
```
