import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  BuatMenuSchema,
  UbahMenuSchema,
  buatMenu,
  daftarMenu,
  hapusMenu,
  ubahMenu
} from "./menu.service.js";

function idDariParam(valor: string): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function buatRouterMenu(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  // SRS 7.2 memakai /api/menu; /api/menu-items dipertahankan sebagai alias kompatibel.
  const awalan = ["/api/menu", "/api/menu-items"];

  for (const dasar of awalan) {
    router.get(dasar, auth, async (_req, res, next) => {
      try {
        res.json({ items: await daftarMenu(ctx) });
      } catch (err) {
        next(err);
      }
    });

    router.post(dasar, auth, requireRole("OWNER"), async (req, res, next) => {
      try {
        const masukan = BuatMenuSchema.parse(req.body);
        res.status(201).json({ item: await buatMenu(ctx, masukan) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: err.issues[0]?.message ?? "Data menu tidak valid"
          });
          return;
        }
        next(err);
      }
    });

    router.patch(`${dasar}/:id`, auth, async (req, res, next) => {
      try {
        const id = idDariParam(req.params.id);
        if (!id) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "ID menu tidak valid" });
          return;
        }
        const masukan = UbahMenuSchema.parse(req.body);
        const bolehUbahSemua = req.staff?.peran.includes("OWNER") ?? false;
        res.json({ item: await ubahMenu(ctx, id, masukan, bolehUbahSemua) });
      } catch (err) {
        if (err instanceof ZodError) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: err.issues[0]?.message ?? "Data menu tidak valid"
          });
          return;
        }
        next(err);
      }
    });

    router.delete(dasar + "/:id", auth, requireRole("OWNER"), async (req, res, next) => {
      try {
        const id = idDariParam(req.params.id);
        if (!id) {
          res.status(400).json({ error: "VALIDATION_ERROR", message: "ID menu tidak valid" });
          return;
        }
        await hapusMenu(ctx, id);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
  }

  return router;
}
