import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { BuatMenuSchema, buatMenu, daftarMenu } from "./menu.service.js";

export function buatRouterMenu(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.get("/api/menu-items", auth, async (_req, res, next) => {
    try {
      res.json({ items: await daftarMenu(ctx) });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/api/menu-items",
    auth,
    requireRole("OWNER"),
    async (req, res, next) => {
      try {
        const masukan = BuatMenuSchema.parse(req.body);
        res.status(201).json({ item: await buatMenu(ctx, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "Data menu tidak valid" });
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
