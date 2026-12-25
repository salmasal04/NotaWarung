import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-MENU-03: kategori menu", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test"),
      akunDummy(["KITCHEN"], 3, "dapur@notawarung.test")
    ];
    fake.categories = [
      { id: 1, name: "Minuman", sortOrder: 2 },
      { id: 2, name: "Makanan", sortOrder: 1 }
    ];
  });

  async function masuk(app: ReturnType<typeof createApp>, email: string): Promise<string> {
    const res = await request(app).post("/api/auth/login").send({ email, password: SANDI });
    expect(res.status).toBe(200);
    return (res.headers["set-cookie"]?.[0] as string).split(";")[0];
  }

  it("FR-MENU-03 & FR-USR-02: semua staf dapat membaca; hanya OWNER yang dapat membuat kategori", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookiePemilik = await masuk(app, "pemilik@notawarung.test");
    const cookieKasir = await masuk(app, "kasir@notawarung.test");
    const cookieDapur = await masuk(app, "dapur@notawarung.test");

    expect((await request(app).get("/api/categories")).status).toBe(401);

    for (const cookie of [cookieKasir, cookieDapur, cookiePemilik]) {
      const baca = await request(app).get("/api/categories").set("Cookie", cookie);
      expect(baca.status).toBe(200);
      expect(baca.body.categories.map((k: { name: string }) => k.name)).toEqual([
        "Makanan",
        "Minuman"
      ]);
    }

    const kasirBuat = await request(app)
      .post("/api/categories")
      .set("Cookie", cookieKasir)
      .send({ name: "Camilan" });
    expect(kasirBuat.status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/categories")
          .set("Cookie", cookieDapur)
          .send({ name: "Camilan" })
      ).status
    ).toBe(403);

    const validasi = await request(app)
      .post("/api/categories")
      .set("Cookie", cookiePemilik)
      .send({ name: "  ", sortOrder: -1 });
    expect(validasi.status).toBe(400);

    const buat = await request(app)
      .post("/api/categories")
      .set("Cookie", cookiePemilik)
      .send({ name: "Camilan", sortOrder: 3 });
    expect(buat.status).toBe(201);
    expect(buat.body.category).toMatchObject({ name: "Camilan", sortOrder: 3 });

    const ganda = await request(app)
      .post("/api/categories")
      .set("Cookie", cookiePemilik)
      .send({ name: "Camilan" });
    expect(ganda.status).toBe(409);
    expect(ganda.body.error).toBe("CATEGORY_EXISTS");
  });

  it("FR-MENU-03: OWNER memasukkan menu ke kategori dan memvalidasi kategori", async () => {
    const app = createApp(buatKontekst(fake, "lengkap.json"));
    const cookiePemilik = await masuk(app, "pemilik@notawarung.test");
    const cookieKasir = await masuk(app, "kasir@notawarung.test");

    const buat = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Pisang Goreng", price: 8000, categoryId: 2 });
    expect(buat.status).toBe(201);
    expect(buat.body.item.categoryId).toBe(2);
    const id = buat.body.item.id as number;

    const pindah = await request(app)
      .patch(`/api/menu/${id}`)
      .set("Cookie", cookiePemilik)
      .send({ categoryId: 1 });
    expect(pindah.status).toBe(200);
    expect(pindah.body.item.categoryId).toBe(1);

    const kategoriHilang = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Yatim", price: 9000, categoryId: 999 });
    expect(kategoriHilang.status).toBe(400);
    expect(kategoriHilang.body.error).toBe("CATEGORY_NOT_FOUND");

    // Staf non-OWNER tetap tidak boleh mengubah kategori menu.
    const kasir = await request(app)
      .patch(`/api/menu/${id}`)
      .set("Cookie", cookieKasir)
      .send({ categoryId: 2 });
    expect(kasir.status).toBe(403);
  });

  it("FR-MENU-03 & FR-CFG-02: produk tanpa fitur kategori mengembalikan 404 dan menolak categoryId", async () => {
    const app = createApp(buatKontekst(fake, "mini.json"));
    const cookiePemilik = await masuk(app, "pemilik@notawarung.test");

    // Endpoint fitur yang tidak aktif tidak didaftarkan sama sekali (FR-CFG-02).
    expect((await request(app).get("/api/categories")).status).toBe(404);
    expect((await request(app).get("/api/categories").set("Cookie", cookiePemilik)).status).toBe(
      404
    );
    expect(
      (
        await request(app)
          .post("/api/categories")
          .set("Cookie", cookiePemilik)
          .send({ name: "Camilan" })
      ).status
    ).toBe(404);

    const menu = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Mini", price: 10000, categoryId: 1 });
    expect(menu.status).toBe(404);
    expect(menu.body.error).toBe("FEATURE_DISABLED");

    // Tanpa categoryId tetap bisa membuat menu di produk Mini.
    const tanpaKategori = await request(app)
      .post("/api/menu")
      .set("Cookie", cookiePemilik)
      .send({ name: "Menu Mini", price: 10000 });
    expect(tanpaKategori.status).toBe(201);
  });
});
