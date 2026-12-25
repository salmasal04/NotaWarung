import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { BATASAN_ANTARFITUR } from "./batasanFitur.js";

const ProductConfigSchema = z.object({
  produk: z.string().min(1),
  fitur: z.object({
    kategoriMenu: z.boolean(),
    penandaPesanan: z.array(z.enum(["NOMOR_MEJA", "NOMOR_TELEPON"])).min(1),
    layarDapur: z.boolean(),
    metodeBayar: z.array(z.enum(["TUNAI", "QRIS", "TRANSFER"])).min(1),
    waktuBayar: z.enum(["DI_AWAL", "DI_AKHIR"]),
    eksporCsv: z.boolean()
  })
});

export type ProductConfig = z.infer<typeof ProductConfigSchema>;

export function loadProductConfig(): ProductConfig {
  const configFile = process.env.PRODUCT_CONFIG || "mini.json";
  // Terima nama berkas ("mini.json"), path relatif ("config/products/mini.json" / "products/mini.json"),
  // atau path absolut. CWD bisa berada di server/ (dev) atau root repo/container (produksi).
  const kandidat = path.isAbsolute(configFile)
    ? [configFile]
    : Array.from(
        new Set([
          path.resolve(process.cwd(), configFile),
          path.resolve(process.cwd(), "..", configFile),
          path.resolve(process.cwd(), "config", "products", configFile),
          path.resolve(process.cwd(), "..", "config", "products", configFile),
          path.resolve("/app", configFile),
          path.resolve("/app", "config", "products", configFile)
        ])
      );
  const resolvedPath = kandidat.find((p) => fs.existsSync(p));

  if (!resolvedPath) {
    throw new Error(`Berkas konfigurasi produk tidak ditemukan: ${configFile}`);
  }

  const raw = fs.readFileSync(resolvedPath, "utf-8");
  const parsedJson = JSON.parse(raw);
  const result = ProductConfigSchema.safeParse(parsedJson);

  if (!result.success) {
    throw new Error(
      `Konfigurasi produk tidak valid (${resolvedPath}): ${result.error.message}`
    );
  }

  for (const aturan of BATASAN_ANTARFITUR) {
    if (!aturan.berlaku(result.data.fitur)) {
      throw new Error(
        `Konfigurasi produk tidak valid (${resolvedPath}): melanggar batasan ${aturan.id} — ${aturan.deskripsi}`
      );
    }
  }

  return result.data;
}