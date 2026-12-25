import { z } from "zod";
import { tanggalValid, todayJakarta } from "../../config/waktu.js";

const TanggalSchema = z.string().refine(tanggalValid, "Format tanggal harus YYYY-MM-DD yang valid");

export const RentangLaporanSchema = z
  .object({
    from: TanggalSchema.optional(),
    to: TanggalSchema.optional()
  })
  .transform((v) => {
    const hariIni = todayJakarta();
    return {
      from: v.from ?? v.to ?? hariIni,
      to: v.to ?? v.from ?? hariIni
    };
  })
  .refine((v) => v.from <= v.to, {
    message: "Tanggal mulai tidak boleh setelah tanggal akhir"
  });

export type RentangLaporan = z.infer<typeof RentangLaporanSchema>;
