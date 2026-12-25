import { Router } from "express";
import { ZodError } from "zod";
import type { AppContext } from "../../config/context.js";
import { KesalahanAuth, LoginSchema, login } from "./auth.service.js";
import { requireAuth } from "./auth.middleware.js";
import { NAMA_COOKIE, opsiCookie } from "./session.js";

export function buatRouterAuth(ctx: AppContext): Router {
  const router = Router();
  const auth = requireAuth(ctx);

  router.post("/api/auth/login", async (req, res, next) => {
    try {
      const masukan = LoginSchema.parse(req.body);
      const { staff, token } = await login(ctx, masukan);
      res.cookie(NAMA_COOKIE, token, opsiCookie(req));
      res.json({ staff });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "Masukan login tidak valid" });
        return;
      }
      if (err instanceof KesalahanAuth) {
        res.status(err.status).json({ error: err.kode, message: err.message });
        return;
      }
      next(err);
    }
  });

  router.get("/api/auth/me", auth, (req, res) => {
    if (!req.staff) {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Belum login" });
      return;
    }
    res.json({ staff: req.staff });
  });

  router.post("/api/auth/logout", (req, res) => {
    res.clearCookie(NAMA_COOKIE, opsiCookie(req));
    res.json({ ok: true });
  });

  return router;
}
