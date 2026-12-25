import { Router, type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { RentangLaporanSchema } from "./reports.schema.js";
import { laporanPenjualan } from "./reports.service.js";

export function buatRouterReports(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  // FR-REP-01 & FR-REP-02: laporan penjualan (Inti, aktif di semua produk), Pemilik (OWNER) saja.
  // SRS menyebut /api/reports/daily; /api/reports/sales dipertahankan sebagai alias kompatibel.
  const ambilRekap = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rentang = RentangLaporanSchema.parse(req.query);
      res.json(await laporanPenjualan(ctx, rentang));
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ error: "INVALID_DATE_RANGE", message: "Rentang tanggal tidak valid" });
        return;
      }
      next(err);
    }
  };

  router.get("/api/reports/daily", auth, requireRole("OWNER"), ambilRekap);
  router.get("/api/reports/sales", auth, requireRole("OWNER"), ambilRekap);

  return router;
}
