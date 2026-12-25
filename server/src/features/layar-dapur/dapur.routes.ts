import { Router } from "express";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../../core/auth/auth.middleware.js";
import { daftarPesananDapur } from "./dapur.service.js";

// FR-KDS-01/02 & FR-CFG-02: modul Layar Dapur hanya didaftarkan bila layarDapur aktif.
// Penandaan "Disajikan" memakai endpoint inti POST /api/orders/{id}/status (FR-ORD-03).
export function buatRouterLayarDapur(ctx: AppContext): Router {
  const router = Router();

  router.get(
    "/api/kitchen/orders",
    requireAuth(ctx),
    requireRole("KITCHEN", "CASHIER", "OWNER"),
    async (_req, res, next) => {
      try {
        res.json({ orders: await daftarPesananDapur(ctx) });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
