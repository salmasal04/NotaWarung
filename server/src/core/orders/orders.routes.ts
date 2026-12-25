import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  BuatOrderSchema,
  FilterOrderSchema,
  UbahItemOrderSchema,
  UbahStatusSchema,
  buatOrder,
  daftarOrder,
  ubahItemOrder,
  ubahStatus
} from "./orders.service.js";

function idDariParam(valor: string): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function buatRouterOrders(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.get(
    "/api/orders",
    auth,
    requireRole("CASHIER", "OWNER", "KITCHEN"),
    async (req, res, next) => {
      try {
        const filter = FilterOrderSchema.parse(req.query);
        res.json({ orders: await daftarOrder(ctx, filter) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "Filter pesanan tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  router.post(
    "/api/orders",
    auth,
    requireRole("CASHIER", "OWNER"),
    async (req, res, next) => {
      try {
        const masukan = BuatOrderSchema.parse(req.body);
        res.status(201).json({ order: await buatOrder(ctx, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "Data pesanan tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  router.patch(
    "/api/orders/:id",
    auth,
    requireRole("CASHIER", "OWNER"),
    async (req, res, next) => {
      try {
        const id = idDariParam(req.params.id);
        if (!id) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "ID pesanan tidak valid" });
          return;
        }
        const masukan = UbahItemOrderSchema.parse(req.body);
        res.json({ order: await ubahItemOrder(ctx, id, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: err.issues[0]?.message ?? "Data item pesanan tidak valid"
          });
          return;
        }
        next(err);
      }
    }
  );

  router.post(
    "/api/orders/:id/status",
    auth,
    requireRole("CASHIER", "OWNER", "KITCHEN"),
    async (req, res, next) => {
      try {
        const id = idDariParam(req.params.id);
        if (!id) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "ID pesanan tidak valid" });
          return;
        }
        const masukan = UbahStatusSchema.parse(req.body);
        res.json({ order: await ubahStatus(ctx, id, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "Data status tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
