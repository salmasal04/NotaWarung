import type { ProductConfig } from "./loadConfig.js";

// Aturan batasan antarfitur diletakkan di sini sebagai data/aturan, bukan di logika bisnis
// (AGENTS.md aturan 4; pemetaan ke SRS bagian 4.2 ada di docs/planning/catatan-ketidaksesuaian.md).

export type KanalSrs = "DINE_IN" | "TAKEAWAY" | "DELIVERY";
export type MetodeSrs = "CASH" | "QRIS" | "BANK_TRANSFER";

export const METODE_DARI_KONFIG: Record<ProductConfig["fitur"]["metodeBayar"][number], MetodeSrs> = {
  TUNAI: "CASH",
  QRIS: "QRIS",
  TRANSFER: "BANK_TRANSFER"
};

export interface BatasanFitur {
  id: string;
  deskripsi: string;
  berlaku: (fitur: ProductConfig["fitur"]) => boolean;
}

export const BATASAN_ANTARFITUR: BatasanFitur[] = [
  {
    // SRS 4.2 C1: Bayar di Akhir membutuhkan Nomor Meja.
    id: "C1",
    deskripsi: "Bayar di Akhir membutuhkan Nomor Meja",
    berlaku: (fitur) =>
      fitur.waktuBayar !== "DI_AKHIR" || fitur.penandaPesanan.includes("NOMOR_MEJA")
  },
  {
    // SRS 4.2 C2: Layar Dapur membutuhkan penanda pesanan (Nomor Meja atau Nomor Telepon).
    id: "C2",
    deskripsi: "Layar Dapur membutuhkan Nomor Meja atau Nomor Telepon",
    berlaku: (fitur) => !fitur.layarDapur || fitur.penandaPesanan.length > 0
  }
];

export function kanalDiizinkan(fitur: ProductConfig["fitur"], kanal: KanalSrs): boolean {
  if (kanal === "DINE_IN") return fitur.penandaPesanan.includes("NOMOR_MEJA");
  return fitur.penandaPesanan.includes("NOMOR_TELEPON");
}

export function metodeDiizinkan(fitur: ProductConfig["fitur"], metode: MetodeSrs): boolean {
  return Object.entries(METODE_DARI_KONFIG).some(
    ([konfigurasi, srs]) => srs === metode && fitur.metodeBayar.includes(konfigurasi as never)
  );
}
