import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-MENU / FR-ORD-04: menu dan ubah item pesanan", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test"),
      akunDummy(["KITCHEN"], 3, "dapur@notawarung.test")
    ];
    fake.menuItems = [
      { id: 1, name: "Nasi Goreng Kampung", price: 15000, soldOut: false },
      { id: 2, name: "Es Teh Manis", price: 5000, soldOut: false },
      { id: 3, name: "Kopi Hitam", price: 6000, soldOut: true }
    ];
  });

  async function masuk(email: string): Promise<string> {
    const res = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  it("FR-MENU-01 & FR-USR-02: OWNER dapat menambah, mengubah, dan menghapus menu", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");
    const cookieKasir = await masuk("kasir@notawarung.test");

    expect((await request(app).get("/api/menu")).status).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/menu")
          .set("Cookie", cookieKasir)
          .send({ name: "Menu Kasir", price: 10000 })
      ).status
    ).toBe(403);

    const validasi = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Harga Salah", price: 1000.5 });
    expect(validasi.status).toBe(400);

    const buat = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Bakwan", price: 12000, description: "Gorengan" });
    expect(buat.status).toBe(201);
    expect(buat.body.item).toMatchObject({
      name: "Bakwan",
      price: 12000,
      description: "Gorengan"
    });
    const idBaru = buat.body.item.id as number;

    const ubah = await request(app)
      .patch(`/api/menu/${idBaru}`)
      .set("Cookie", cookiePemilik)
      .send({ name: "Bakwan Spesial", price: 14000 });
    expect(ubah.status).toBe(200);
    expect(ubah.body.item).toMatchObject({ name: "Bakwan Spesial", price: 14000 });

    const hapus = await request(app)
      .delete(`/api/menu/${idBaru}`)
      .set("Cookie", cookiePemilik);
    expect(hapus.status).toBe(200);
    expect(fake.menuItems.some((m) => m.id === idBaru)).toBe(false);
  });

  it("FR-MENU-01: menu yang pernah dipesan tidak dapat dihapus, harus ditandai habis", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");
    const cookieKasir = await masuk("kasir@notawarung.test");

    const pesanan = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 1, quantity: 1 }] });
    expect(pesanan.status).toBe(201);

    const hapus = await request(app).delete("/api/menu/1").set("Cookie", cookiePemilik);
    expect(hapus.status).toBe(409);
    expect(hapus.body.error).toBe("MENU_HAS_ORDERS");
    expect(fake.menuItems.some((m) => m.id === 1)).toBe(true);

    const habis = await request(app)
      .patch("/api/menu/1")
      .set("Cookie", cookiePemilik)
      .send({ soldOut: true });
    expect(habis.status).toBe(200);
    expect(habis.body.item.soldOut).toBe(true);
  });

  it("FR-MENU-02: staf dapat menandai habis/tersedia; menu habis tidak bisa dipesan", async () => {
    const app = createApp(buatKontekst(fake));
    const cookieKasir = await masuk("kasir@notawarung.test");

    const habis = await request(app)
      .patch("/api/menu/2")
      .set("Cookie", cookieKasir)
      .send({ soldOut: true });
    expect(habis.status).toBe(200);
    expect(habis.body.item.soldOut).toBe(true);

    const ditolak = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 2, quantity: 1 }] });
    expect(ditolak.status).toBe(400);
    expect(ditolak.body.error).toBe("MENU_SOLD_OUT");
    expect(ditolak.body.message).toBe("Menu sedang habis");

    const ubahNama = await request(app)
      .patch("/api/menu/2")
      .set("Cookie", cookieKasir)
      .send({ name: "Nama Baru" });
    expect(ubahNama.status).toBe(403);

    const tersedia = await request(app)
      .patch("/api/menu/2")
      .set("Cookie", cookieKasir)
      .send({ soldOut: false });
    expect(tersedia.status).toBe(200);

    const berhasil = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 2, quantity: 1 }] });
    expect(berhasil.status).toBe(201);
    expect(berhasil.body.order.total).toBe(5000);
  });

  it("FR-ORD-04: menambah, mengurangi, dan menghapus item serta menghitung ulang total", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");
    const cookieKasir = await masuk("kasir@notawarung.test");

    const dibuat = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 1, quantity: 2 }] });
    expect(dibuat.status).toBe(201);
    expect(dibuat.body.order.total).toBe(30000);
    const id = dibuat.body.order.id as number;

    // Tambah item dan ubah jumlah.
    const ditambah = await request(app)
      .patch(`/api/orders/${id}`)
      .set("Cookie", cookieKasir)
      .send({
        items: [
          { menuItemId: 1, quantity: 3 },
          { menuItemId: 2, quantity: 1 }
        ]
      });
    expect(ditambah.status).toBe(200);
    expect(ditambah.body.order.total).toBe(50000);
    expect(ditambah.body.order.items).toHaveLength(2);

    // Harga menu berubah setelah pesanan dibuat: harga satuan item lama dipertahankan.
    await request(app)
      .patch("/api/menu/1")
      .set("Cookie", cookiePemilik)
      .send({ price: 20000 });
    const dikurangi = await request(app)
      .patch(`/api/orders/${id}`)
      .set("Cookie", cookieKasir)
      .send({ items: [{ menuItemId: 1, quantity: 2 }] });
    expect(dikurangi.status).toBe(200);
    expect(dikurangi.body.order.total).toBe(30000);
    expect(dikurangi.body.order.items).toHaveLength(1);
    expect(dikurangi.body.order.items[0].unitPrice).toBe(15000);

    // Hapus item lama, ganti item lain.
    const diganti = await request(app)
      .patch(`/api/orders/${id}`)
      .set("Cookie", cookieKasir)
      .send({ items: [{ menuItemId: 2, quantity: 1 }] });
    expect(diganti.status).toBe(200);
    expect(diganti.body.order.total).toBe(5000);
  });

  it("FR-MENU-01: URL foto menerima path lokal/http(s) dan menolak skema berbahaya", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");

    const lokal = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Foto Lokal", price: 10000, photoUrl: " /images/contoh.jpg " });
    expect(lokal.status).toBe(201);
    expect(lokal.body.item.photoUrl).toBe("/images/contoh.jpg");

    const eksternal = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({
        name: "Menu Foto Eksternal",
        price: 12000,
        photoUrl: "https://cdn.contoh.test/foto.webp?v=1"
      });
    expect(eksternal.status).toBe(201);
    expect(eksternal.body.item.photoUrl).toBe("https://cdn.contoh.test/foto.webp?v=1");

    const kosong = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Tanpa Foto", price: 9000, photoUrl: "   " });
    expect(kosong.status).toBe(201);
    expect(kosong.body.item.photoUrl).toBeNull();

    const berbahaya = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Foto Salah", price: 9000, photoUrl: "javascript:alert(1)" });
    expect(berbahaya.status).toBe(400);

    const berbagi = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({
        name: "Menu Foto Berbagi",
        price: 9000,
        photoUrl: "https://share.google/nVXeP5HEmV8Mvq84J"
      });
    expect(berbagi.status).toBe(400);
    expect(berbagi.body.message).toMatch(/halaman berbagi/i);
  });

  it("FR-ORD-04: menolak ubah item jika sudah dibayar, bukan NEW, kosong, atau peran salah", async () => {
    const app = createApp(buatKontekst(fake));
    const cookieKasir = await masuk("kasir@notawarung.test");
    const cookieDapur = await masuk("dapur@notawarung.test");

    const dibuat = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 1, quantity: 1 }] });
    const id = dibuat.body.order.id as number;

    expect(
      (
        await request(app)
          .patch(`/api/orders/${id}`)
          .send({ items: [{ menuItemId: 2, quantity: 1 }] })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .patch(`/api/orders/${id}`)
          .set("Cookie", cookieDapur)
          .send({ items: [{ menuItemId: 2, quantity: 1 }] })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/orders/${id}`)
          .set("Cookie", cookieKasir)
          .send({ items: [] })
      ).status
    ).toBe(400);

    const bayar = await request(app)
      .post(`/api/orders/${id}/payments`)
      .set("Cookie", cookieKasir)
      .send({ method: "CASH", amount: 15000, cashReceived: 15000 });
    expect(bayar.status).toBe(201);

    const setelahBayar = await request(app)
      .patch(`/api/orders/${id}`)
      .set("Cookie", cookieKasir)
      .send({ items: [{ menuItemId: 2, quantity: 1 }] });
    expect(setelahBayar.status).toBe(409);
    expect(setelahBayar.body.error).toBe("ORDER_ALREADY_PAID");

    const kedua = await request(app)
      .post("/api/orders")
      .set("Cookie", cookieKasir)
      .send({ channel: "DINE_IN", nomorMeja: "1", items: [{ menuItemId: 1, quantity: 1 }] });
    const idKedua = kedua.body.order.id as number;
    const maju = await request(app)
      .post(`/api/orders/${idKedua}/status`)
      .set("Cookie", cookieKasir)
      .send({ status: "PREPARING" });
    expect(maju.status).toBe(200);

    const bukanNew = await request(app)
      .patch(`/api/orders/${idKedua}`)
      .set("Cookie", cookieKasir)
      .send({ items: [{ menuItemId: 2, quantity: 1 }] });
    expect(bukanNew.status).toBe(409);
    expect(bukanNew.body.error).toBe("ORDER_NOT_EDITABLE");
  });
});
