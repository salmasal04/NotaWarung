import { beforeEach, describe, expect, it } from "vitest";
import { RentangLaporanSchema } from "../src/core/reports/reports.schema.js";
import { laporanPenjualan } from "../src/core/reports/reports.service.js";
import { eksporPesananCsv } from "../src/features/ekspor-csv/ekspor.service.js";
import {
  FakePrisma,
  buatKontekst,
  waktuJakarta,
  type DataPesanan
} from "./helpers.js";

// FR-REP-01, FR-REP-02, FR-REP-03 â€” aturan agregasi & ekspor hanya di service.
describe("FR-REP / laporanPenjualan & eksporPesananCsv", () => {
  let fake: FakePrisma;
  let ctx: ReturnType<typeof buatKontekst>;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.menuItems = [
      { id: 1, name: "Nasi Goreng Kampung", price: 15000 },
      { id: 2, name: "Mie Goreng Warung", price: 13000 },
      { id: 3, name: "Ayam Penyet Sambal", price: 20000 },
      { id: 4, name: "Es Teh Manis", price: 5000 }
    ];
    const pesanan: DataPesanan[] = [
      {
        id: 1,
        code: "A-001",
        orderDate: "2026-12-24",
        channel: "DINE_IN",
        status: "COMPLETED",
        total: 35000,
        createdAt: waktuJakarta("2026-12-24", "12:00:00"),
        updatedAt: waktuJakarta("2026-12-24", "12:00:00"),
        items: [
          { id: 1, orderId: 1, menuItemId: 1, quantity: 2, unitPrice: 15000 },
          { id: 2, orderId: 1, menuItemId: 4, quantity: 1, unitPrice: 5000 }
        ],
        payments: [
          {
            id: 1,
            orderId: 1,
            method: "CASH",
            amount: 35000,
            paidAt: waktuJakarta("2026-12-24", "12:05:00")
          }
        ]
      },
      {
        id: 2,
        code: "A-001",
        orderDate: "2026-12-25",
        channel: "TAKEAWAY",
        status: "COMPLETED",
        total: 33000,
        createdAt: waktuJakarta("2026-12-25", "10:00:00"),
        updatedAt: waktuJakarta("2026-12-25", "10:00:00"),
        items: [
          { id: 3, orderId: 2, menuItemId: 2, quantity: 1, unitPrice: 13000 },
          { id: 4, orderId: 2, menuItemId: 3, quantity: 1, unitPrice: 20000 }
        ],
        payments: [
          {
            id: 2,
            orderId: 2,
            method: "CASH",
            amount: 13000,
            paidAt: waktuJakarta("2026-12-25", "10:01:00")
          },
          {
            id: 3,
            orderId: 2,
            method: "QRIS",
            amount: 20000,
            paidAt: waktuJakarta("2026-12-25", "10:02:00")
          }
        ]
      },
      {
        id: 3,
        code: "A-002",
        orderDate: "2026-12-25",
        channel: "DELIVERY",
        status: "NEW",
        total: 6000,
        createdAt: waktuJakarta("2026-12-25", "11:00:00"),
        updatedAt: waktuJakarta("2026-12-25", "11:00:00"),
        items: [{ id: 5, orderId: 3, menuItemId: 4, quantity: 1, unitPrice: 5000 }],
        payments: [
          {
            id: 4,
            orderId: 3,
            method: "BANK_TRANSFER",
            amount: 6000,
            paidAt: waktuJakarta("2026-12-25", "11:05:00")
          }
        ]
      },
      {
        id: 4,
        code: "C-999",
        orderDate: "2026-12-25",
        channel: "DINE_IN",
        status: "CANCELLED",
        cancelReason: "Pelanggan membatalkan",
        total: 20000,
        createdAt: waktuJakarta("2026-12-25", "12:00:00"),
        updatedAt: waktuJakarta("2026-12-25", "12:00:00"),
        items: [{ id: 6, orderId: 4, menuItemId: 3, quantity: 1, unitPrice: 20000 }],
        payments: [
          {
            id: 5,
            orderId: 4,
            method: "CASH",
            amount: 20000,
            paidAt: waktuJakarta("2026-12-25", "12:00:00")
          }
        ]
      }
    ];
    fake.orders = pesanan;
    fake.payments = pesanan.flatMap((o) => o.payments);
    ctx = buatKontekst(fake);
  });

  it("FR-REP-01: mengagregasi pesanan non-CANCELLED, pendapatan dari Payment.amount, per metode, per kanal, dan item terlaris", async () => {
    const laporan = await laporanPenjualan(ctx, {
      from: "2026-12-24",
      to: "2026-12-25"
    });

    expect(laporan.jumlahPesanan).toBe(3);
    expect(laporan.pendapatan).toBe(74000);
    expect(laporan.pendapatanPerMetode).toEqual([
      { metode: "CASH", pendapatan: 48000 },
      { metode: "QRIS", pendapatan: 20000 },
      { metode: "BANK_TRANSFER", pendapatan: 6000 }
    ]);
    expect(laporan.pendapatanPerKanal).toEqual([
      { kanal: "DINE_IN", pendapatan: 35000 },
      { kanal: "TAKEAWAY", pendapatan: 33000 },
      { kanal: "DELIVERY", pendapatan: 6000 }
    ]);
    expect(laporan.itemTerlaris).toHaveLength(4);
    expect(laporan.itemTerlaris).toEqual([
      { menuItemId: 1, nama: "Nasi Goreng Kampung", jumlah: 2, subtotal: 30000 },
      { menuItemId: 4, nama: "Es Teh Manis", jumlah: 2, subtotal: 10000 },
      { menuItemId: 3, nama: "Ayam Penyet Sambal", jumlah: 1, subtotal: 20000 },
      { menuItemId: 2, nama: "Mie Goreng Warung", jumlah: 1, subtotal: 13000 }
    ]);
  });

  it("FR-REP-01: membatasi daftar item terlaris menjadi lima menu", async () => {
    fake.menuItems = Array.from({ length: 7 }, (_, i) => ({
      id: i + 1,
      name: `Menu ${i + 1}`,
      price: 10000
    }));
    fake.orders = [
      {
        id: 1,
        code: "A-001",
        orderDate: "2026-12-25",
        channel: "DINE_IN",
        status: "COMPLETED",
        total: 210000,
        createdAt: waktuJakarta("2026-12-25", "12:00:00"),
        updatedAt: waktuJakarta("2026-12-25", "12:00:00"),
        items: fake.menuItems.map((m, idx) => ({
          id: idx + 1,
          orderId: 1,
          menuItemId: m.id,
          quantity: 7 - idx,
          unitPrice: m.price
        })),
        payments: []
      }
    ];
    fake.payments = [];

    const laporan = await laporanPenjualan(ctx, { from: "2026-12-25", to: "2026-12-25" });

    expect(laporan.itemTerlaris).toHaveLength(5);
    expect(laporan.itemTerlaris.map((item) => item.menuItemId)).toEqual([1, 2, 3, 4, 5]);
  });

  it("FR-REP-02: membatasi hasil pada rentang tanggal Asia/Jakarta yang diminta", async () => {
    const laporan = await laporanPenjualan(ctx, {
      from: "2026-12-25",
      to: "2026-12-25"
    });

    expect(laporan.dari).toBe("2026-12-25");
    expect(laporan.sampai).toBe("2026-12-25");
    expect(laporan.jumlahPesanan).toBe(2);
    expect(laporan.pendapatan).toBe(39000);
    expect(laporan.pendapatanPerKanal.find((k) => k.kanal === "DINE_IN")?.pendapatan).toBe(0);
  });

  it("FR-REP-02: skema menerima tanggal valid, menolak format salah & from > to", () => {
    expect(RentangLaporanSchema.parse({ from: "2026-12-24", to: "2026-12-25" })).toEqual({
      from: "2026-12-24",
      to: "2026-12-25"
    });
    expect(() => RentangLaporanSchema.parse({ from: "2026-02-30" })).toThrow();
    expect(() => RentangLaporanSchema.parse({ from: "2026-12-26", to: "2026-12-25" })).toThrow();
  });

  it("FR-REP-03: CSV satu baris per item pesanan non-CANCELLED dengan escaping benar", async () => {
    fake.menuItems.push({ id: 5, name: 'Es "Teh", Manis', price: 5000 });
    fake.orders[2].items.push({
      id: 7,
      orderId: 3,
      menuItemId: 5,
      quantity: 2,
      unitPrice: 5000
    });

    const csv = await eksporPesananCsv(ctx, { from: "2026-12-25", to: "2026-12-25" });
    const baris = csv.trim().split("\r\n");

    expect(baris).toHaveLength(5); // header + 2 item TAKEAWAY + 2 item DELIVERY
    expect(baris[0]).toBe(
      "kode_pesanan,waktu_pesan,kanal,status,menu,jumlah,harga_satuan,subtotal,metode_bayar,total_bayar"
    );
    expect(csv).not.toContain("C-999");
    expect(csv).toContain('"Es ""Teh"", Manis",2,5000,10000');
    expect(csv).toContain("2026-12-25 10:00:00");
  });
});
