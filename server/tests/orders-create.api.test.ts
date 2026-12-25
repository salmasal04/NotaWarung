import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-ORD-01, FR-ORD-02, FR-PAY-05: pembuatan pesanan dan pembayaran Bayar di Awal", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test"),
      akunDummy(["KITCHEN"], 3, "dapur@notawarung.test")
    ];
    fake.menuItems = [
      { id: 1, name: "Nasi Goreng Kampung", price: 15000 },
      { id: 2, name: "Es Teh Manis", price: 5000 }
    ];
  });

  async function masuk(app: ReturnType<typeof createApp>, email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  it("FR-ORD-01: membuat pesanan menghitung total di server dan menolak pesanan tanpa item", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookie = await masuk(app, "kasir@notawarung.test");

    const kosong = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        channel: "DINE_IN",
        nomorMeja: "1",
        items: []
      });
    expect(kosong.status).toBe(400);
    expect(kosong.body.error).toBe("VALIDATION_ERROR");

    const dibuat = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        channel: "DINE_IN",
        customerName: "Budi",
        nomorMeja: "4",
        items: [
          { menuItemId: 1, quantity: 2 },
          { menuItemId: 2, quantity: 1 }
        ]
      });
    expect(dibuat.status).toBe(201);
    expect(dibuat.body.order).toMatchObject({
      customerName: "Budi",
      nomorMeja: "4",
      status: "NEW",
      total: 35000
    });
    expect(dibuat.body.order.items).toHaveLength(2);
  });

  it("FR-ORD-02: kode pesanan memakai nomor urut tiga angka yang naik per hari", async () => {
    const app = createApp(buatKontekst(fake, "mini.json"));
    const cookie = await masuk(app, "kasir@notawarung.test");

    const pertama = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        channel: "DINE_IN",
        nomorMeja: "1",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    const kedua = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        channel: "DINE_IN",
        nomorMeja: "2",
        items: [{ menuItemId: 2, quantity: 1 }]
      });

    expect(pertama.status).toBe(201);
    expect(kedua.status).toBe(201);
    expect(pertama.body.order.code).toMatch(/^A-\d{3}$/);
    expect(pertama.body.order.code).toBe("A-001");
    expect(kedua.body.order.code).toBe("A-002");
  });

  it("FR-PAY-05: produk Bayar di Awal mewajibkan pembayaran bersama pesanan secara atomik", async () => {
    const app = createApp(buatKontekst(fake, "dapur.json"));
    const cookie = await masuk(app, "kasir@notawarung.test");
    const badanDasar = {
      channel: "TAKEAWAY",
      nomorTelepon: "08123456789",
      items: [{ menuItemId: 1, quantity: 2 }]
    };

    const tanpaPembayaran = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send(badanDasar);
    expect(tanpaPembayaran.status).toBe(400);
    expect(tanpaPembayaran.body.error).toBe("PAYMENT_REQUIRED");
    expect(fake.orders).toHaveLength(0);
    expect(fake.payments).toHaveLength(0);

    const uangKurang = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ ...badanDasar, payment: { method: "CASH", cashReceived: 29000 } });
    expect(uangKurang.status).toBe(400);
    expect(uangKurang.body.error).toBe("INSUFFICIENT_CASH");
    expect(fake.orders).toHaveLength(0);
    expect(fake.payments).toHaveLength(0);

    const metodeNonaktif = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ ...badanDasar, payment: { method: "BANK_TRANSFER" } });
    expect(metodeNonaktif.status).toBe(404);
    expect(metodeNonaktif.body.error).toBe("FEATURE_DISABLED");
    expect(fake.orders).toHaveLength(0);

    const berhasil = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ ...badanDasar, payment: { method: "CASH", cashReceived: 50000 } });
    expect(berhasil.status).toBe(201);
    expect(berhasil.body.order.total).toBe(30000);
    expect(berhasil.body.order.payments).toEqual([
      expect.objectContaining({
        method: "CASH",
        amount: 30000,
        cashReceived: 50000
      })
    ]);
    expect(fake.orders).toHaveLength(1);
    expect(fake.payments).toHaveLength(1);

    const belumLunas = await request(app)
      .get("/api/orders?unpaid=true")
      .set("Cookie", cookie);
    expect(belumLunas.status).toBe(200);
    expect(belumLunas.body.orders).toHaveLength(0);

    // Pembayaran kedua ditolak karena pesanan sudah lunas sejak dibuat.
    const bayarLagi = await request(app)
      .post(`/api/orders/${berhasil.body.order.id}/payments`)
      .set("Cookie", cookie)
      .send({ method: "CASH", amount: 30000, cashReceived: 30000 });
    expect(bayarLagi.status).toBe(409);
    expect(bayarLagi.body.error).toBe("ORDER_ALREADY_PAID");

    // Pesanan Bayar di Awal yang sudah lunas dapat langsung diproses dapur.
    const disajikan = await request(app)
      .post(`/api/orders/${berhasil.body.order.id}/status`)
      .set("Cookie", cookie)
      .send({ status: "PREPARING" });
    expect(disajikan.status).toBe(200);
    expect(disajikan.body.order.status).toBe("PREPARING");
  });

  it("FR-PAY-05: produk Bayar di Awal menerima QRIS dan menolak pembayaran pada Bayar di Akhir", async () => {
    const appDapur = createApp(buatKontekst(fake, "dapur.json"));
    const cookie = await masuk(appDapur, "kasir@notawarung.test");

    const qris = await request(appDapur)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        channel: "TAKEAWAY",
        nomorTelepon: "08123456789",
        items: [{ menuItemId: 2, quantity: 1 }],
        payment: { method: "QRIS" }
      });
    expect(qris.status).toBe(201);
    expect(qris.body.order.payments[0]).toMatchObject({
      method: "QRIS",
      amount: 5000
    });

    const appLengkap = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieLengkap = await masuk(appLengkap, "kasir@notawarung.test");
    const ditolak = await request(appLengkap)
      .post("/api/orders")
      .set("Cookie", cookieLengkap)
      .send({
        channel: "DINE_IN",
        nomorMeja: "1",
        items: [{ menuItemId: 1, quantity: 1 }],
        payment: { method: "CASH", cashReceived: 15000 }
      });
    expect(ditolak.status).toBe(400);
    expect(ditolak.body.error).toBe("PAYMENT_NOT_ALLOWED");
    expect(fake.orders).toHaveLength(1);
  });
});
