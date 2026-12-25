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
  const res = await fetch(urlApi("/api/menu-items"), DASAR_FETCH);
  if (!res.ok) throw new Error("Gagal memuat menu");
  const data = (await res.json()) as { items: MenuItemApi[] };
  return data.items;
}

export interface OrderDibuat {
  id: number;
  code: string;
  total: number;
  status: "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
}

export async function buatOrder(masukan: {
  channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  customerName?: string;
  items: { menuItemId: number; quantity: number }[];
}): Promise<OrderDibuat> {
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
  const data = (await res.json()) as { order: OrderDibuat };
  return data.order;
}

export async function catatPembayaran(
  orderId: number,
  method: "CASH" | "QRIS" | "BANK_TRANSFER",
  amount: number
): Promise<void> {
  const res = await fetch(urlApi(`/api/orders/${orderId}/payments`), {
    ...DASAR_FETCH,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method, amount })
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? "Gagal mencatat pembayaran");
  }
}

export async function ambilLaporan(dari: string, sampai: string): Promise<LaporanPenjualan> {
  const query = new URLSearchParams({ from: dari, to: sampai });
  const res = await fetch(urlApi(`/api/reports/sales?${query.toString()}`), DASAR_FETCH);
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
