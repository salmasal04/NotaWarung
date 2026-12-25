import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response
} from "express";
import cookieParser from "cookie-parser";
import fs from "node:fs";
import path from "node:path";
import type { AppContext } from "./config/context.js";
import { loadProductConfig } from "./config/loadConfig.js";
import { getPrisma } from "./core/db.js";
import { KesalahanDomain } from "./core/errors.js";
import { buatRouterAuth } from "./core/auth/auth.routes.js";
import { buatRouterMenu } from "./core/menu/menu.routes.js";
import { buatRouterOrders } from "./core/orders/orders.routes.js";
import { buatRouterPayments } from "./core/payments/payments.routes.js";
import { buatRouterReports } from "./core/reports/reports.routes.js";
import { buatRouterUsers } from "./core/users/users.routes.js";
import { buatRouterKategoriMenu } from "./features/kategori-menu/kategori.routes.js";
import { buatRouterLayarDapur } from "./features/layar-dapur/dapur.routes.js";
import { buatRouterEksporCsv } from "./features/ekspor-csv/ekspor.routes.js";

function setelanTrustProxy(): boolean | number | string | string[] {
  const mentah = process.env.TRUST_PROXY;
  if (mentah === undefined || mentah.trim() === "") return 1; // satu hop reverse proxy
  const nilai = mentah.trim();
  if (nilai === "0" || nilai.toLowerCase() === "false") return false;
  if (nilai.toLowerCase() === "true") return true;
  if (/^\d+$/.test(nilai)) return Number(nilai);
  return nilai.split(",").map((s) => s.trim()).filter(Boolean);
}

function daftarOriginDiizinkan(): string[] {
  return (process.env.CLIENT_ORIGIN ?? process.env.CORS_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

// CORS hanya diaktifkan bila CLIENT_ORIGIN diisi (frontend & API beda origin).
// Karena autentikasi memakai cookie, wildcard "*" tidak diizinkan.
function middlewareCors(): RequestHandler {
  const diizinkan = daftarOriginDiizinkan();
  if (diizinkan.includes("*")) {
    console.warn('[NotaWarung] CLIENT_ORIGIN="*" tidak didukung untuk sesi cookie; sebutkan origin eksplisit.');
  }
  if (diizinkan.length === 0 || diizinkan.includes("*")) {
    return (_req, _res, next) => next();
  }

  return (req, res, next) => {
    const origin = req.headers.origin?.replace(/\/+$/, "");
    if (origin && diizinkan.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
    }
    next();
  };
}

function redaksiRahasia(teks: string): string {
  return teks.replace(/(postgres(?:ql)?:\/\/)[^\s"'<>]+/gi, "$1***");
}

export function createApp(ctx: AppContext): Express {
  const app = express();
  app.set("trust proxy", setelanTrustProxy());
  app.use(middlewareCors());
  app.use(express.json());
  app.use(cookieParser());

  app.get("/api/config", (_req, res) => {
    res.json({ produk: ctx.produk, fitur: ctx.fitur });
  });

  app.use(buatRouterAuth(ctx));
  app.use(buatRouterMenu(ctx));
  app.use(buatRouterOrders(ctx));
  app.use(buatRouterPayments(ctx));
  app.use(buatRouterReports(ctx));
  app.use(buatRouterUsers(ctx));

  // Fitur opsional: endpoint hanya terdaftar bila fiturnya dipilih di konfigurasi produk.
  if (ctx.fitur.kategoriMenu) app.use(buatRouterKategoriMenu(ctx));
  if (ctx.fitur.layarDapur) app.use(buatRouterLayarDapur(ctx));
  if (ctx.fitur.eksporCsv) app.use(buatRouterEksporCsv(ctx));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "NOT_FOUND", message: "Endpoint tidak ditemukan" });
  });

  // Frontend hasil build (client/dist) disajikan dari Express yang sama bila tersedia.
  // CWD dapat berada di server/ (pengembangan) atau root repo/container (produksi).
  const folderClient = [
    path.resolve(process.cwd(), "..", "client", "dist"),
    path.resolve(process.cwd(), "client", "dist")
  ].find((p) => fs.existsSync(p));
  if (folderClient) {
    app.use(express.static(folderClient));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(folderClient, "index.html"));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof KesalahanDomain) {
      res.status(err.status).json({ error: err.kode, message: err.message });
      return;
    }
    const kode = err && typeof err === "object" && "code" in err ? String(err.code) : "";
    const pesan = err instanceof Error ? err.message.split("\n")[0] : String(err);
    console.error(
      `[NotaWarung] Kesalahan tak tertangani${kode ? ` [${kode}]` : ""}:`,
      redaksiRahasia(pesan)
    );
    res.status(500).json({ error: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server" });
  });

  return app;
}

function jalankanServer() {
  const productConfig = loadProductConfig();
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret || sessionSecret.length < 16) {
    throw new Error("SESSION_SECRET wajib diisi (minimal 16 karakter) dan tidak boleh disimpan di repo");
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL wajib diisi melalui variabel lingkungan");
  }

  const ctx: AppContext = {
    produk: productConfig.produk,
    fitur: productConfig.fitur,
    prisma: getPrisma(),
    sessionSecret
  };

  const PORT = Number(process.env.PORT) || 3000;
  createApp(ctx).listen(PORT, () => {
    console.log(
      `[NotaWarung] ${productConfig.produk} berjalan di port ${PORT} ` +
        `(trust proxy=${String(process.env.TRUST_PROXY ?? "1")}, ` +
        `origin=${daftarOriginDiizinkan().join(",") || "same-origin"})`
    );
  });
}

if (process.env.NODE_ENV !== "test") {
  jalankanServer();
}
