import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-PAY-01, FR-PAY-02, FR-PAY-07: validasi pembayaran dan rincian cetak", () => {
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
      { id: 2, name: "Es Teh Manis", price: 5000 },
      { id: 3, name: "Tempe Mendoan", price: 7000 }
    ];
  });

  async function masuk(app: ReturnType<typeof createApp>, email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  async function buatPesanan(
    app: ReturnType<typeof createApp>,
    cookie: string,
    totalItems = [
      { menuItemId: 1, quantity: 2 },
      { menuItemId: 3, quantity: 1 }
    ]
  ): Promise<number> {
    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 1", items: totalItems });
    expect(res.status).toBe(201);
    return res.body.order.id as number;
  }

  it("FR-PAY-01 & FR-USR-02: hanya kasir/pemilik, jumlah harus sama dengan total, dan hanya satu pembayaran", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const cookieDapur = await masuk(app, "dapur@notawarung.test");
    const id = await buatPesanan(app, cookieKasir);

    expect(
      (
        await request(app)
          .post(`/api/orders/${id}/payments`)
          .send({ method: "CASH", amount: 37000, cashReceived: 37000 })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post(`/api/orders/${id}/payments`)
          .set("Cookie", cookieDapur)
          .send({ method: "CASH", amount: 37000, cashReceived: 37000 })
      ).status
    ).toBe(403);

    const kurang = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "QRIS", amount: 30000 });
    expect(kurang.status).toBe(400);
    expect(kurang.body.error).toBe("PAYMENT_AMOUNT_MISMATCH");

    const lebih = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "QRIS", amount: 40000 });
    expect(lebih.status).toBe(400);
    expect(lebih.body.error).toBe("PAYMENT_AMOUNT_MISMATCH");

    const pertama = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "QRIS", amount: 37000 });
    expect(pertama.status).toBe(201);
    expect(pertama.body.payment).toMatchObject({ method: "QRIS", amount: 37000 });

    const kedua = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 37000, cashReceived: 50000 });
    expect(kedua.status).toBe(409);
    expect(kedua.body.error).toBe("ORDER_ALREADY_PAID");
    expect(fake.payments.filter((p) => p.orderId === id)).toHaveLength(1);
  });

  it("FR-PAY-01 & FR-CFG-02: metode bayar nonaktif ditolak 404", async () => {
    const app = createApp(buatKontekst(fake, "mini.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const id = await buatPesanan(app, cookieKasir);

    const qris = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "QRIS", amount: 37000 });
    expect(qris.status).toBe(404);
    expect(qris.body.error).toBe("FEATURE_DISABLED");
  });

  it("FR-PAY-02: uang tunai wajib diisi, kurang ditolak, dan kembalian dihitung", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const id = await buatPesanan(app, cookieKasir);

    const tanpaUang = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 37000 });
    expect(tanpaUang.status).toBe(400);
    expect(tanpaUang.body.error).toBe("CASH_RECEIVED_REQUIRED");

    const kurang = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 37000, cashReceived: 36000 });
    expect(kurang.status).toBe(400);
    expect(kurang.body.error).toBe("INSUFFICIENT_CASH");
    expect(fake.payments).toHaveLength(0);

    const pas = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 37000, cashReceived: 50000 });
    expect(pas.status).toBe(201);
    expect(pas.body.change).toBe(13000);
    expect(pas.body.payment).toMatchObject({
      method: "CASH",
      amount: 37000,
      cashReceived: 50000
    });
  });

  it("FR-PAY-07: respons pembayaran dan daftar pesanan memuat rincian struk", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const id = await buatPesanan(app, cookieKasir);

    const bayar = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 37000, cashReceived: 50000 });
    expect(bayar.status).toBe(201);
    expect(bayar.body.payment.paidAt).toBeTruthy();
    expect(bayar.body.payment.cashReceived).toBe(50000);
    expect(bayar.body.change).toBe(13000);

    const daftar = await request(app)
      .get("/api/orders?status=NEW")
      .set("Cookie", cookieKasir);
    expect(daftar.status).toBe(200);
    const pesanan = daftar.body.orders.find((o: { id: number }) => o.id === id);
    expect(pesanan).toMatchObject({
      code: expect.any(String),
      total: 37000
    });
    expect(pesanan.items).toHaveLength(2);
    expect(pesanan.items[0].menuItem.name).toBe("Nasi Goreng Kampung");
    expect(pesanan.payments[0]).toMatchObject({
      method: "CASH",
      amount: 37000,
      cashReceived: 50000,
      paidAt: expect.any(String)
    });
  });
});
