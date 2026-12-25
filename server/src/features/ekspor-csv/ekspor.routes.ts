import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../../core/auth/auth.middleware.js";
import { RentangLaporanSchema } from "../../core/reports/reports.schema.js";
import { eksporPesananCsv } from "./ekspor.service.js";

// Fitur Ekspor CSV (FR-REP-03): router hanya didaftarkan bila ctx.fitur.eksporCsv aktif.
export function buatRouterEksporCsv(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.get(
    "/api/reports/orders.csv",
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
