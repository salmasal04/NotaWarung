import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  BuatPenggunaSchema,
  UbahPenggunaSchema,
  buatPengguna,
  daftarPengguna,
  ubahPengguna
} from "./users.service.js";

function idDariParam(valor: string): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function buatRouterUsers(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.get("/api/users", auth, requireRole("OWNER"), async (_req, res, next) => {
    try {
      res.json({ users: await daftarPengguna(ctx) });
    } catch (err) {
      next(err);
    }
  });

  router.post("/api/users", auth, requireRole("OWNER"), async (req, res, next) => {
    try {
      const masukan = BuatPenggunaSchema.parse(req.body);
      res.status(201).json({ user: await buatPengguna(ctx, masukan) });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({
          error: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Data akun staf tidak valid"
        });
        return;
      }
      next(err);
    }
  });

  router.patch("/api/users/:id", auth, requireRole("OWNER"), async (req, res, next) => {
    try {
      const id = idDariParam(req.params.id);
      if (!id) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "ID akun tidak valid" });
        return;
      }
      const masukan = UbahPenggunaSchema.parse(req.body);
      res.json({ user: await ubahPengguna(ctx, id, masukan, req.staff!.id) });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({
          error: "VALIDATION_ERROR",
          message: err.issues[0]?.message ?? "Data akun staf tidak valid"
        });
        return;
      }
      next(err);
    }
  });

  return router;
}
