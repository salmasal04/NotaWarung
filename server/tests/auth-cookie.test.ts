import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { FakePrisma, akunDummy, buatKontekst } from "./helpers.js";

const SANDI = "Sandi123!";
const ENV_YANG_DIATUR = [
  "TRUST_PROXY",
  "COOKIE_SAMESITE",
  "COOKIE_SECURE",
  "CLIENT_ORIGIN",
  "CORS_ORIGIN"
];

describe("FR-USR-02 / sesi cookie, HTTPS proxy & CORS", () => {
  let envAwal: Record<string, string | undefined>;
  let fake: FakePrisma;

  beforeEach(() => {
    envAwal = Object.fromEntries(ENV_YANG_DIATUR.map((k) => [k, process.env[k]]));
    for (const k of ENV_YANG_DIATUR) delete process.env[k];
    fake = new FakePrisma();
    fake.staff = [akunDummy(["OWNER"], 1, "pemilik@notawarung.test")];
  });

  afterEach(() => {
    for (const k of ENV_YANG_DIATUR) {
      if (envAwal[k] === undefined) delete process.env[k];
      else process.env[k] = envAwal[k];
    }
  });

  it("POST /api/auth/login mengembalikan 401 AUTH_INVALID bila akun belum di-seed", async () => {
    fake.staff = [];
    const res = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email: "pemilik@notawarung.test", password: SANDI });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("AUTH_INVALID");
  });

  it("cookie Secure mengikuti X-Forwarded-Proto: https di balik reverse proxy", async () => {
    const res = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .set("X-Forwarded-Proto", "https")
      .send({ email: "pemilik@notawarung.test", password: SANDI });
    expect(res.status).toBe(200);
    const cookie = (res.headers["set-cookie"] as string[])[0];
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");

    const sesi = await request(createApp(buatKontekst(fake)))
      .get("/api/auth/me")
      .set("Cookie", cookie.split(";")[0])
      .set("X-Forwarded-Proto", "https");
    expect(sesi.status).toBe(200);
    expect(sesi.body.staff.peran).toContain("OWNER");
  });

  it("SameSite=None memaksa Secure; COOKIE_SECURE=false menonaktifkan Secure di HTTP", async () => {
    process.env.COOKIE_SAMESITE = "none";
    const none = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email: "pemilik@notawarung.test", password: SANDI });
    expect((none.headers["set-cookie"] as string[])[0]).toMatch(/SameSite=None/i);
    expect((none.headers["set-cookie"] as string[])[0]).toMatch(/Secure/i);

    delete process.env.COOKIE_SAMESITE;
    process.env.COOKIE_SECURE = "false";
    const http = await request(createApp(buatKontekst(fake)))
      .post("/api/auth/login")
      .send({ email: "pemilik@notawarung.test", password: SANDI });
    expect((http.headers["set-cookie"] as string[])[0]).not.toMatch(/;\s*Secure/i);
  });

  it("CORS mengizinkan origin terdaftar dengan credentials, menolak origin lain & wildcard", async () => {
    process.env.CLIENT_ORIGIN = "https://app.example.com";
    const app = createApp(buatKontekst(fake));
    const diizinkan = await request(app)
      .options("/api/auth/login")
      .set("Origin", "https://app.example.com")
      .set("Access-Control-Request-Method", "POST");
    expect(diizinkan.status).toBe(204);
    expect(diizinkan.headers["access-control-allow-origin"]).toBe("https://app.example.com");
    expect(diizinkan.headers["access-control-allow-credentials"]).toBe("true");
    expect(diizinkan.headers["vary"]).toBe("Origin");

    const ditolak = await request(app)
      .get("/api/config")
      .set("Origin", "https://lain.example.com");
    expect(ditolak.headers["access-control-allow-origin"]).toBeUndefined();

    process.env.CLIENT_ORIGIN = "*";
    const wildcard = await request(createApp(buatKontekst(fake)))
      .get("/api/config")
      .set("Origin", "https://app.example.com");
    expect(wildcard.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
