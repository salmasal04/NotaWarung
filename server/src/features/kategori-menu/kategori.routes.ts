import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../../core/auth/auth.middleware.js";
import { BuatKategoriSchema, buatKategori, daftarKategori } from "./kategori.service.js";

// FR-MENU-03: modul Kategori Menu hanya didaftarkan bila fitur kategoriMenu aktif.
export function buatRouterKategoriMenu(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.get("/api/categories", auth, async (_req, res, next) => {
    try {
      res.json({ categories: await daftarKategori(ctx) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/api/categories", auth, requireRole("OWNER"), async (req, res, next) => {
    try {
      const masukan = BuatKategoriSchema.parse(req.body);
      res.status(201).json({ category: await buatKategori(ctx, masukan) });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({
          error: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Data kategori tidak valid"
        });
        return;
      }
      next(err);
    }
  });

  return router;
}
