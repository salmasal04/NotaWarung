# Dokumentasi REST API NotaWarung

Semua endpoint berada di bawah `/api` dan bertukar JSON. Uang ditulis sebagai **bilangan bulat rupiah** (tanpa desimal). Tanggal memakai format `YYYY-MM-DD` dengan batas hari zona waktu `Asia/Jakarta`.

## Autentikasi dan Otorisasi

- Login membuat cookie sesi `nw_session` (`httpOnly`, berlaku 12 jam).
- Semua endpoint kecuali `POST /api/auth/login` dan `GET /api/config` membutuhkan sesi.
- Tanpa sesi yang valid → `401 UNAUTHORIZED`.
- Peran tidak berhak → `403 FORBIDDEN`.
- Peran: `OWNER` (Pemilik), `CASHIER` (Kasir), `KITCHEN` (Dapur). `OWNER` mewarisi seluruh izin `CASHIER` dan `KITCHEN`.
- Bentuk galat seragam: `{ "error": "KODE", "message": "Pesan" }`.

Contoh login:

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "kasir@notawarung.test", "password": "Kasir123!" }
```

Respons `200`:

```json
{
  "staff": {
    "id": 2,
    "nama": "Kasir Demo",
    "email": "kasir@notawarung.test",
    "peran": ["CASHIER"]
  }
}
```

`POST /api/auth/logout` menghapus cookie sesi. `GET /api/auth/me` mengembalikan bentuk `{ "staff": { id, nama, email, peran } }` untuk sesi yang sedang login.

## Endpoint Publik

| Metode | Path | Respons |
|---|---|---|
| `POST` | `/api/auth/login` | `200 { staff }` atau `401 AUTH_INVALID` |
| `GET` | `/api/config` | `200 { produk, fitur }` — nama produk dan flag fitur aktif |

## Menu (`/api/menu`)

Alias kompatibel: `/api/menu-items` (perilaku sama).

| Metode | Path | Peran | Keterangan |
|---|---|---|---|
| `GET` | `/api/menu` | Semua pengguna login | `200 { items: MenuItem[] }` |
| `POST` | `/api/menu` | `OWNER` | Membuat menu |
| `PATCH` | `/api/menu/{id}` | `OWNER` semua kolom; `CASHIER`/`KITCHEN` hanya `soldOut` | Mengubah menu atau menandai habis/tersedia |
| `DELETE` | `/api/menu/{id}` | `OWNER` | Menghapus menu yang belum pernah dipesan |

Field menu:

- `name` (wajib, string tidak kosong)
- `price` (wajib saat membuat, bilangan bulat ≥ 0)
- `description` (opsional)
- `photoUrl` (opsional; harus URL langsung `http/https`, path lokal `/...`, atau kosong; tautan halaman berbagi seperti `share.google`/Google Drive ditolak `400 VALIDATION_ERROR`)
- `soldOut` (boolean, default `false`)
- `categoryId` (opsional; hanya boleh diisi bila fitur `kategoriMenu` aktif, jika tidak → `404 FEATURE_DISABLED`; kategori yang tidak ada → `400 CATEGORY_NOT_FOUND`)

Galat penting: `404 MENU_NOT_FOUND`, `409 MENU_HAS_ORDERS` (menu pernah dipesan), `403 FORBIDDEN` (staf mengubah kolom selain `soldOut`).

Contoh membuat menu:

```http
POST /api/menu
Content-Type: application/json

{ "name": "Nasi Goreng Kampung", "price": 15000, "description": "Pedas sedang", "photoUrl": null, "soldOut": false }
```

## Kategori Menu (`/api/categories`) — fitur `kategoriMenu`

Hanya terdaftar bila `fitur.kategoriMenu` bernilai `true`; jika tidak, endpoint tidak ada dan menjawab `404 NOT_FOUND`.

| Metode | Path | Peran | Keterangan |
|---|---|---|---|
| `GET` | `/api/categories` | Semua pengguna login | `200 { categories: Category[] }` |
| `POST` | `/api/categories` | `OWNER` | Membuat kategori dengan `{ name, sortOrder? }` |

Galat: `409 CATEGORY_EXISTS` (nama sama), `400 VALIDATION_ERROR`.

## Pesanan (`/api/orders`)

| Metode | Path | Peran | Keterangan |
|---|---|---|---|
| `GET` | `/api/orders?status=&from=&to=&unpaid=true` | Semua staf | `200 { orders: Order[] }` |
| `POST` | `/api/orders` | `CASHIER`, `OWNER` | Membuat pesanan (dan pembayaran pada produk Bayar di Awal) → `201 { order }` |
| `PATCH` | `/api/orders/{id}` | `CASHIER`, `OWNER` | Mengubah daftar item (`{ items }`) saat status `NEW` dan belum dibayar → `200 { order }` |
| `POST` | `/api/orders/{id}/status` | Semua staf | `{ status, cancelReason? }` → `200 { order }` |

Field `POST /api/orders`:

- `channel`: `DINE_IN` | `TAKEAWAY` | `DELIVERY`
- `customerName?`: string
- `nomorMeja?` / `nomorTelepon?`: penanda; wajib minimal satu penanda yang **aktif** pada produk (jika `penandaPesanan` tidak kosong). Penanda yang tidak aktif → `404 FEATURE_DISABLED`; tidak ada penanda → `400 ORDER_MARKER_REQUIRED`.
- `items`: minimal satu `{ menuItemId, quantity }`
- `payment?`: `{ method: "CASH" | "QRIS" | "BANK_TRANSFER", cashReceived?, senderName? }`
  - Produk `DI_AWAL`: **wajib**. Tanpa `payment` → `400 PAYMENT_REQUIRED`. `amount` dihitung server sama dengan total; pembayaran disimpan atomik bersama pesanan.
  - Produk `DI_AKHIR`: **dilarang**. Menyertakan `payment` → `400 PAYMENT_NOT_ALLOWED`.
- `delivery?`: data `DeliveryInfo` (`recipientName`, `phone`, `address`, `fee?`) untuk kanal `DELIVERY`.

Aturan kanal mengikuti konfigurasi: `DINE_IN` butuh `NOMOR_MEJA`; `TAKEAWAY`/`DELIVERY` butuh `NOMOR_TELEPON`. Nomor telepon dinormalisasi ke format `08...`; pesanan dihubungkan ke `Customer` yang cocok atau membuat pelanggan baru.

Aturan status:

- Hanya maju berurutan: `NEW` → `PREPARING` → `READY` → `COMPLETED`.
- Pembatalan hanya dari `NEW`, belum ada pembayaran, wajib `cancelReason` → status `CANCELLED`.
- Pada produk `DI_AKHIR`, `COMPLETED` ditolak `409 ORDER_NOT_PAID` bila belum lunas.
- Status `COMPLETED`/`CANCELLED` bersifat akhir. Pelanggaran urutan → `409 INVALID_STATUS`.

Kode pesanan: `A-` + nomor urut tiga angka per hari Asia/Jakarta (`A-001`, `A-002`, ...). Filter `GET /api/orders`: `status`, `from`, `to`, dan `unpaid=true` (pesanan non-`CANCELLED` yang total pembayarannya belum mencapai total).

Contoh pesanan produk Bayar di Akhir (Mini/Lengkap):

```http
POST /api/orders
Content-Type: application/json

{
  "channel": "DINE_IN",
  "customerName": "Budi",
  "nomorMeja": "4",
  "items": [
    { "menuItemId": 12, "quantity": 2 },
    { "menuItemId": 5, "quantity": 1 }
  ]
}
```

Respons `201`:

```json
{
  "order": {
    "id": 418,
    "code": "A-007",
    "channel": "DINE_IN",
    "status": "NEW",
    "customerName": "Budi",
    "nomorMeja": "4",
    "total": 47000,
    "items": [
      { "menuItemId": 12, "quantity": 2, "unitPrice": 18000 },
      { "menuItemId": 5, "quantity": 1, "unitPrice": 11000 }
    ],
    "payments": []
  }
}
```

Contoh pesanan produk Bayar di Awal (Dapur) — `payment` wajib disertakan:

```http
POST /api/orders
Content-Type: application/json

{
  "channel": "TAKEAWAY",
  "nomorTelepon": "08123456789",
  "items": [{ "menuItemId": 12, "quantity": 2 }],
  "payment": { "method": "CASH", "cashReceived": 50000 }
}
```

Respons `201`:

```json
{
  "order": {
    "id": 419,
    "code": "A-008",
    "channel": "TAKEAWAY",
    "status": "NEW",
    "nomorTelepon": "08123456789",
    "total": 30000,
    "payments": [
      { "id": 77, "method": "CASH", "amount": 30000, "cashReceived": 50000, "senderName": null }
    ]
  }
}
```

## Pembayaran (`/api/orders/{id}/payments`)

| Metode | Path | Peran | Keterangan |
|---|---|---|---|
| `POST` | `/api/orders/{id}/payments` | `CASHIER`, `OWNER` | Mencatat pembayaran produk Bayar di Akhir → `201 { payment, change }` |

Body: `{ "method": "CASH" | "QRIS" | "BANK_TRANSFER", "amount"?: number, "cashReceived"?: number, "senderName"?: string }`.

- `method` harus aktif pada produk, jika tidak → `404 FEATURE_DISABLED`.
- Hanya satu pembayaran per pesanan; pembayaran kedua → `409 ORDER_ALREADY_PAID`.
- `amount` bila dikirim harus sama dengan `order.total`; jika tidak → `400 PAYMENT_AMOUNT_MISMATCH`. Server selalu mencatat `amount = total`.
- `CASH`: `cashReceived` wajib (`400 CASH_RECEIVED_REQUIRED`) dan tidak boleh kurang dari total (`400 INSUFFICIENT_CASH`). `change = cashReceived - total`.
- `ORDER_CANCELLED` (`409`) untuk pesanan batal; `ORDER_NOT_FOUND` (`404`).

Contoh:

```http
POST /api/orders/418/payments
Content-Type: application/json

{ "method": "CASH", "amount": 47000, "cashReceived": 50000 }
```

```json
{
  "payment": { "id": 88, "method": "CASH", "amount": 47000, "cashReceived": 50000, "paidAt": "2026-12-26T03:15:00.000Z" },
  "change": 3000
}
```

## Layar Dapur (`/api/kitchen/orders`) — fitur `layarDapur`

Hanya terdaftar bila `fitur.layarDapur` bernilai `true`; jika tidak → `404 NOT_FOUND`.

| Metode | Path | Peran | Keterangan |
|---|---|---|---|
| `GET` | `/api/kitchen/orders` | Semua staf | `200 { orders: Order[] }` berisi pesanan `NEW` diurutkan dari yang paling lama, lengkap item, jumlah, dan penanda |

Untuk menandai Disajikan, gunakan `POST /api/orders/{id}/status` dengan `{ "status": "PREPARING" }` (endpoint inti, `FR-KDS-02`).

## Laporan (`/api/reports`)

| Metode | Path | Peran | Fitur | Keterangan |
|---|---|---|---|---|
| `GET` | `/api/reports/daily?from=&to=` | `OWNER` | Inti | Rekap penjualan; alias kompatibel `/api/reports/sales` |
| `GET` | `/api/reports/orders.csv?from=&to=` | `OWNER` | `eksporCsv` | Unduhan CSV satu baris per item pesanan |

- `from`/`to` format `YYYY-MM-DD`; default keduanya hari ini (Asia/Jakarta). Rentang tidak valid → `400 INVALID_DATE_RANGE`.
- Rekap menghitung pesanan non-`CANCELLED` dalam rentang; pendapatan dari `Payment.amount`; `itemTerlaris` maksimal **5** menu dengan jumlah terbanyak.
- CSV hanya terdaftar bila `fitur.eksporCsv` aktif; jika tidak → `404 NOT_FOUND`.

Contoh respons `GET /api/reports/daily?from=2026-12-25&to=2026-12-25`:

```json
{
  "dari": "2026-12-25",
  "sampai": "2026-12-25",
  "jumlahPesanan": 12,
  "pendapatan": 845000,
  "pendapatanPerMetode": [
    { "metode": "CASH", "pendapatan": 600000 },
    { "metode": "QRIS", "pendapatan": 245000 },
    { "metode": "BANK_TRANSFER", "pendapatan": 0 }
  ],
  "pendapatanPerKanal": [
    { "kanal": "DINE_IN", "pendapatan": 700000 },
    { "kanal": "TAKEAWAY", "pendapatan": 145000 },
    { "kanal": "DELIVERY", "pendapatan": 0 }
  ],
  "itemTerlaris": [
    { "menuItemId": 1, "nama": "Nasi Goreng Kampung", "jumlah": 15, "subtotal": 225000 }
  ]
}
```

## Pengguna / Akun Staf (`/api/users`)

Semua endpoint hanya untuk `OWNER`.

| Metode | Path | Keterangan |
|---|---|---|
| `GET` | `/api/users` | `200 { users: Staff[] }` |
| `POST` | `/api/users` | `{ name, email, password, roles }` → `201 { user }` |
| `PATCH` | `/api/users/{id}` | Ubah `name`/`email`/`password`/`roles` dan/atau `active` → `200 { user }` |

- `roles`: array minimal satu dari `OWNER`, `CASHIER`, `KITCHEN`.
- `password` minimal 6 karakter; disimpan sebagai hash bcrypt.
- Email unik (dinormalisasi huruf kecil) → `409 EMAIL_TAKEN`.
- Pemilik tidak dapat menonaktifkan akun sendiri → `409 CANNOT_DEACTIVATE_SELF`.
- Akun nonaktif tidak dapat login.

## Endpoint Fitur Nonaktif

Router fitur opsional (`kategori-menu`, `layar-dapur`, `ekspor-csv`) hanya didaftarkan bila flag-nya aktif. Permintaan ke path fitur yang tidak terdaftar dijawab:

```json
{ "error": "NOT_FOUND", "message": "Endpoint tidak ditemukan" }
```

dengan status `404`. Sementara itu, nilai penanda/metode/kanal dari fitur yang tidak aktif pada endpoint inti ditolak:

```json
{ "error": "FEATURE_DISABLED", "message": "..." }
```

dengan status `404`.

## Daftar Kode Galat

| HTTP | Kode | Konteks |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Body/query/param tidak lolos skema Zod |
| 400 | `INVALID_DATE_RANGE` | `from`/`to` laporan tidak valid |
| 400 | `CATEGORY_NOT_FOUND` | `categoryId` tidak ditemukan |
| 400 | `MENU_NOT_FOUND` | Menu yang dipesan tidak ditemukan |
| 400 | `MENU_SOLD_OUT` | Menu ditandai habis |
| 400 | `ORDER_MARKER_REQUIRED` | Tidak ada penanda pesanan yang diisi |
| 400 | `PAYMENT_REQUIRED` | Produk Bayar di Awal tanpa `payment` |
| 400 | `PAYMENT_NOT_ALLOWED` | Produk Bayar di Akhir menyertakan `payment` saat membuat pesanan |
| 400 | `PAYMENT_AMOUNT_MISMATCH` | `amount` pembayaran tidak sama dengan total |
| 400 | `CASH_RECEIVED_REQUIRED` | Pembayaran `CASH` tanpa `cashReceived` |
| 400 | `INSUFFICIENT_CASH` | `cashReceived` kurang dari total |
| 400 | `CANCEL_REASON_REQUIRED` | Pembatalan tanpa `cancelReason` |
| 401 | `UNAUTHORIZED` | Belum login / sesi tidak valid |
| 401 | `AUTH_INVALID` | Email atau kata sandi salah |
| 403 | `FORBIDDEN` | Peran tidak berhak |
| 404 | `NOT_FOUND` | Path/endpoint tidak ditemukan (termasuk fitur nonaktif) |
| 404 | `FEATURE_DISABLED` | Penanda/metode/kanal tidak aktif pada produk |
| 404 | `ORDER_NOT_FOUND` | Pesanan tidak ditemukan |
| 404 | `MENU_NOT_FOUND` | Menu tidak ditemukan |
| 404 | `USER_NOT_FOUND` | Akun staf tidak ditemukan |
| 409 | `INVALID_STATUS` | Transisi status tidak diizinkan |
| 409 | `ORDER_NOT_PAID` | Menyelesaikan pesanan Bayar di Akhir yang belum lunas |
| 409 | `ORDER_ALREADY_PAID` | Pembayaran kedua / mengubah item atau membatalkan pesanan yang sudah dibayar |
| 409 | `ORDER_CANCELLED` | Membayar pesanan yang dibatalkan |
| 409 | `ORDER_NOT_EDITABLE` | Mengubah item pesanan yang bukan `NEW` |
| 409 | `MENU_HAS_ORDERS` | Menghapus menu yang pernah dipesan |
| 409 | `CATEGORY_EXISTS` | Nama kategori sudah ada |
| 409 | `EMAIL_TAKEN` | Email akun sudah dipakai |
| 409 | `CANNOT_DEACTIVATE_SELF` | Menonaktifkan akun sendiri |
| 500 | `INTERNAL_ERROR` | Galat tak terduga; detail tidak dibocorkan ke klien |
