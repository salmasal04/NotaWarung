export type Peran = "OWNER" | "CASHIER" | "KITCHEN";
export type MetodeBayarKonfigurasi = "TUNAI" | "QRIS" | "TRANSFER";
export type PenandaPesanan = "NOMOR_MEJA" | "NOMOR_TELEPON";

export interface ProductConfig {
  produk: string;
  fitur: {
    kategoriMenu: boolean;
    penandaPesanan: PenandaPesanan[];
    layarDapur: boolean;
    metodeBayar: MetodeBayarKonfigurasi[];
    waktuBayar: "DI_AWAL" | "DI_AKHIR";
    eksporCsv: boolean;
  };
}

export interface Staff {
  id: number;
  nama: string;
  email: string;
  peran: Peran[];
}

export interface LaporanPenjualan {
  dari: string;
  sampai: string;
  jumlahPesanan: number;
  pendapatan: number;
  pendapatanPerMetode: { metode: "CASH" | "QRIS" | "BANK_TRANSFER"; pendapatan: number }[];
  pendapatanPerKanal: { kanal: "DINE_IN" | "TAKEAWAY" | "DELIVERY"; pendapatan: number }[];
  itemTerlaris: { menuItemId: number; nama: string; jumlah: number; subtotal: number }[];
}

export interface MenuItemApi {
  id: number;
  name: string;
  price: number;
  description: string | null;
  photoUrl: string | null;
  soldOut: boolean;
  categoryId?: number | null;
}

export interface KategoriApi {
  id: number;
  name: string;
  sortOrder: number;
}

export interface MasukanKategori {
  name: string;
  sortOrder?: number;
}

export interface MasukanMenu {
  name: string;
  price: number;
  description?: string | null;
  photoUrl?: string | null;
  categoryId?: number | null;
  soldOut?: boolean;
}

export interface PenggunaApi {
  id: number;
  name: string;
  email: string;
  roles: Peran[];
  active: boolean;
}

export interface MasukanPengguna {
  name: string;
  email: string;
  password: string;
  roles: Peran[];
}

export interface PerubahanPengguna {
  name?: string;
  email?: string;
  password?: string;
  roles?: Peran[];
  active?: boolean;
}

export type StatusPesanan = "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";

export interface ItemPesananApi {
  id: number;
  menuItemId: number;
  quantity: number;
  unitPrice: number;
  note?: string | null;
  menuItem?: { name: string };
}

export interface PembayaranApi {
  id: number;
  method: "CASH" | "QRIS" | "BANK_TRANSFER";
  amount: number;
  cashReceived?: number | null;
  senderName?: string | null;
  paidAt: string;
}

export interface HasilPembayaranApi {
  payment: PembayaranApi;
  change: number;
}

export interface OrderApi {
  id: number;
  code: string;
  orderDate: string;
  channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  status: StatusPesanan;
  customerName: string | null;
  customerId?: number | null;
  customer?: { id: number; name: string; phone: string } | null;
  nomorMeja?: string | null;
  nomorTelepon?: string | null;
  cancelReason?: string | null;
  total: number;
  tableId?: number | null;
  table?: { number: number } | null;
  createdAt: string;
  items: ItemPesananApi[];
  payments: PembayaranApi[];
}

// Bila frontend & API berbeda origin, isi VITE_API_BASE (mis. https://api.example.com).
// credentials: "include" wajib agar cookie sesi ikut terkirim lintas origin.
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");
const urlApi = (rute: string) => `${API_BASE}${rute}`;
const DASAR_FETCH: RequestInit = { credentials: "include" };

export const METODE_API: Record<MetodeBayarKonfigurasi, "CASH" | "QRIS" | "BANK_TRANSFER"> = {
  TUNAI: "CASH",
  QRIS: "QRIS",
  TRANSFER: "BANK_TRANSFER"
};

export const formatRupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(n);

export const hariIni = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

export async function ambilConfig(): Promise<ProductConfig> {
  const res = await fetch(urlApi("/api/config"), DASAR_FETCH);
  if (!res.ok) throw new Error("Gagal memuat konfigurasi produk");
  return res.json();
}

export async function ambilSesi(): Promise<Staff | null> {
  const res = await fetch(urlApi("/api/auth/me"), DASAR_FETCH);
  if (res.status === 401) return null;
  if (!res.ok) throw new Error("Gagal memeriksa sesi");
  const data = (await res.json()) as { staff: Staff };
  return data.staff;
}

export async function login(email: string, password: string): Promise<Staff> {
  const res = await fetch(urlApi("/api/auth/login"), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Login gagal");
  }
  const data = (await res.json()) as { staff: Staff };
  return data.staff;
}

export async function logout(): Promise<void> {
  await fetch(urlApi("/api/auth/logout"), { ...DASAR_FETCH, method: "POST" });
}

export async function ambilMenu(): Promise<MenuItemApi[]> {
  const res = await fetch(urlApi("/api/menu"), DASAR_FETCH);
  if (!res.ok) throw new Error("Gagal memuat menu");
  const data = (await res.json()) as { items: MenuItemApi[] };
  return data.items;
}

async function pesanGalat(res: Response, bawaan: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { message?: string };
  return data.message ?? bawaan;
}

export async function buatMenu(masukan: MasukanMenu): Promise<MenuItemApi> {
  const res = await fetch(urlApi("/api/menu"), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal membuat menu"));
  const data = (await res.json()) as { item: MenuItemApi };
  return data.item;
}

export async function ubahMenu(
  id: number,
  masukan: Partial<MasukanMenu>
): Promise<MenuItemApi> {
  const res = await fetch(urlApi(`/api/menu/${id}`), {
    ...DASAR_FETCH,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal mengubah menu"));
  const data = (await res.json()) as { item: MenuItemApi };
  return data.item;
}

export async function hapusMenu(id: number): Promise<void> {
  const res = await fetch(urlApi(`/api/menu/${id}`), { ...DASAR_FETCH, method: "DELETE" });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal menghapus menu"));
}

export async function ambilKategori(): Promise<KategoriApi[]> {
  const res = await fetch(urlApi("/api/categories"), DASAR_FETCH);
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal memuat kategori menu"));
  const data = (await res.json()) as { categories: KategoriApi[] };
  return data.categories;
}

export async function buatKategori(masukan: MasukanKategori): Promise<KategoriApi> {
  const res = await fetch(urlApi("/api/categories"), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal membuat kategori menu"));
  const data = (await res.json()) as { category: KategoriApi };
  return data.category;
}

export async function ambilPengguna(): Promise<PenggunaApi[]> {
  const res = await fetch(urlApi("/api/users"), DASAR_FETCH);
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal memuat akun staf"));
  const data = (await res.json()) as { users: PenggunaApi[] };
  return data.users;
}

export async function buatPengguna(masukan: MasukanPengguna): Promise<PenggunaApi> {
  const res = await fetch(urlApi("/api/users"), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal membuat akun staf"));
  const data = (await res.json()) as { user: PenggunaApi };
  return data.user;
}

export async function ubahPengguna(
  id: number,
  masukan: PerubahanPengguna
): Promise<PenggunaApi> {
  const res = await fetch(urlApi(`/api/users/${id}`), {
    ...DASAR_FETCH,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal mengubah akun staf"));
  const data = (await res.json()) as { user: PenggunaApi };
  return data.user;
}

export async function ambilPesanan(filter: {
  from?: string;
  to?: string;
  status?: StatusPesanan;
  unpaid?: boolean;
} = {}): Promise<OrderApi[]> {
  const query = new URLSearchParams();
  if (filter.from) query.set("from", filter.from);
  if (filter.to) query.set("to", filter.to);
  if (filter.status) query.set("status", filter.status);
  if (filter.unpaid) query.set("unpaid", "true");
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const res = await fetch(urlApi(`/api/orders${suffix}`), DASAR_FETCH);
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal memuat pesanan"));
  const data = (await res.json()) as { orders: OrderApi[] };
  return data.orders;
}

export async function ambilPesananDapur(): Promise<OrderApi[]> {
  const res = await fetch(urlApi("/api/kitchen/orders"), DASAR_FETCH);
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal memuat antrean dapur"));
  const data = (await res.json()) as { orders: OrderApi[] };
  return data.orders;
}

export async function ubahItemPesanan(
  orderId: number,
  items: { menuItemId: number; quantity: number; note?: string | null }[]
): Promise<OrderApi> {
  const res = await fetch(urlApi(`/api/orders/${orderId}`), {
    ...DASAR_FETCH,
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items })
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal mengubah item pesanan"));
  const data = (await res.json()) as { order: OrderApi };
  return data.order;
}

export async function ubahStatusPesanan(
  orderId: number,
  status: StatusPesanan,
  cancelReason?: string
): Promise<OrderApi> {
  const res = await fetch(urlApi(`/api/orders/${orderId}/status`), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status, ...(cancelReason ? { cancelReason } : {}) })
  });
  if (!res.ok) throw new Error(await pesanGalat(res, "Gagal mengubah status pesanan"));
  const data = (await res.json()) as { order: OrderApi };
  return data.order;
}

export async function buatOrder(masukan: {
  channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  customerName?: string;
  nomorMeja?: string;
  nomorTelepon?: string;
  items: { menuItemId: number; quantity: number }[];
  payment?: {
    method: "CASH" | "QRIS" | "BANK_TRANSFER";
    cashReceived?: number;
    senderName?: string;
  };
}): Promise<OrderApi> {
  const res = await fetch(urlApi("/api/orders"), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(masukan)
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Gagal membuat pesanan");
  }
  const data = (await res.json()) as { order: OrderApi };
  return data.order;
}

export async function catatPembayaran(
  orderId: number,
  method: "CASH" | "QRIS" | "BANK_TRANSFER",
  amount: number,
  cashReceived?: number
): Promise<HasilPembayaranApi> {
  const res = await fetch(urlApi(`/api/orders/${orderId}/payments`), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      method,
      amount,
      ...(method === "CASH" && cashReceived !== undefined ? { cashReceived } : {})
    })
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Gagal mencatat pembayaran");
  }
  return (await res.json()) as HasilPembayaranApi;
}

export async function ambilLaporan(dari: string, sampai: string): Promise<LaporanPenjualan> {
  const query = new URLSearchParams({ from: dari, to: sampai });
  const res = await fetch(urlApi(`/api/reports/daily?${query.toString()}`), DASAR_FETCH);
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Gagal memuat laporan penjualan");
  }
  return res.json();
}

export async function unduhLaporanCsv(dari: string, sampai: string): Promise<void> {
  const query = new URLSearchParams({ from: dari, to: sampai });
  const res = await fetch(urlApi(`/api/reports/orders.csv?${query.toString()}`), DASAR_FETCH);
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Gagal mengekspor CSV");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pesanan-${dari}-${sampai}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
