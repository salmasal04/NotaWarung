import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-KDS-01/02, FR-ORD-03, FR-ORD-05: layar dapur dan siklus status pesanan", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test"),
      akunDummy(["KITCHEN"], 3, "dapur@notawarung.test")
    ];
    fake.categories = [
      { id: 1, name: "Makanan", sortOrder: 1 },
      { id: 2, name: "Minuman", sortOrder: 2 }
    ];
    fake.menuItems = [
      { id: 1, name: "Nasi Goreng Kampung", price: 15000, categoryId: 1 },
      { id: 2, name: "Es Teh Manis", price: 5000, categoryId: 2 }
    ];
  });

  async function masuk(app: ReturnType<typeof createApp>, email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  it("FR-KDS-01: layar dapur menampilkan pesanan NEW paling lama beserta item, jumlah, dan penanda", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const cookieDapur = await masuk(app, "dapur@notawarung.test");
    const cookiePemilik = await masuk(app, "pemilik@notawarung.test");

    expect((await request(app).get("/api/kitchen/orders")).status).toBe(401);

    const pertama = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Meja 04",
        nomorMeja: "04",
        items: [
          { menuItemId: 1, quantity: 2 },
          { menuItemId: 2, quantity: 1 }
        ]
      });
    expect(pertama.status).toBe(201);

    const kedua = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Meja 07",
        nomorMeja: "07",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(kedua.status).toBe(201);

    const selesaiDisajikan = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "DINE_IN",
        customerName: "Meja 09",
        nomorMeja: "09",
        items: [{ menuItemId: 2, quantity: 1 }]
      });
    await request(app)
      .post(`/api/orders/${selesaiDisajikan.body.order.id}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "PREPARING" });

    for (const cookie of [cookieDapur, cookieKasir, cookiePemilik]) {
      const res = await request(app).get("/api/kitchen/orders").set("Cookie", cookie);
      expect(res.status).toBe(200);
      expect(res.body.orders).toHaveLength(2);
      expect(res.body.orders.map((o: { id: number }) => o.id)).toEqual([
        pertama.body.order.id,
        kedua.body.order.id
      ]);
      const pertamaDiDapur = res.body.orders[0];
      expect(pertamaDiDapur.customerName).toBe("Meja 04");
      expect(pertamaDiDapur.nomorMeja).toBe("04");
      expect(pertamaDiDapur.items).toHaveLength(2);
      expect(pertamaDiDapur.items[0]).toMatchObject({
        quantity: 2,
        menuItem: { name: "Nasi Goreng Kampung" }
      });
    }
  });

  it("FR-KDS-02: staf menandai pesanan Disajikan dari layar dapur dan hilang dari antrean", async () => {
    const app = createApp(buatKontekst(fake, "dapur.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const cookieDapur = await masuk(app, "dapur@notawarung.test");

    const pesanan = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({
        channel: "TAKEAWAY",
        nomorTelepon: "08123456789",
        customerName: "08123456789",
        items: [{ menuItemId: 1, quantity: 1 }]
      });
    expect(pesanan.status).toBe(201);
    const id = pesanan.body.order.id as number;

    const awal = await request(app).get("/api/kitchen/orders").set("Cookie", cookieDapur);
    expect(awal.status).toBe(200);
    expect(awal.body.orders).toHaveLength(1);

    // Varian dapur memakai Bayar di Awal, jadi pesanan perlu dilunasi sebelum Disajikan.
    const bayar = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 15000, cashReceived: 15000 });
    expect(bayar.status).toBe(201);

    const disajikan = await request(app)
      .post(`/api/orders/${id}/status`)
      .set("Cookie", cookieDapur)
      .send({ status: "PREPARING" });
    expect(disajikan.status).toBe(200);
    expect(disajikan.body.order.status).toBe("PREPARING");

    const antrean = await request(app).get("/api/kitchen/orders").set("Cookie", cookieDapur);
    expect(antrean.body.orders).toHaveLength(0);

    const daftar = await request(app)
      .get("/api/orders?status=PREPARING")
      .set("Cookie", cookieDapur);
    expect(daftar.status).toBe(200);
    expect(daftar.body.orders.map((o: { id: number }) => o.id)).toEqual([id]);
    expect(daftar.body.orders[0].customerName).toBe("08123456789");
  });

  it("FR-KDS-01 & FR-CFG-2: produk tanpa Layar Dapur mengembalikan 404", async () => {
    const app = createApp(buatKontekst(fake, "mini.json"));
    const cookiePemilik = await masuk(app, "pemilik@notawarung.test");

    // Endpoint fitur yang tidak aktif tidak didaftarkan sama sekali (FR-CFG-2).
    expect((await request(app).get("/api/kitchen/orders")).status).toBe(404);
    expect((await request(app).get("/api/kitchen/orders").set("Cookie", cookiePemilik)).status).toBe(
      404
    );
  });

  it("FR-ORD-03: status berurutan dan pembatalan hanya dari NEW serta belum dibayar", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");

    const pesanan = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 1", items: [{ menuItemId: 1, quantity: 1 }] });
    const id = pesanan.body.order.id as number;

    // Loncat status ditolak.
    const loncat = await request(app)
      .post(`/api/orders/${id}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "READY" });
    expect(loncat.status).toBe(409);
    expect(loncat.body.error).toBe("INVALID_STATUS");

    // Pembatalan dari NEW tanpa alasan ditolak.
    const tanpaAlasan = await request(app)
      .post(`/api/orders/${id}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "CANCELLED" });
    expect(tanpaAlasan.status).toBe(400);
    expect(tanpaAlasan.body.error).toBe("CANCEL_REASON_REQUIRED");

    // Pembatalan dari NEW dan belum dibayar berhasil.
    const batal = await request(app)
      .post(`/api/orders/${id}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "CANCELLED", cancelReason: "Pelanggan berubah pikiran" });
    expect(batal.status).toBe(200);
    expect(batal.body.order.status).toBe("CANCELLED");

    // Pesanan yang sudah Disajikan tidak dapat dibatalkan.
    const disajikan = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 2", items: [{ menuItemId: 1, quantity: 1 }] });
    const idDisajikan = disajikan.body.order.id as number;
    await request(app)
      .post(`/api/orders/${idDisajikan}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "PREPARING" });
    const batalDisajikan = await request(app)
      .post(`/api/orders/${idDisajikan}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "CANCELLED", cancelReason: "Terlambat" });
    expect(batalDisajikan.status).toBe(409);
    expect(batalDisajikan.body.error).toBe("INVALID_STATUS");

    // Pesanan yang sudah dibayar tidak dapat dibatalkan.
    const dibayar = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 3", items: [{ menuItemId: 1, quantity: 1 }] });
    const idDibayar = dibayar.body.order.id as number;
    const bayar = await request(app)
      .post(`/api/orders/${idDibayar}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 15000, cashReceived: 15000 });
    expect(bayar.status).toBe(201);
    const batalDibayar = await request(app)
      .post(`/api/orders/${idDibayar}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "CANCELLED", cancelReason: "Sudah bayar" });
    expect(batalDibayar.status).toBe(409);
    expect(batalDibayar.body.error).toBe("ORDER_ALREADY_PAID");

    // Alur normal NEW -> PREPARING -> READY -> COMPLETED.
    const normal = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 4", items: [{ menuItemId: 1, quantity: 1 }] });
    const idNormal = normal.body.order.id as number;
    for (const status of ["PREPARING", "READY"]) {
      const maju = await request(app)
        .post(`/api/orders/${idNormal}/status`)
        .set("Cookie", cookieKasir)
        .send({ status });
      expect(maju.status).toBe(200);
    }
    // FR-PAY-06 (Bayar di Akhir): belum lunas tidak bisa Selesai.
    const selesaiBelumLunas = await request(app)
      .post(`/api/orders/${idNormal}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "COMPLETED" });
    expect(selesaiBelumLunas.status).toBe(409);
    expect(selesaiBelumLunas.body.error).toBe("ORDER_NOT_PAID");

    await request(app)
      .post(`/api/orders/${idNormal}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 15000, cashReceived: 15000 });
    const selesai = await request(app)
      .post(`/api/orders/${idNormal}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "COMPLETED" });
    expect(selesai.status).toBe(200);
    expect(selesai.body.order.status).toBe("COMPLETED");
  });

  it("FR-ORD-05 & FR-PAY-06: daftar pesanan dapat disaring status, tanggal, dan belum dibayar", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const cookieDapur = await masuk(app, "dapur@notawarung.test");

    expect((await request(app).get("/api/orders")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/orders?status=SALAH")
          .set("Cookie", cookieKasir)
      ).status
    ).toBe(400);

    const satu = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 1", items: [{ menuItemId: 1, quantity: 1 }] });
    const dua = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 2", items: [{ menuItemId: 2, quantity: 1 }] });
    const tiga = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", customerName: "Meja 3", items: [{ menuItemId: 2, quantity: 1 }] });
    const idSatu = satu.body.order.id as number;
    const idTiga = tiga.body.order.id as number;

    await request(app)
      .post(`/api/orders/${idTiga}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "PREPARING" });
    await request(app)
      .post(`/api/orders/${idSatu}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 15000, cashReceived: 15000 });
    // Pesanan batal tidak dianggap belum dibayar.
    await request(app)
      .post(`/api/orders/${dua.body.order.id}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "CANCELLED", cancelReason: "Uji saringan" });

    // Staf dapur juga boleh melihat daftar pesanan (Staf = semua peran).
    const saringStatus = await request(app)
      .get("/api/orders?status=PREPARING")
      .set("Cookie", cookieDapur);
    expect(saringStatus.status).toBe(200);
    expect(saringStatus.body.orders.map((o: { id: number }) => o.id)).toEqual([idTiga]);

    const belumDibayar = await request(app)
      .get("/api/orders?unpaid=true")
      .set("Cookie", cookieKasir);
    expect(belumDibayar.status).toBe(200);
    expect(belumDibayar.body.orders.map((o: { id: number }) => o.id)).toEqual([idTiga]);

    const hariIni = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());
    const tanggal = await request(app)
      .get(`/api/orders?from=${hariIni}&to=${hariIni}`)
      .set("Cookie", cookieKasir);
    expect(tanggal.status).toBe(200);
    expect(tanggal.body.orders).toHaveLength(3);

    const kosong = await request(app)
      .get("/api/orders?from=2020-01-01&to=2020-01-01")
      .set("Cookie", cookieKasir);
    expect(kosong.status).toBe(200);
    expect(kosong.body.orders).toHaveLength(0);
  });
});
