import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-ORD-06/07/08: penanda pesanan dan pelanggan", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test"),
      akunDummy(["KITCHEN"], 3, "dapur@notawarung.test")
    ];
    fake.menuItems = [{ id: 1, name: "Nasi Goreng Kampung", price: 15000 }];
  });

  async function masuk(app: ReturnType<typeof createApp>, email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  it("FR-ORD-06: setiap produk mewajibkan penanda aktif dan menolak penanda nonaktif", async () => {
    // Mini: hanya nomor meja.
    const appMini = createApp(buatKontekst(fake, "mini.json"));
    const cookieMini = await masuk(appMini, "kasir@notawarung.test");
    const miniTanpa = await request(appMini)
      .post("/api/orders")
      .set("Cookie", cookieMini)
      .send({ channel: "DINE_IN", items: [{ menuItemId: 1, quantity: 1 }] });
    expect(miniTanpa.status).toBe(400);
    expect(miniTanpa.body.error).toBe("ORDER_MARKER_REQUIRED");

    const miniTelepon = await request(appMini)
      .post("/api/orders")
      .set("Cookie", cookieMini)
      .send({
        channel: "DINE_IN",
        nomorTelepon: "08123456789",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(miniTelepon.status).toBe(404);
    expect(miniTelepon.body.error).toBe("FEATURE_DISABLED");

    const miniMeja = await request(appMini)
      .post("/api/orders")
      .set("Cookie", cookieMini)
      .send({
        channel: "DINE_IN",
        nomorMeja: "4",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(miniMeja.status).toBe(201);
    expect(miniMeja.body.order.nomorMeja).toBe("4");
    expect(miniMeja.body.order.nomorTelepon).toBeNull();

    // Dapur: hanya nomor telepon.
    const appDapur = createApp(buatKontekst(fake, "dapur.json"));
    const cookieDapur = await masuk(appDapur, "kasir@notawarung.test");
    const dapurTanpa = await request(appDapur)
      .post("/api/orders")
      .set("Cookie", cookieDapur)
      .send({ channel: "TAKEAWAY", items: [{ menuItemId: 1, quantity: 1 }] });
    expect(dapurTanpa.status).toBe(400);
    expect(dapurTanpa.body.error).toBe("ORDER_MARKER_REQUIRED");

    const dapurMeja = await request(appDapur)
      .post("/api/orders")
      .set("Cookie", cookieDapur)
      .send({
        channel: "TAKEAWAY",
        nomorMeja: "4",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(dapurMeja.status).toBe(404);
    expect(dapurMeja.body.error).toBe("FEATURE_DISABLED");

    const dapurTelepon = await request(appDapur)
      .post("/api/orders")
      .set("Cookie", cookieDapur)
      .send({
        channel: "TAKEAWAY",
        nomorTelepon: "08123456789",
        items: [{ menuItemId: 1, quantity: 1 }],
        // FR-PAY-05: produk Dapur memakai Bayar di Awal, pembayaran ikut saat membuat pesanan.
        payment: { method: "QRIS" }
      });
    expect(dapurTelepon.status).toBe(201);
    expect(dapurTelepon.body.order.nomorTelepon).toBe("08123456789");
    expect(dapurTelepon.body.order.nomorMeja).toBeNull();
    expect(dapurTelepon.body.order.payments).toHaveLength(1);

    // Lengkap: salah satu dari nomor meja atau nomor telepon.
    const appLengkap = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieLengkap = await masuk(appLengkap, "kasir@notawarung.test");
    expect(
      (
        await request(appLengkap)
          .post("/api/orders")
          .set("Cookie", cookieLengkap)
          .send({ channel: "DINE_IN", items: [{ menuItemId: 1, quantity: 1 }] })
      ).status
    ).toBe(400);
    const lengkapMeja = await request(appLengkap)
      .post("/api/orders")
      .set("Cookie", cookieLengkap)
      .send({
        channel: "DINE_IN",
        nomorMeja: "Teras 2",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(lengkapMeja.status).toBe(201);
    const lengkapTelepon = await request(appLengkap)
      .post("/api/orders")
      .set("Cookie", cookieLengkap)
      .send({
        channel: "TAKEAWAY",
        nomorTelepon: "08123456789",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(lengkapTelepon.status).toBe(201);
  });

  it("FR-ORD-07: nomor meja bebas tersimpan dan tampil di daftar pesanan belum dibayar", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");

    expect(
      (
        await request(app)
          .post("/api/orders")
          .send({
            channel: "DINE_IN",
            nomorMeja: "Teras 2",
            items: [{ menuItemId: 1, quantity: 1 }]
          })
      ).status
    ).toBe(401);

    const dibuat = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Budi",
        nomorMeja: "Teras 2",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(dibuat.status).toBe(201);
    expect(dibuat.body.order).toMatchObject({
      customerName: "Budi",
      nomorMeja: "Teras 2"
    });

    const belumDibayar = await request(app)
      .get("/api/orders?unpaid=true&status=NEW")
      .set("Cookie", cookieKasir);
    expect(belumDibayar.status).toBe(200);
    expect(belumDibayar.body.orders).toHaveLength(1);
    expect(belumDibayar.body.orders[0]).toMatchObject({
      id: dibuat.body.order.id,
      nomorMeja: "Teras 2"
    });
  });

  it("FR-ORD-08: nomor telepon menghubungkan pelanggan yang sama atau membuat pelanggan baru", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");

    const pertama = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Budi",
        nomorMeja: "1",
        nomorTelepon: "0812-3456-7890",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(pertama.status).toBe(201);
    expect(pertama.body.order.nomorTelepon).toBe("081234567890");
    expect(pertama.body.order.customer).toMatchObject({
      name: "Budi",
      phone: "081234567890"
    });
    const idPelanggan = pertama.body.order.customer.id as number;

    // Format +62 dengan spasi tetap dikenali sebagai pelanggan yang sama.
    const kedua = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Budi Santoso",
        nomorMeja: "2",
        nomorTelepon: "+62 812 3456 7890",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(kedua.status).toBe(201);
    expect(kedua.body.order.customer.id).toBe(idPelanggan);
    expect(fake.customers).toHaveLength(1);

    const ketiga = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Siti",
        nomorMeja: "3",
        nomorTelepon: "0813 1111 2222",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(ketiga.status).toBe(201);
    expect(ketiga.body.order.customer.id).not.toBe(idPelanggan);
    expect(fake.customers).toHaveLength(2);

    const teleponSalah = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        nomorMeja: "4",
        nomorTelepon: "bukan-nomor",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(teleponSalah.status).toBe(400);
    expect(teleponSalah.body.error).toBe("VALIDATION_ERROR");
  });
});
