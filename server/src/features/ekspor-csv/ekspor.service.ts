import type { AppContext } from "../../config/context.js";
import { jakartaDateTimeString } from "../../config/waktu.js";
import type { RentangLaporan } from "../../core/reports/reports.schema.js";
import { ambilOrderLaporan } from "../../core/reports/reports.service.js";

function escapeCsv(nilai: string | number): string {
  const teks = String(nilai);
  if (/[",\r\n]/.test(teks)) {
    return `"${teks.replace(/"/g, '""')}"`;
  }
  return teks;
}

// FR-REP-03: satu baris per item pesanan dalam rentang tanggal.
export async function eksporPesananCsv(
  ctx: AppContext,
  rentang: RentangLaporan
): Promise<string> {
  const orders = await ambilOrderLaporan(ctx, rentang);
  const baris: (string | number)[][] = [
    [
      "kode_pesanan",
      "waktu_pesan",
      "kanal",
      "status",
      "menu",
      "jumlah",
      "harga_satuan",
      "subtotal",
      "metode_bayar",
      "total_bayar"
    ]
  ];

  for (const order of orders) {
    const metodeUnik = Array.from(new Set(order.payments.map((p) => p.method))).join(";");
    const totalBayar = order.payments.reduce((jumlah, p) => jumlah + p.amount, 0);
    for (const item of order.items) {
      baris.push([
        order.code,
        jakartaDateTimeString(order.createdAt),
        order.channel,
        order.status,
        item.menuItem.name,
        item.quantity,
        item.unitPrice,
        item.quantity * item.unitPrice,
        metodeUnik,
        totalBayar
      ]);
    }
  }

  return baris.map((row) => row.map(escapeCsv).join(",")).join("\r\n") + "\r\n";
}
