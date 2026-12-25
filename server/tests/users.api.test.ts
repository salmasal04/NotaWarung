import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";

describe("FR-USR-01 / FR-USR-02: manajemen akun staf", () => {
  let fake: FakePrisma;

  beforeEach(() => {
    fake = new FakePrisma();
    fake.staff = [
      akunDummy(["OWNER"], 1, "pemilik@notawarung.test"),
      akunDummy(["CASHIER"], 2, "kasir@notawarung.test")
    ];
  });

  async function masuk(email: string, password = SANDI): Promise<string> {
    const res = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email, password });
    expect(res.status).toBe(200);
    const cookie = res.headers["set-cookie"]?.[0] as string;
    expect(cookie).toContain("HttpOnly");
    return cookie.split(";")[0];
  }

  it("FR-USR-01 & FR-USR-02: hanya OWNER yang dapat melihat, membuat, dan mengubah akun", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");
    const cookieKasir = await masuk("kasir@notawarung.test");

    expect((await request(app).get("/api/users")).status).toBe(401);
    expect((await request(app).get("/api/users").set("Cookie", cookieKasir)).status).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/users")
          .set("Cookie", cookieKasir)
          .send({ name: "X", email: "x@example.com", password: "Rahasia123!", roles: ["CASHIER"] })
      ).status
    ).toBe(403);
    expect(
      (await request(app).patch("/api/users/2").set("Cookie", cookieKasir).send({ active: false }))
        .status
    ).toBe(403);

    const daftar = await request(app).get("/api/users").set("Cookie", cookiePemilik);
    expect(daftar.status).toBe(200);
    expect(daftar.body.users).toHaveLength(2);
    expect(daftar.body.users[0]).not.toHaveProperty("passwordHash");
  });

  it("FR-USR-01: membuat akun, menolak email ganda, dan akun baru dapat login", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");

    const buat = await request(app)
      .post("/api/users")
      .set("Cookie", cookiePemilik)
      .send({
        name: "Kasir Baru",
        email: "BARU@notawarung.test",
        password: "Rahasia123!",
        roles: ["CASHIER"]
      });
    expect(buat.status).toBe(201);
    expect(buat.body.user).toMatchObject({
      name: "Kasir Baru",
      email: "baru@notawarung.test",
      roles: ["CASHIER"],
      active: true
    });
    expect(buat.body.user).not.toHaveProperty("passwordHash");

    const ganda = await request(app)
      .post("/api/users")
      .set("Cookie", cookiePemilik)
      .send({
        name: "Duplikat",
        email: "baru@notawarung.test",
        password: "Rahasia123!",
        roles: ["CASHIER"]
      });
    expect(ganda.status).toBe(409);
    expect(ganda.body.error).toBe("EMAIL_TAKEN");

    const cookieBaru = await masuk("baru@notawarung.test", "Rahasia123!");
    const saya = await request(app).get("/api/auth/me").set("Cookie", cookieBaru);
    expect(saya.status).toBe(200);
    expect(saya.body.staff).toMatchObject({ email: "baru@notawarung.test", peran: ["CASHIER"] });
  });

  it("FR-USR-01: mengubah akun dan menonaktifkannya langsung membatalkan sesi & login", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");

    const dibuat = await request(app)
      .post("/api/users")
      .set("Cookie", cookiePemilik)
      .send({
        name: "Staf Dua Peran",
        email: "dua@notawarung.test",
        password: "Rahasia123!",
        roles: ["CASHIER"]
      });
    const id = dibuat.body.user.id as number;
    const cookieStaf = await masuk("dua@notawarung.test", "Rahasia123!");

    const ubah = await request(app)
      .patch(`/api/users/${id}`)
      .set("Cookie", cookiePemilik)
      .send({ name: "Staf Diubah", roles: ["CASHIER", "KITCHEN"], active: false });
    expect(ubah.status).toBe(200);
    expect(ubah.body.user).toMatchObject({
      name: "Staf Diubah",
      roles: ["CASHIER", "KITCHEN"],
      active: false
    });

    const sesiLama = await request(app).get("/api/auth/me").set("Cookie", cookieStaf);
    expect(sesiLama.status).toBe(401);
    const loginLagi = await request(app)
      .post("/api/auth/login")
      .send({ email: "dua@notawarung.test", password: "Rahasia123!" });
    expect(loginLagi.status).toBe(401);
  });

  it("FR-USR-01: validasi masukan dan larangan menonaktifkan diri sendiri", async () => {
    const app = createApp(buatKontekst(fake));
    const cookiePemilik = await masuk("pemilik@notawarung.test");

    const salah = await request(app)
      .post("/api/users")
      .set("Cookie", cookiePemilik)
      .send({ name: "", email: "bukan-email", password: "123", roles: [] });
    expect(salah.status).toBe(400);

    const diri = await request(app)
      .patch("/api/users/1")
      .set("Cookie", cookiePemilik)
      .send({ active: false });
    expect(diri.status).toBe(409);
    expect(diri.body.error).toBe("CANNOT_DEACTIVATE_SELF");
  });
});
