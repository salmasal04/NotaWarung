import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadProductConfig } from "../src/config/loadConfig.js";

const KONFIGURASI_ASLI = process.env.PRODUCT_CONFIG;

afterEach(() => {
  if (KONFIGURASI_ASLI === undefined) delete process.env.PRODUCT_CONFIG;
  else process.env.PRODUCT_CONFIG = KONFIGURASI_ASLI;
});

describe("FR-CFG-01: pemuat dan validator konfigurasi produk", () => {
  it("FR-CFG-01: menolak Bayar di Akhir tanpa Nomor Meja dan menyebut batasan C1", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "notawarung-cfg-"));
    const berkas = path.join(folder, "salah.json");
    fs.writeFileSync(
      berkas,
      JSON.stringify({
        produk: "Uji Salah",
        fitur: {
          kategoriMenu: false,
          penandaPesanan: ["NOMOR_TELEPON"],
          layarDapur: false,
          metodeBayar: ["TUNAI"],
          waktuBayar: "DI_AKHIR",
          eksporCsv: false
        }
      })
    );
    process.env.PRODUCT_CONFIG = berkas;

    expect(() => loadProductConfig()).toThrow(/C1/);
    expect(() => loadProductConfig()).toThrow(/Bayar di Akhir membutuhkan Nomor Meja/);

    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("FR-CFG-01: menolak berkas yang hilang atau bentuknya tidak valid", () => {
    process.env.PRODUCT_CONFIG = path.join(os.tmpdir(), "notawarung-tidak-ada.json");
    expect(() => loadProductConfig()).toThrow(/tidak ditemukan/);

    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "notawarung-cfg-"));
    const berkas = path.join(folder, "rusak.json");
    fs.writeFileSync(berkas, JSON.stringify({ produk: "Uji Rusak", fitur: { waktuBayar: "KAPAN_KAPAN" } }));
    process.env.PRODUCT_CONFIG = berkas;
    expect(() => loadProductConfig()).toThrow(/Konfigurasi produk tidak valid/);

    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("FR-CFG-01: ketiga konfigurasi produk resmi lolos validasi", () => {
    for (const nama of ["mini.json", "dapur.json", "lengkap.json"]) {
      process.env.PRODUCT_CONFIG = nama;
      const config = loadProductConfig();
      expect(config.produk).toMatch(/^NotaWarung /);
      expect(config.fitur.metodeBayar.length).toBeGreaterThan(0);
    }
  });
});
