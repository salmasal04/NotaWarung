# Dokumentasi Penggunaan AI — NotaWarung

Dokumen ini menjelaskan bagaimana kelompok NotaWarung memakai AI Agent dalam menyusun SRS, merancang, mengimplementasikan, menguji, dan menyelaraskan dokumentasi proyek.

## 1. Model yang Digunakan (Nama dan Versi)

| Komponen | Keterangan |
|---|---|
| Model AI | **DeepSeek V4.1 Flash 1214 Free** (ID model: `deepseek-v4.1-flash-free`, penyedia `opencode`) |
| Harness / tools | **OpenCode** (agen coding berbasis terminal/desktop): tool baca/tulis/edit berkas, pencarian kode (`grep`/`glob`), eksekusi perintah shell (Docker Compose, Vitest, npm, Chrome headless), serta web search/fetch |
| Lingkungan kerja | Repositori lokal `C:\Users\salma\Music\NotaWarung`, Windows + PowerShell, Docker Desktop (PostgreSQL 16, container build/test), Node.js 22 LTS |
| Peran AI | Asisten analisis kebutuhan, perancangan, penulisan kode, penulisan uji otomatis, dan penyusunan dokumen |
| Peran manusia | Menentukan arah, memberi konteks domain, meninjau perubahan, memverifikasi hasil uji, dan memutuskan perubahan skema/dokumen |

## 2. Alat dan Alur Kerja

1. **Sumber kebenaran**: AI membaca `AGENTS.md`, `docs/SRS.pdf` / Markdown SRS, `docs/arsitektur/arsitektur.md`, `config/products/*.json`, dan `server/prisma/schema.prisma` sebelum mengubah kode.
2. **Analisis kesenjangan**: AI membandingkan SRS dengan kode (custom domain, endpoint, field JSON, peran, status, aturan pembayaran, laporan) lalu menyusun daftar ketidaksesuaian dan rencana perbaikan.
3. **Implementasi bertahap**: perubahan kode dilakukan per batch, diikuti pembaruan uji otomatis bertanda ID kebutuhan.
4. **Verifikasi**: tes dijalankan di dalam Docker (`docker compose build migrasi`, `docker compose run --rm --no-deps migrasi npm run test:coverage`), build client (`npm run build`), dan pemeriksaan PDF/diagram dengan Chrome headless.
5. **Dokumentasi**: SRS, arsitektur, README, `docs/api`, `docs/planning`, dan `docs/penggunaan-ai` diperbarui bersamaan agar konsisten dengan kode.
6. **Kontrol manusia**: perubahan `schema.prisma`/migrasi dan penghapusan berkas tidak dilakukan tanpa konfirmasi tim; kredensial tidak pernah ditulis ke repositori.

## 3. Prompt Utama (Teks Utuh)

Berikut prompt utama yang dipakai selama pengerjaan batch revisi SRS, perbaikan kode, dan dokumentasi (disalin dari sesi OpenCode).

### Prompt 1 — Analisis kesenjangan SRS vs kode

```text
Baca AGENTS.md, docs/SRS_NotaWarung.md.txt (dan docs/SRS_NotaWarung.pdf jika perlu),
docs/arsitektur/arsitektur.md, config/products/*.json, dan kode di server/src serta client/src.

Tugas:
1. Buat daftar ketidaksesuaian antara SRS dan implementasi (role, status, domain, endpoint,
   field JSON, aturan pembayaran, laporan, ekspor CSV, konfigurasi, NFR).
2. Untuk setiap temuan, usulkan perbaikan mana yang harus diubah di kode dan mana yang
   cukup diselaraskan di SRS/dokumen. Jangan mengubah schema.prisma atau migrasi tanpa
   persetujuan eksplisit, dan jangan mengubah docs/SRS_NotaWarung.pdf lama.
3. Tandai prioritas berdasarkan ID kebutuhan SRS dan jelaskan dampaknya ke uji otomatis.
```

### Prompt 2 — Implementasi FR-PAY-05, FR-REP-01, NFR-08, FR-CFG-01

```text
Tolong selesaikan ketidaksesuaian berikut tanpa mengubah schema.prisma/migrasi:

1. FR-PAY-05: pada produk Bayar di Awal (DI_AWAL), POST /api/orders wajib menerima objek
   payment { method, cashReceived?, senderName? }; server menghitung amount = total dan
   menyimpan pesanan beserta payment secara atomik (nested payments.create). Tanpa payment
   tolak 400 PAYMENT_REQUIRED; pada DI_AKHIR yang menyertakan payment tolak 400
   PAYMENT_NOT_ALLOWED. Pakai validasi pembayaran yang sama dengan catatPembayaran.
2. FR-REP-01: ubah item terlaris laporan dari 3 menjadi 5 menu.
3. Endpoint laporan: jadikan GET /api/reports/daily sebagai kanal utama sesuai SRS dan
   pertahankan GET /api/reports/sales sebagai alias dengan handler yang sama.
4. NFR-08: pindahkan ekspor CSV ke server/src/features/ekspor-csv/ dan daftarkan hanya bila
   ctx.fitur.eksporCsv aktif; hapus rute CSV dari core/reports.
5. FR-CFG-01: perbaiki loader PRODUCT_CONFIG agar menerima nama file, path relatif, atau
   path absolut; jadikan batasan C1 (Bayar di Akhir butuh Nomor Meja) dan C2 (Layar Dapur
   butuh penanda) sebagai aturan data di server/src/config/batasanFitur.ts.
6. Perbarui semua uji yang terdampak dan tambahkan uji bertanda FR-PAY-05, FR-ORD-01,
   FR-ORD-02, FR-CFG-01. Tambahkan ambang coverage baris minimal 60% dan sesuaikan CI.

Setelah selesai, jalankan build dan seluruh tes di Docker sampai hijau, lalu laporkan hasilnya.
```

### Prompt 3 — Penyelarasan dokumentasi dan PDF

```text
Perbarui dokumentasi agar konsisten dengan implementasi terbaru:
- Sinkronkan docs/SRS_NotaWarung.md.txt (role OWNER/CASHIER/KITCHEN, status
  NEW/PREPARING/READY/COMPLETED/CANCELLED, kode pesanan A-001, Prisma, FR-PAY-05,
  FR-REP-01 lima menu terlaris, FR-CFG-03 seed, matriks status Selesai) lalu hasilkan
  docs/SRS.pdf dari Markdown via HTML + Chrome headless dengan dua diagram SVG baru.
  Jangan hapus/mengubah docs/SRS_NotaWarung.pdf lama.
- Perbarui docs/arsitektur/arsitektur.md dan diagram .mmd/.png (komponen, konfigurasi,
  data, deployment).
- Lengkapi docs/api, docs/planning (rencana iterasi, pembagian tugas, progres, riwayat
  kontribusi), catatan-ketidaksesuaian, dan README (nama/NIM, akun demo, cara menjalankan,
  cara mengganti konfigurasi, daftar isi docs, catatan link live yang masih menunggu deploy).
- Jangan mengarang URL live; biarkan placeholder sampai Anita selesai deployment.
```

## 4. Bagian yang Dihasilkan AI dan Verifikasi/Revisi Kelompok

| Area | Dihasilkan AI | Diverifikasi / Direvisi oleh kelompok |
|---|---|---|
| SRS versi 1.1 (`docs/SRS_NotaWarung.md.txt`, `docs/SRS.pdf`) | Draf penyelarasan istilah, tabel, Gherkin, matriks keterlacakan, contoh JSON, tata letak PDF | Anggota meninjau kesesuaian dengan domain Tugas 1, memutuskan tidak mengubah skema Prisma, menyetujui perubahan SRS/arsitektur/diagram |
| SRS versi 1.2 (`docs/SRS_NotaWarung.md.txt`, `docs/SRS.pdf`) | Penyelarasan hosting SRS, arsitektur, dan diagram dari Render + Neon ke Railway (NFR-10) | Disetujui tim; kebutuhan fungsional/nonfungsional tidak diubah |
| Diagram SRS (`docs/diagram-srs/*.svg`) | Gambar SVG model domain dan model fitur | Diperiksa kesesuaian relasi/atribut dengan `schema.prisma` |
| Diagram arsitektur (`docs/arsitektur/diagram/*.mmd`, `*.png`) | Sumber Mermaid dan render PNG via mermaid-cli + Chrome | Diperiksa kesesuaian dengan struktur folder dan alur nyata |
| Implementasi `FR-PAY-05` (`orders.service.ts`, `payments.service.ts`) | Kode validasi bersama, nested payment atomik, pesan galat baru | Diuji dengan `orders-create.api.test.ts`; dicek tidak ada perubahan skema; alur UI disesuaikan |
| Implementasi laporan (`reports.service.ts`, `reports.routes.ts`) | Batas 5 item, alias `/api/reports/daily`, pemindahan CSV | Diuji `reports.service.test.ts` dan `reports.api.test.ts` |
| Loader konfigurasi & `batasanFitur.ts` | Pencarian kandidat path, aturan C1/C2 sebagai data | Diuji `config.test.ts`; konfigurasi resmi lolos |
| Uji otomatis & coverage | Uji baru dan konfigurasi `vitest.config.ts` | Dijalankan di Docker; 44 uji lulus, coverage ±88% |
| README, `docs/api`, `docs/planning`, `docs/penggunaan-ai` | Draf isi dan struktur | Tim meninjau fakta (nama/NIM, akun demo, status link live, riwayat commit) |
| Deployment, link live, GitHub About | Tidak dikerjakan AI | Dikerjakan Anita secara manual di Railway/GitHub |

Contoh revisi manusia/keputusan tim terhadap usulan AI:

- AI mengusulkan penyelarasan role/status; tim memutuskan **tidak mengubah skema Prisma** dan menyelaraskan SRS agar sesuai kode yang sudah berjalan.
- Tim memutuskan mempertahankan `/api/reports/sales` sebagai alias agar kompatibel dengan uji dan klien lama, meskipun SRS menyebut `/api/reports/daily`.
- Tim meminta agar URL live tidak dikarang; README memakai placeholder sampai deployment selesai.
- Tim menetapkan aturan bahwa `photoUrl` halaman berbagi (mis. `share.google`) ditolak dan data menu di basis data lokal tidak dihapus tanpa izin.

## 5. Refleksi Kelompok

**Kelebihan AI:**

- Mempercepat penyusunan draf SRS dan dokumentasi teknis yang konsisten serta terlacak ke ID kebutuhan.
- Membantu menemukan ketidaksesuaian kecil antara SRS, kode, uji, dan konfigurasi (mis. jumlah item terlaris, endpoint laporan, lokasi modul CSV, bentuk respons galat).
- Efisien menulis uji otomatis, menjalankan perintah build/test berulang, dan menelusuri kode lintas berkas.
- Kemampuan membuat diagram (SVG/Mermaid) dan merender PDF mempercepat pembaruan dokumen.

**Keterbatasan AI:**

- AI dapat “menghaluskan” atau mengarang klaim yang belum diverifikasi (mis. status fitur, URL, perilaku kode) jika tidak dicek ke sumber sebenarnya; verifikasi manusia dan eksekusi tes tetap wajib.
- AI cenderung mengusulkan perubahan menyeluruh (termasuk skema) padahal keputusan seperti itu perlu persetujuan tim dan pertimbangan migrasi data.
- Kualitas keluaran sangat bergantung pada konteks yang diberikan; tanpa `AGENTS.md` dan pembacaan kode aktual, AI bisa menyimpang dari aturan proyek.
- AI tidak dapat melakukan deployment, verifikasi akun di lingkungan publik, atau mengisi GitHub About tanpa akses/kredensial yang diberikan; pekerjaan lapangan dan keputusan akhir tetap dilakukan anggota kelompok.
- Perubahan besar sebaiknya dipecah per batch dan selalu ditutup dengan uji otomatis, build, dan peninjauan manusia.
