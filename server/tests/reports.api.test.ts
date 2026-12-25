import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import {
  FakePrisma,
  akunDummy,
  buatKontekst,
  waktuJakarta,
  type DataPesanan
} from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-REP / API laporan (FR-USR-02, FR-CFG-02)", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test")
    ];
    fake.menuItems = [
      { id: 1, name: "Nasi Goreng Kampung", price: 15000 },
      { id: 4, name: "Es Teh Manis", price: 5000 }
    ];
    const o1: DataPesanan = {
      id: 1,
      code: "A-001",
      orderDate: "2026-12-25",
      channel: "DINE_IN",
      status: "COMPLETED",
      total: 35000,
      createdAt: waktuJakarta("2026-12-25", "12:00:00"),
      updatedAt: waktuJakarta("2026-12-25", "12:00:00"),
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
          paidAt: waktuJakarta("2026-12-25", "12:01:00")
        }
      ]
    };
    const o2: DataPesanan = {
      id: 2,
      code: "C-002",
      orderDate: "2026-12-25",
      channel: "DINE_IN",
      status: "CANCELLED",
      cancelReason: "Dibatalkan",
      total: 15000,
      createdAt: waktuJakarta("2026-12-25", "13:00:00"),
      updatedAt: waktuJakarta("2026-12-25", "13:00:00"),
      items: [{ id: 3, orderId: 2, menuItemId: 1, quantity: 1, unitPrice: 15000 }],
      payments: []
    };
    fake.orders = [o1, o2];
    fake.payments = o1.payments;
  });

  async function cookieUntuk(email: string): Promise<string> {
    const res = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email, password: SANDI });
    expect(res.status).toBe(200);
    const cookie = res.headers["set-cookie"]?.[0] as string;
    expect(cookie).toContain("HttpOnly");
    return cookie.split(";")[0];
  }

  it("FR-REP-01 & FR-USR-02: OWNER mendapat 200 dengan rekap, tanpa sesi 401, CASHIER 403", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await cookieUntuk("pemilik@notawarung.test");
    const cookieKasir = await cookieUntuk("kasir@notawarung.test");
    const query = "?from=2026-12-25&to=2026-12-25";

    const tanpaSesi = await request(app).get(`/api/reports/sales${query}`);
    expect(tanpaSesi.status).toBe(401);

    const kasir = await request(app).get(`/api/reports/sales${query}`).set("Cookie", cookieKasir);
    expect(kasir.status).toBe(403);

    const pemilik = await request(app)
      .get(`/api/reports/daily${query}`)
      .set("Cookie", cookiePemilik);
    expect(pemilik.status).toBe(200);
    expect(pemilik.body).toMatchObject({
      dari: "2026-12-25",
      sampai: "2026-12-25",
      jumlahPesanan: 1,
      pendapatan: 35000
    });
    expect(pemilik.body.itemTerlaris).toEqual([
      { menuItemId: 1, nama: "Nasi Goreng Kampung", jumlah: 2, subtotal: 30000 },
      { menuItemId: 4, nama: "Es Teh Manis", jumlah: 1, subtotal: 5000 }
    ]);

    // Alias kompatibel /api/reports/sales mengembalikan data yang sama.
    const alias = await request(app)
      .get(`/api/reports/sales${query}`)
      .set("Cookie", cookiePemilik);
    expect(alias.status).toBe(200);
    expect(alias.body).toEqual(pemilik.body);
  });

  it("FR-REP-01 & FR-REP-02: laporan tersedia di ketiga varian produk & menolak rentang tidak valid", async () => {
    const cookiePemilik = await cookieUntuk("pemilik@notawarung.test");
    for (const varian of ["mini.json", "dapur.json", "lengkap.json"]) {
      const app = createApp(buatKontekst(fake, varian));
      const res = await request(app)
        .get("/api/reports/sales?from=2026-12-25&to=2026-12-25")
        .set("Cookie", cookiePemilik);
      expect(res.status).toBe(200);
      expect(res.body.jumlahPesanan).toBe(1);
    }

    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const salah = await request(app)
      .get("/api/reports/sales?from=2026-12-26&to=2026-12-25")
      .set("Cookie", cookiePemilik);
    expect(salah.status).toBe(400);
  });

  it("FR-REP-03 & FR-CFG-02: CSV 200 di lengkap.json, 404 di mini.json & dapur.json; peran tetap dijaga", async () => {
    const cookiePemilik = await cookieUntuk("pemilik@notawarung.test");
    const cookieKasir = await cookieUntuk("kasir@notawarung.test");
    const query = "/api/reports/orders.csv?from=2026-12-25&to=2026-12-25";

    const lengkap = createApp(buatKontekst(fake, "lengkap.json"));
    const tanpaSesi = await request(lengkap).get(query);
    expect(tanpaSesi.status).toBe(401);
    const kasir = await request(lengkap).get(query).set("Cookie", cookieKasir);
    expect(kasir.status).toBe(403);

    const berhasil = await request(lengkap).get(query).set("Cookie", cookiePemilik);
    expect(berhasil.status).toBe(200);
    expect(berhasil.headers["content-type"]).toContain("text/csv");
    const baris = berhasil.text.trim().split("\r\n");
    expect(baris).toHaveLength(3); // header + 2 item dari A-001, tanpa C-002
    expect(berhasil.text).not.toContain("C-002");

    for (const varian of ["mini.json", "dapur.json"]) {
      const app = createApp(buatKontekst(fake, varian));
      const res = await request(app).get(query).set("Cookie", cookiePemilik);
      expect(res.status).toBe(404);
    }
  });
});
