import { Router, type RequestHandler } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { RentangLaporanSchema } from "./reports.schema.js";
import { eksporPesananCsv, laporanPenjualan } from "./reports.service.js";

export function buatRouterReports(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  // FR-CFG-2: endpoint milik fitur yang tidak aktif menjawab 404, sebelum pengecekan sesi.
  const hanyaJikaEksporCsvAktif: RequestHandler = (_req, res, next) => {
    if (!ctx.fitur.eksporCsv) {
      res.status(404).json({ error: "FEATURE_DISABLED", message: "Fitur ekspor CSV tidak aktif" });
      return;
    }
    next();
  };

  // FR-REP-1 & FR-REP-2: laporan penjualan (Inti, aktif di semua produk), Pemilik (OWNER) saja.
  router.get("/api/reports/sales", auth, requireRole("OWNER"), async (req, res, next) => {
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
  });

  // FR-REP-3: ekspor CSV (EksporCSV, Must), Pemilik (OWNER) saja.
  router.get(
    "/api/reports/orders.csv",
    hanyaJikaEksporCsvAktif,
    auth,
    requireRole("OWNER"),
    async (req, res, next) => {
      try {
        const rentang = RentangLaporanSchema.parse(req.query);
        const csv = await eksporPesananCsv(ctx, rentang);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="pesanan-${rentang.from}-${rentang.to}.csv"`
        );
        res.send(csv);
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "INVALID_DATE_RANGE", message: "Rentang tanggal tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
