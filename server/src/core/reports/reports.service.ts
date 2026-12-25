import type { AppContext } from "../../config/context.js";
import { jakartaDayBounds } from "../../config/waktu.js";
import type { RentangLaporan } from "./reports.schema.js";

type Kanal = "DINE_IN" | "TAKEAWAY" | "DELIVERY";
type Metode = "CASH" | "QRIS" | "BANK_TRANSFER";

export interface OrderLaporan {
  id: number;
  code: string;
  channel: Kanal;
  status: "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  createdAt: Date;
  items: {
    id: number;
    menuItemId: number;
    quantity: number;
    unitPrice: number;
    menuItem: { name: string };
  }[];
  payments: { method: Metode; amount: number }[];
}

const KANAL: Kanal[] = ["DINE_IN", "TAKEAWAY", "DELIVERY"];
const METODE: Metode[] = ["CASH", "QRIS", "BANK_TRANSFER"];

// FR-REP-01: pesanan CANCELLED tidak dihitung; FR-REP-02: filter rentang tanggal.
export async function ambilOrderLaporan(
  ctx: AppContext,
  rentang: RentangLaporan
): Promise<OrderLaporan[]> {
  const mulai = jakartaDayBounds(rentang.from).mulai;
  const batasAkhir = jakartaDayBounds(rentang.to).akhir;

  return (await ctx.prisma.order.findMany({
    where: {
      createdAt: { gte: mulai, lte: batasAkhir },
      status: { not: "CANCELLED" }
    },
    include: {
      items: { include: { menuItem: true } },
      payments: true
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }]
  })) as unknown as OrderLaporan[];
}

export interface LaporanPenjualan {
  dari: string;
  sampai: string;
  jumlahPesanan: number;
  pendapatan: number;
  pendapatanPerMetode: { metode: Metode; pendapatan: number }[];
  pendapatanPerKanal: { kanal: Kanal; pendapatan: number }[];
  itemTerlaris: { menuItemId: number; nama: string; jumlah: number; subtotal: number }[];
}

export async function laporanPenjualan(
  ctx: AppContext,
  rentang: RentangLaporan
): Promise<LaporanPenjualan> {
  const orders = await ambilOrderLaporan(ctx, rentang);

  const perMetode = new Map<Metode, number>(METODE.map((m) => [m, 0]));
  const perKanal = new Map<Kanal, number>(KANAL.map((k) => [k, 0]));
  const perItem = new Map<number, { nama: string; jumlah: number; subtotal: number }>();
  let pendapatan = 0;

  for (const order of orders) {
    for (const pembayaran of order.payments) {
      // Pendapatan = uang yang diterima (Payment.amount), menurut keputusan tim.
      pendapatan += pembayaran.amount;
      perMetode.set(pembayaran.method, (perMetode.get(pembayaran.method) ?? 0) + pembayaran.amount);
      perKanal.set(order.channel, (perKanal.get(order.channel) ?? 0) + pembayaran.amount);
    }
    for (const item of order.items) {
      const entry = perItem.get(item.menuItemId) ?? {
        nama: item.menuItem.name,
        jumlah: 0,
        subtotal: 0
      };
      entry.jumlah += item.quantity;
      entry.subtotal += item.quantity * item.unitPrice;
      perItem.set(item.menuItemId, entry);
    }
  }

  const itemTerlaris = Array.from(perItem.entries())
    .map(([menuItemId, v]) => ({ menuItemId, ...v }))
    .sort((a, b) => b.jumlah - a.jumlah || b.subtotal - a.subtotal || a.nama.localeCompare(b.nama))
    .slice(0, 5);

  return {
    dari: rentang.from,
    sampai: rentang.to,
    jumlahPesanan: orders.length,
    pendapatan,
    pendapatanPerMetode: METODE.map((metode) => ({ metode, pendapatan: perMetode.get(metode) ?? 0 })),
    pendapatanPerKanal: KANAL.map((kanal) => ({ kanal, pendapatan: perKanal.get(kanal) ?? 0 })),
    itemTerlaris
  };
}
