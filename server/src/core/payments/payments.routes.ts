import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { CatatPembayaranSchema, catatPembayaran } from "./payments.service.js";

export function buatRouterPayments(ctx: AppContext): Router {
  const router = Router();

  router.post(
    "/api/orders/:id/payments",
    requireAuth(ctx),
    requireRole("CASHIER", "OWNER"),
    async (req, res, next) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "ID pesanan tidak valid" });
          return;
        }
        const masukan = CatatPembayaranSchema.parse(req.body);
        res.status(201).json({ payment: await catatPembayaran(ctx, id, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "Data pembayaran tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
