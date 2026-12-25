import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { AppContext } from "../../config/context.js";
import { cariStaffAktif, type StaffAuth } from "./auth.service.js";
import { NAMA_COOKIE, verifikasiTokenSesi } from "./session.js";

declare global {
  namespace Express {
    interface Request {
      staff?: StaffAuth;
    }
  }
}

export function requireAuth(ctx: AppContext): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = req.cookies?.[NAMA_COOKIE] as string | undefined;
    const sesi = token ? verifikasiTokenSesi(token, ctx.sessionSecret) : null;
    if (!sesi) {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Sesi tidak valid atau kedaluwarsa" });
      return;
    }
    try {
      const staff = await cariStaffAktif(ctx, sesi.staffId);
      if (!staff) {
        res.status(401).json({ error: "UNAUTHORIZED", message: "Sesi tidak valid atau kedaluwarsa" });
        return;
      }
      req.staff = staff;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireRole(...peran: StaffAuth["peran"][number][]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.staff) {
      res.status(401).json({ error: "UNAUTHORIZED", message: "Harus login terlebih dahulu" });
      return;
    }
    const diizinkan = req.staff.peran.some((p) => peran.includes(p));
    if (!diizinkan) {
      res.status(403).json({ error: "FORBIDDEN", message: "Peran tidak memiliki akses" });
      return;
    }
    next();
  };
}
