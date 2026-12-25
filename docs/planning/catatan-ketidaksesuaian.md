# Catatan Ketidaksesuaian Dokumen — NotaWarung / WarungKu

Dibuat saat implementasi fitur rekap pesanan/laporan (FR-REP). Sesuai `AGENTS.md` aturan 2, **SRS adalah acuan utama**; `docs/SRS.pdf` dan `docs/arsitektur/arsitektur.md` tidak diubah tanpa persetujuan tim.

## 1. Perbedaan nama & model fitur

| Aspek | `docs/SRS.pdf` | `README.md` / `AGENTS.md` / konfigurasi saat ini | Keputusan implementasi |
|---|---|---|---|
| Nama lini produk | **WarungKu** | **NotaWarung** | Nama aplikasi tetap NotaWarung (identitas repo), aturan & ID kebutuhan mengikuti SRS. |
| Varian produk | P1 (WarungBasic), P2 (Kafe Dine-in), P3 (CloudKitchen) | `mini`, `dapur`, `lengkap` | Tetap memakai 3 berkas konfigurasi yang ada; pemetaan: `mini`≈P1, `dapur`≈P2, `lengkap`≈P3. |
| Fitur inti kanal | `DINE_IN`, `TAKEAWAY`, `DELIVERY` (grup OR) | `penandaPesanan: ["NOMOR_MEJA" \| "NOMOR_TELEPON"]` | `NOMOR_MEJA` dipetakan ke `DINE_IN`, `NOMOR_TELEPON` ke `TAKEAWAY`/`DELIVERY`; aturan kanal diletakkan di `server/src/config/batasanFitur.ts`. |
| Peran | `OWNER`, `CASHIER`, `KITCHEN` | `Pemilik`, `Staf` | Pakai enum SRS `OWNER`, `CASHIER`, `KITCHEN` di kode & API; frontend menampilkan label Indonesia. |
| Status pesanan | `NEW`, `PREPARING`, `READY`, `COMPLETED`, `CANCELLED` | `DIPROSES`, `DISAJIKAN`, `SELESAI`, `DIBATALKAN` | Pakai enum SRS. |
| Metode bayar | `CASH`, `QRIS`, `BANK_TRANSFER` | `TUNAI`, `QRIS`, `TRANSFER` | Konfigurasi JSON tetap memakai `TUNAI`/`QRIS`/`TRANSFER`; pemetaan ke enum SRS ada di `batasanFitur.ts`. |
| Pembayaran per pesanan | Satu pesanan hanya punya satu `Payment` (`FR-PAY-01`) | `AGENTS.md` & diagram data menyebut paling banyak satu | Sesuai SRS: satu pesanan tepat satu pembayaran; pembayaran kedua ditolak `409 ORDER_ALREADY_PAID`. |
| Endpoint rekap | `GET /api/reports/sales?from=&to=` (Inti), `GET /api/reports/orders.csv?from=&to=` (EksporCSV) | `arsitektur.md` menyebut `/api/reports/daily` dan `/api/reports/orders.csv` | Ikuti SRS: `/api/reports/sales` + `/api/reports/orders.csv`. |

## 2. Area SRS yang belum terwujud penuh di konfigurasi JSON saat ini

Model fitur SRS bagian 4 memuat fitur *Manajemen Meja*, *Pesan Mandiri QR*, *Opsi Item*, *Poin Loyalitas*, *Bahasa*, dan batasan lintas-pohon `C1`–`C4`. Berkas `config/products/*.json` saat ini hanya memuat 6 flag yang sudah ada (`kategoriMenu`, `penandaPesanan`, `layarDapur`, `metodeBayar`, `waktuBayar`, `eksporCsv`). Penambahan flag/model fitur lengkap **di luar cakupan** implementasi rekap ini dan perlu disepakati terpisah agar tidak mengubah konfigurasi produk yang sudah berjalan.

Pemetaan sementara untuk aturan yang dibutuhkan rekap & pesanan:
- Aturan kanal & metode bayar aktif diletakkan sebagai data di `server/src/config/batasanFitur.ts`, bukan di logika bisnis.
- `waktuBayar: "DI_AKHIR"` mensyaratkan `penandaPesanan` mengandung `NOMOR_MEJA` (padanan `C3` / Bayar di Akhir ⇒ Makan di Tempat).
- `DINE_IN` hanya diizinkan jika `penandaPesanan` mengandung `NOMOR_MEJA`; `TAKEAWAY`/`DELIVERY` hanya diizinkan jika mengandung `NOMOR_TELEPON`.

## 3. Keputusan perhitungan laporan (FR-REP-1, FR-REP-2, FR-REP-3)

- **Pesanan yang dihitung:** semua `Order` dengan `status !== "CANCELLED"` yang `createdAt`-nya berada dalam rentang tanggal.
- **Pendapatan:** dihitung dari uang yang benar-benar diterima, yaitu `Payment.amount` milik pesanan non-`CANCELLED` tersebut. `pendapatan` = `sum(pendapatanPerMetode)` = `sum(pendapatanPerKanal)` (setiap `Payment` dikaitkan ke `channel` pesanannya).
- **Rentang tanggal:** `from`/`to` berformat `YYYY-MM-DD`, batas hari dalam zona `Asia/Jakarta` (UTC+7); bila kosong, default hari ini.
- **Item terlaris:** 3 `OrderItem` dengan total `quantity` terbesar dari pesanan non-`CANCELLED` dalam rentang.
- **Ekspor CSV:** satu baris per `OrderItem` dari pesanan non-`CANCELLED` dalam rentang; hanya aktif bila `config.fitur.eksporCsv === true`, selain itu endpoint menjawab `404` (FR-CFG-2).

## 4. Keterlacakan

| ID kebutuhan | Prioritas | Implementasi |
|---|---|---|
| FR-REP-1 | Must (Inti) | `GET /api/reports/sales`, `reports.service.ts`, `reports.service.test.ts`, `reports.api.test.ts` |
| FR-REP-2 | Should (Inti) | Query `from`/`to` pada `GET /api/reports/sales` dan `orders.csv` |
| FR-REP-3 | Must (EksporCSV) | `GET /api/reports/orders.csv`, aktif hanya di `lengkap.json` |
| FR-USR-2 | Must (Inti) | `requireAuth` + `requireRole("OWNER")` pada endpoint rekap |
| FR-CFG-2 | Must (Inti) | `404` untuk endpoint CSV saat `eksporCsv` nonaktif |

## 5. Implementasi FR-USR-01, FR-MENU-01/02, dan FR-ORD-04

| ID kebutuhan | Prioritas | Implementasi | Uji otomatis |
|---|---|---|---|
| FR-USR-01 | Must (Inti) | `GET/POST /api/users`, `PATCH /api/users/{id}` di `server/src/core/users/` | `server/tests/users.api.test.ts` |
| FR-MENU-01 | Must (Inti) | `GET/POST /api/menu`, `PATCH/DELETE /api/menu/{id}` di `server/src/core/menu/`; menu yang pernah dipesan ditolak dihapus (`409 MENU_HAS_ORDERS`) | `server/tests/menu-orders.api.test.ts` |
| FR-MENU-02 | Must (Inti) | `PATCH /api/menu/{id}` dengan `{ soldOut }`; staf hanya boleh mengubah `soldOut`; order menolak menu habis (`400 MENU_SOLD_OUT`) | `server/tests/menu-orders.api.test.ts` |
| FR-ORD-04 | Should (Inti) | `PATCH /api/orders/{id}` dengan `{ items }`; hanya saat status `NEW` dan belum ada pembayaran; total dihitung ulang dan harga satuan item lama dipertahankan | `server/tests/menu-orders.api.test.ts` |

Catatan kontrak:
- Endpoint menu mengikuti SRS `/api/menu`; path lama `/api/menu-items` tetap tersedia sebagai alias agar kompatibel.
- Respons daftar menu tetap `{ items: [...] }`, akun staf `{ users: [...] }` / `{ user: ... }`, dan pesanan `{ order: ... }`.
- Frontend menambahkan tab **Pesanan**, **Kelola Menu**, dan **Akun Staf** sesuai peran. Pada produk Bayar di Akhir, pesanan dari kasir tidak langsung dibayar agar dapat diubah/dibayar dari tab Pesanan.

## 6. Implementasi FR-MENU-03, FR-KDS-01/02, FR-ORD-03, dan FR-ORD-05

| ID kebutuhan | Prioritas | Implementasi | Uji otomatis |
|---|---|---|---|
| FR-MENU-03 | Should (Kategori Menu) | `GET/POST /api/categories` di `server/src/features/kategori-menu/`; `categoryId` pada menu divalidasi di `menu.service.ts`; layar kasir mengelompokkan menu per kategori | `server/tests/kategori.api.test.ts` |
| FR-KDS-01 | Must (Layar Dapur) | `GET /api/kitchen/orders` di `server/src/features/layar-dapur/`; pesanan `NEW` diurutkan dari yang paling lama, lengkap item, jumlah, dan penanda | `server/tests/dapur-orders.api.test.ts` |
| FR-KDS-02 | Must (Layar Dapur) | Tombol **Tandai Disajikan** di `client/src/components/LayarDapur.tsx` memakai `POST /api/orders/{id}/status` (`PREPARING`); polling 5 detik di layar dapur dan daftar pesanan | `server/tests/dapur-orders.api.test.ts` |
| FR-ORD-03 | Must (Inti) | Status berurutan `NEW -> PREPARING -> READY -> COMPLETED`; pembatalan hanya dari `NEW`, belum ada pembayaran, dan wajib `cancelReason` | `server/tests/dapur-orders.api.test.ts` |
| FR-ORD-05 | Must (Inti) | `GET /api/orders` mendukung `status`, `from`/`to`, dan `unpaid=true`; tab **Pesanan** punya saringan status/belum dibayar dan polling 5 detik | `server/tests/dapur-orders.api.test.ts` |
| FR-CFG-2 | Must (Inti) | Endpoint `/api/categories` dan `/api/kitchen/orders` menjawab `404` saat fiturnya nonaktif; menu dengan `categoryId` ditolak `404 FEATURE_DISABLED` di produk tanpa kategori | `server/tests/kategori.api.test.ts`, `server/tests/dapur-orders.api.test.ts` |

Catatan keputusan:
- Kategori Menu hanya aktif di `dapur.json` dan `lengkap.json`; di `mini.json` endpoint kategori tidak terdaftar dan `categoryId` ditolak.
- Pesanan tanpa kategori tetap valid (`categoryId: null`) dan ditampilkan pada kelompok "Tanpa kategori" saat fitur aktif.
- Layar dapur menampilkan penanda dari `nomorMeja`, `nomorTelepon`, dan/atau `customerName`. Pembatalan di UI hanya ditawarkan untuk pesanan `NEW` yang belum memiliki pembayaran.
- Filter `unpaid=true` mengembalikan pesanan yang total pembayarannya masih di bawah total dan bukan `CANCELLED`.
- Perubahan status dari layar dapur memakai endpoint inti yang sama sehingga semua layar yang polling tiap 5 detik ikut memperbarui tampilan.

## 7. Implementasi penanda pesanan, validasi pembayaran, dan struk cetak

| ID kebutuhan | Prioritas | Implementasi | Uji otomatis |
|---|---|---|---|
| FR-ORD-06 | Must (Penanda Pesanan) | `BuatOrderSchema` + `buatOrder` mewajibkan minimal satu penanda yang aktif dan menolak penanda nonaktif dengan `404 FEATURE_DISABLED` | `server/tests/penanda.api.test.ts` |
| FR-ORD-07 | Must (Nomor Meja) | Kolom `Order.nomorMeja` bebas diisi; ditampilkan di daftar pesanan belum dibayar, layar dapur, dan struk | `server/tests/penanda.api.test.ts` |
| FR-ORD-08 | Should (Nomor Telepon) | Kolom `Order.nomorTelepon` dinormalisasi; `Customer` dicocokkan berdasarkan nomor atau dibuat baru melalui relasi `Order.customerId` | `server/tests/penanda.api.test.ts` |
| FR-PAY-01 | Must (Inti) | `catatPembayaran` menolak pesanan batal, pembayaran kedua (`409 ORDER_ALREADY_PAID`), dan `amount` yang tidak sama dengan total (`400 PAYMENT_AMOUNT_MISMATCH`) | `server/tests/payments.api.test.ts` |
| FR-PAY-02 | Must (Tunai) | `cashReceived` wajib untuk `CASH`, kurang dari total ditolak (`400 INSUFFICIENT_CASH`), dan respons mengembalikan `change`; UI menampilkan kembalian | `server/tests/payments.api.test.ts` |
| FR-PAY-07 | Should (Inti) | `client/src/components/StrukPembayaran.tsx` menampilkan kode, item, total, metode, waktu bayar, uang diterima/kembalian, dan tombol cetak browser; dapat dibuka ulang dari tab Pesanan | `server/tests/payments.api.test.ts` |

Catatan keputusan:
- Perubahan schema bersifat aditif: `Order.customerId`, `Order.nomorMeja`, `Order.nomorTelepon`, relasi `Customer.orders`, dan migrasi `20261225000001_penanda_pesanan`.
- Nomor telepon dinormalisasi ke format lokal `08...` (awalan `+62`/`62`/`8` diseragamkan) agar pelanggan yang sama dikenali.
- Validasi `photoUrl` menu menolak tautan halaman berbagi (`share.google`, Google Drive/Photos/Maps) dan menerima tautan langsung gambar atau path lokal; form pengelolaan menu menampilkan pratinjau dan pesan bila gambar gagal dimuat.
- Seed contoh diperbarui agar setiap pesanan memiliki paling banyak satu pembayaran dan mengisi penanda yang sesuai.
