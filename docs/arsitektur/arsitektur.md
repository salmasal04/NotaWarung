# Dokumen Arsitektur NotaWarung

NotaWarung adalah lini produk perangkat lunak untuk mencatat pesanan dan pembayaran di warung makan sederhana. Satu basis kode menghasilkan beberapa produk, dan setiap produk dibedakan oleh satu berkas konfigurasi. Dokumen ini menjelaskan susunan sistemnya, teknologi yang dipakai, cara variabilitas diwujudkan, dan cara produk di-deploy ke cloud.

Dokumen ini melengkapi SRS (`docs/SRS.pdf`). SRS menjelaskan apa yang harus dilakukan sistem, sedangkan dokumen ini menjelaskan bagaimana sistem disusun untuk melakukannya.

## 1. Prinsip arsitektur

Arsitektur sengaja dibuat sederhana karena tim kecil dan waktu pengerjaan terbatas. Lima prinsip berikut menjadi pegangan setiap keputusan.

1. **Satu basis kode, satu repositori.** Produk tidak boleh dibuat dengan menyalin kode.
2. **Monolit modular.** Seluruh sisi server berjalan sebagai satu aplikasi yang dibagi menjadi modul. Tidak ada layanan mikro.
3. **Fitur dipilih lewat konfigurasi.** Berkas JSON menentukan fitur apa yang aktif. Mengganti produk cukup dengan mengganti berkas itu.
4. **Satu produk, satu layanan web, satu basis data.** Setiap produk punya link sendiri dan datanya terpisah dari produk lain.
5. **Pakai teknologi yang umum.** Satu bahasa (TypeScript) di frontend dan backend, supaya mudah dipelajari dan diperbaiki bersama.

## 2. Gambaran arsitektur

![Diagram komponen NotaWarung](diagram/komponen.png)

*Gambar 1. Komponen NotaWarung*

Staf membuka aplikasi di browser. Frontend meminta `GET /api/config` untuk mengetahui fitur apa yang aktif, lalu hanya menampilkan layar milik fitur itu. Semua data lewat REST API berformat JSON. Server membaca berkas konfigurasi saat dijalankan, memeriksanya, lalu mendaftarkan modul yang dibutuhkan.

### 2.1 Komponen

| Komponen | Tanggung jawab | Selalu ada? |
|---|---|---|
| Frontend (React) | Menampilkan layar untuk staf dan pemilik, membaca `/api/config` untuk menentukan layar yang muncul | Ya |
| Pemuat konfigurasi dan validator | Membaca berkas produk, memeriksa bentuk dan batasan antarfitur, menolak konfigurasi yang tidak valid | Ya |
| Lapisan API | Menerima permintaan, memeriksa masukan dan hak akses, meneruskan ke modul | Ya |
| Modul Autentikasi | Login, sesi, pembagian peran Pemilik dan Staf | Ya |
| Modul Menu | Mengelola daftar menu, harga, dan status tersedia atau habis | Ya |
| Modul Pesanan | Membuat pesanan, menghitung total, mengubah status | Ya |
| Modul Pembayaran | Mencatat pembayaran tunai dan memeriksa kelunasan | Ya |
| Modul Rekap harian | Menghitung jumlah pesanan dan pendapatan per hari | Ya |
| Modul Kategori menu | Mengelompokkan menu ke dalam kategori | Hanya jika dipilih |
| Modul Layar dapur | Menampilkan pesanan yang harus disiapkan | Hanya jika dipilih |
| Modul Ekspor CSV | Mengunduh data pesanan sebagai berkas CSV | Hanya jika dipilih |
| Akses data (`pg` dan SQL) | Satu-satunya pintu ke basis data, memakai kueri SQL berparameter | Ya |
| PostgreSQL | Menyimpan seluruh data | Ya |

### 2.2 Susunan di dalam server

Setiap modul memakai tiga lapis yang sama:

- **Route**: menerima permintaan HTTP, memeriksa masukan dan peran pengguna.
- **Service**: berisi aturan bisnis, misalnya menghitung total dan memeriksa urutan status.
- **Akses data**: membaca dan menulis lewat kueri SQL berparameter (`pg`). Pembuatan dan perubahan pesanan memakai transaksi.

Aturan bisnis hanya boleh ada di service. Frontend tidak boleh menghitung total sendiri, karena nilai yang dipercaya adalah hasil hitung server.

## 3. Teknologi

| Lapisan | Pilihan | Alasan | Alternatif yang ditolak |
|---|---|---|---|
| Bahasa | TypeScript | Satu bahasa untuk frontend dan backend; tipe data membantu menangkap salah ketik | JavaScript biasa (lebih mudah salah) |
| Frontend | React dengan Vite | Umum dipakai, build menghasilkan berkas statis | Framework lain: tidak ada keuntungan untuk skala ini |
| Backend | Node.js 22 LTS dengan Express | Sederhana, banyak contoh, cocok untuk REST API | Framework yang lebih besar: berlebihan |
| Basis data | PostgreSQL | Berjalan di cloud tanpa disk lokal | SQLite: file hilang saat layanan gratis dijalankan ulang (lihat bagian 7) |
| Akses data | `pg` dengan SQL biasa dan berkas migrasi bernomor | Tidak ada langkah generate atau unduhan biner, SQL terlihat apa adanya sehingga mudah dijelaskan, dan bisa diuji pada PostgreSQL asli di memori (PGlite) | ORM seperti Prisma: lebih ringkas, tetapi menambah mesin biner dan langkah generate yang tidak bisa dijalankan di semua lingkungan |
| Pembaruan layar | Polling tiap 5 detik | Cukup untuk layar dapur dan papan pesanan; paling mudah dibuat dan diuji | Server-sent events atau WebSocket: lebih rumit tanpa manfaat nyata di skala warung |
| Validasi masukan | Zod | Satu skema untuk memeriksa request dan berkas konfigurasi | Pemeriksaan manual |
| Pengujian | Vitest dan Supertest | Uji unit untuk service dan uji API untuk endpoint | Uji end-to-end penuh: opsional jika waktu cukup |
| CI | GitHub Actions | Gratis untuk repositori publik, satu tempat dengan kode | Layanan CI lain |
| Kemasan | Dockerfile | Lingkungan sama di lokal dan cloud | Build manual di tiap layanan |
| Hosting | Render (web service) dan Neon (PostgreSQL) | Tersedia paket gratis; lihat bagian 7 | Layanan cloud lain; arsitektur ini berbasis container sehingga mudah dipindah |

Frontend hasil build disajikan oleh server Express yang sama. Hasilnya satu layanan per produk, satu link, dan tidak perlu mengatur CORS.

## 4. Struktur repositori

```
notawarung/
├── README.md
├── Dockerfile
├── docker-compose.yml          # aplikasi + PostgreSQL untuk lokal
├── .github/workflows/ci.yml    # uji otomatis
├── config/
│   └── products/
│       ├── mini.json
│       ├── dapur.json
│       └── lengkap.json
├── server/
│   ├── db/migrations/          # berkas SQL bernomor (001_init.sql, ...)
│   ├── src/
│   │   ├── config/             # pemuat konfigurasi dan batasan fitur
│   │   ├── db/                 # koneksi pg dan penjalan migrasi
│   │   ├── seed.ts             # data dan akun demo
│   │   ├── core/               # autentikasi, menu, pesanan, pembayaran, rekap
│   │   ├── features/           # kategori-menu, layar-dapur, ekspor-csv
│   │   └── app.ts
│   └── tests/
├── client/
│   └── src/                    # halaman, komponen, pemanggil API
└── docs/
    ├── SRS.pdf
    ├── arsitektur/
    ├── planning/
    ├── api/
    └── penggunaan-ai/
```

Folder `core` dan `features` dipisah dengan sengaja. Orang yang membuka repositori langsung tahu bagian mana yang ada di semua produk dan bagian mana yang hanya muncul jika fiturnya dipilih.

## 5. Penerapan variabilitas

### 5.1 Berkas konfigurasi

Setiap produk punya satu berkas JSON di `config/products/`. Contoh untuk produk Dapur:

```json
{
  "produk": "NotaWarung Dapur",
  "fitur": {
    "kategoriMenu": true,
    "penandaPesanan": ["NOMOR_TELEPON"],
    "layarDapur": true,
    "metodeBayar": ["TUNAI", "QRIS"],
    "waktuBayar": "DI_AWAL",
    "eksporCsv": false
  }
}
```

Server dijalankan dengan menyebut berkas yang dipakai lewat variabel lingkungan:

```
PRODUCT_CONFIG=config/products/dapur.json
```

### 5.2 Dua cara mewujudkan fitur

Tidak semua fitur perlu menjadi modul sendiri. Dipilih dua cara supaya kode tetap sederhana:

| Cara | Dipakai untuk fitur yang... | Contoh | Bentuk di kode |
|---|---|---|---|
| Modul terpisah | punya layar atau endpoint sendiri | Kategori menu, Layar dapur, Ekspor CSV | Folder di `features/`, hanya didaftarkan jika fitur dipilih |
| Flag konfigurasi | hanya mengubah aturan modul inti | Penanda pesanan (nomor meja atau telepon), metode bayar QRIS dan transfer, waktu bayar | Modul inti membaca `ctx.fitur` dan menyesuaikan perilakunya |

Aturan umumnya: kalau sebuah fitur dihilangkan, layar dan endpoint miliknya ikut hilang. Permintaan ke endpoint fitur yang tidak aktif dijawab `404`. Frontend juga menyembunyikan layar itu berdasarkan `GET /api/config`, tetapi penjagaan sebenarnya ada di server.

### 5.3 Pemeriksaan batasan fitur

![Alur pemuatan konfigurasi](diagram/konfigurasi.png)

*Gambar 2. Alur pemuatan dan pemeriksaan konfigurasi saat server dijalankan*

Batasan antarfitur ditulis sebagai daftar aturan di `server/src/config/`, bukan di dalam logika bisnis. Contoh bentuknya:

| Aturan | Isi | Alasan |
|---|---|---|
| C1 | Bayar di Akhir membutuhkan Nomor Meja | Pesanan yang belum dibayar harus bisa ditemukan lewat mejanya |
| C2 | Layar Dapur membutuhkan Nomor Meja atau Nomor Telepon | Dapur perlu tahu pesanan itu untuk siapa |

Aturan di atas adalah contoh untuk menjelaskan mekanismenya. Daftar batasan yang berlaku mengikuti model fitur di SRS bagian 4.2 (saat ini sama dengan C1 dan C2 di atas), dan kode harus mengikuti SRS, bukan sebaliknya. Karena aturan berupa data, menambah batasan baru tidak mengubah modul lain. Pengujian otomatis memuat semua berkas di `config/products/` dan memastikan semuanya lolos validator.

### 5.4 Contoh tiga produk

| Fitur | Mini | Dapur | Lengkap |
|---|---|---|---|
| Kategori menu | tidak | ya | ya |
| Penanda pesanan | Nomor meja | Nomor telepon | Nomor meja dan telepon |
| Layar dapur | tidak | ya | ya |
| Metode bayar | Tunai | Tunai, QRIS | Tunai, QRIS, Transfer |
| Waktu bayar | Di akhir | Di awal | Di akhir |
| Ekspor CSV | tidak | tidak | ya |

Mini cocok untuk warung yang dijaga satu orang, Dapur untuk warung dengan bagian dapur terpisah, dan Lengkap untuk warung yang butuh semua fitur. Kombinasi final yang resmi ada di SRS bagian 4.3, dan tabel ini harus disamakan dengan SRS jika ada perubahan.

## 6. Data

![Diagram data NotaWarung](diagram/data.png)

*Gambar 3. Struktur basis data*

Semua produk memakai **satu skema basis data yang sama**. Kolom atau tabel milik fitur yang tidak dipilih tetap ada tetapi kosong (misalnya `kategori_id` pada produk Mini). Pilihan ini membuat migrasi cukup satu set, dan perbedaan antarproduk hanya ada di konfigurasi. Kekurangannya, ada kolom yang tidak terpakai di sebagian produk, dan itu dianggap wajar untuk skala ini.

### 6.1 Hubungan dengan model domain Tugas 1

Model domain Tugas 1 (Pelanggan, Menu, Pesanan, Pembayaran) menjadi dasar skema. Ada beberapa perubahan yang muncul saat arsitektur dirancang, dan semuanya perlu dicatat di SRS bagian Model domain:

| Perubahan | Alasan |
|---|---|
| `nomorMeja` dipindah dari Pelanggan ke Pesanan | Nomor meja berubah setiap kunjungan, jadi ia milik satu pesanan, bukan ciri tetap pelanggan |
| Ditambah `ItemPesanan` antara Pesanan dan Menu | Hubungan banyak-ke-banyak membutuhkan tempat untuk jumlah dan harga saat dipesan |
| `harga_satuan` disalin ke ItemPesanan | Perubahan harga menu di kemudian hari tidak boleh mengubah pesanan lama |
| Ditambah `Pengguna` | Staf dan pemilik perlu login dan setiap pesanan perlu tahu siapa pencatatnya |
| Ditambah `Kategori` | Dibutuhkan fitur Kategori menu |
| Status pesanan: DIPROSES, DISAJIKAN, SELESAI, DIBATALKAN | Penjelasan di Tugas 1 menyebut dua himpunan status yang berbeda; satu himpunan dipilih |
| Satu pesanan punya paling banyak satu pembayaran | Sesuai Tugas 1; pembayaran bertahap tidak didukung |

### 6.2 Aturan yang dijaga server

- Total pesanan dihitung di server dari jumlah dikali harga satuan.
- Uang disimpan sebagai bilangan bulat rupiah.
- Urutan status hanya boleh maju: DIPROSES, DISAJIKAN, SELESAI. Pembatalan hanya dari DIPROSES dan hanya untuk pesanan yang belum dibayar.
- Pesanan tidak boleh SELESAI sebelum lunas.
- Kode pesanan unik per hari dan mulai dari awal tiap hari.

Rincian lengkap aturan bisnis ada di SRS bagian 3.3.

## 7. Deployment

![Diagram deployment NotaWarung](diagram/deployment.png)

*Gambar 4. Deployment dua produk dari satu repositori*

### 7.1 Susunan

- Minimal dua produk di-deploy, yaitu **Mini** dan **Lengkap**, karena perbedaan fiturnya paling jelas. Produk ketiga (Dapur) cukup dijalankan lokal.
- Setiap produk adalah satu Render Web Service yang dibangun dari `Dockerfile` yang sama, dengan variabel `PRODUCT_CONFIG` yang berbeda.
- Setiap produk punya satu proyek Neon sendiri, jadi data tidak tercampur.
- Render membangun ulang layanan otomatis setiap ada push ke cabang `main`.

### 7.2 Variabel lingkungan

| Variabel | Fungsi | Contoh |
|---|---|---|
| `PRODUCT_CONFIG` | Berkas konfigurasi produk | `config/products/lengkap.json` |
| `DATABASE_URL` | Alamat PostgreSQL produk itu | dari dashboard Neon |
| `SESSION_SECRET` | Kunci penanda cookie sesi | teks acak panjang, berbeda tiap produk |
| `PORT` | Port server | diberikan Render |

Nilai rahasia disimpan di pengaturan layanan Render, tidak pernah di repositori.

### 7.3 Urutan saat layanan dijalankan

1. Validator memeriksa konfigurasi. Jika tidak valid, layanan berhenti dengan pesan yang jelas.
2. Migrasi basis data dijalankan.
3. Data demo (menu contoh dan akun demo) dimasukkan jika basis data masih kosong.
4. Server melayani API dan frontend.

Akun demo untuk setiap peran dan setiap produk ditulis di README.

### 7.4 Pengujian otomatis

GitHub Actions menjalankan pengujian untuk ketiga konfigurasi pada setiap push dan pull request. Ini membuktikan bahwa basis kode yang sama benar-benar berjalan untuk semua produk.

### 7.5 Batasan layanan gratis

Informasi berikut diambil dari dokumentasi layanan pada 20 Desember 2026. Aturannya dapat berubah, jadi periksa lagi saat mendaftar.

| Layanan | Batasan | Dampak pada rancangan |
|---|---|---|
| Render, web service gratis | Berhenti setelah 15 menit tanpa permintaan, dan butuh sekitar satu menit untuk bangun lagi. Disk bersifat sementara. Ada jatah 750 jam per bulan per workspace. | Link pertama kali dibuka bisa lambat. Tulis catatan di README. Data tidak boleh disimpan di disk. |
| Render, PostgreSQL gratis | Kedaluwarsa 30 hari setelah dibuat, dan hanya satu per workspace | **Tidak dipakai.** Itu sebabnya basis data memakai Neon. |
| Neon, paket gratis | Compute tidur setelah 5 menit tanpa aktivitas; penyimpanan 1 GB per proyek; banyak proyek diizinkan | Permintaan pertama setelah lama diam sedikit lebih lambat. Satu proyek per produk. |

Karena itu, **jangan membuka link produk lewat pemantau otomatis** yang menjaga layanan tetap bangun, sebab jatah jam Render dipakai bersama oleh semua layanan di satu workspace.

## 8. Keamanan dan mutu

- Kata sandi disimpan sebagai hash bcrypt. Sesi memakai cookie `httpOnly`, berlaku 12 jam.
- Seluruh akses lewat HTTPS yang disediakan layanan hosting.
- Setiap endpoint memeriksa peran. Pemilik boleh mengelola menu, akun, dan laporan; Staf boleh mencatat pesanan dan pembayaran.
- Semua masukan diperiksa dengan skema Zod sebelum diproses.
- Pembayaran QRIS dan transfer hanya dicatat oleh staf setelah dana dicek manual. Tidak ada integrasi payment gateway.
- Setiap kebutuhan berprioritas Must punya minimal satu uji otomatis.

## 9. Keputusan arsitektur dan risiko

| Keputusan | Pilihan | Pertimbangan |
|---|---|---|
| Gaya sistem | Monolit modular | Satu deploy, mudah di-debug, cukup untuk skala warung |
| Skema basis data | Satu skema untuk semua produk | Migrasi sederhana; kolom kosong di sebagian produk dianggap wajar |
| Pembaruan layar | Polling 5 detik | Sederhana dan memenuhi kebutuhan; bukan real-time sungguhan |
| Penyajian frontend | Dari server yang sama | Satu link per produk, tanpa CORS |
| Variabilitas | Konfigurasi JSON, dipilih saat server dijalankan | Memenuhi syarat satu basis kode; mengubah fitur butuh restart |

| Risiko | Dampak | Penanganan |
|---|---|---|
| Layanan gratis tidur atau berubah aturan | Dosen melihat link lambat atau mati | Tulis catatan di README; uji link beberapa hari sebelum batas pengumpulan |
| Paket gratis Render tidak mendukung build dengan Dockerfile | Deployment gagal | Pakai runtime Node dengan perintah build dan start yang sama seperti di Dockerfile; cek saat membuat layanan pertama |
| Konfigurasi tidak valid | Produk gagal berjalan | Validator memberi pesan jelas; CI menguji semua konfigurasi |
| Kode dan SRS tidak sama | Penilaian keterlacakan buruk | Pakai ID kebutuhan di nama uji, issue, dan pesan commit |
| Cakupan terlalu besar | Fitur tidak selesai | Kerjakan inti dahulu, lalu fitur variabel satu per satu; tandai yang belum selesai di SRS dan README |

## 10. Keterlacakan ke SRS

Setiap modul dikaitkan ke area kebutuhan di SRS. Awalan ID di bawah ini harus disamakan dengan SRS yang final.

| Modul | Fitur | Area kebutuhan | Endpoint utama |
|---|---|---|---|
| Autentikasi | Inti | FR-USR | `/api/auth`, `/api/users` |
| Menu | Inti | FR-MENU | `/api/menu` |
| Pesanan | Inti | FR-ORD | `/api/orders` |
| Pembayaran | Inti | FR-PAY | `/api/orders/{id}/payments` |
| Rekap harian | Inti | FR-REP | `/api/reports/daily` |
| Konfigurasi | Inti | FR-CFG | `/api/config` |
| Kategori menu | Opsional | FR-MENU | `/api/categories` |
| Layar dapur | Opsional | FR-KDS | `/api/kitchen/orders` |
| Ekspor CSV | Opsional | FR-REP | `/api/reports/orders.csv` |

Daftar endpoint lengkap, beserta contoh permintaan dan jawabannya, ada di `docs/api`.

## Sumber

- Render. *Deploy for Free*. https://render.com/docs/free (diakses 20 Desember 2026).
- Neon. *Neon Free plan*. https://neon.com/docs/introduction/free-plan (diakses 20 Desember 2026).
