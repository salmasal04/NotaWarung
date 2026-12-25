import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request } from "express";

export const NAMA_COOKIE = "nw_session";
export const DURASI_SESI_MS = 12 * 60 * 60 * 1000; // 12 jam (AGENTS.md aturan 4)

interface IsiSesi {
  staffId: number;
  exp: number;
}

export function buatTokenSesi(staffId: number, rahasia: string): string {
  const isi: IsiSesi = { staffId, exp: Date.now() + DURASI_SESI_MS };
  const payload = Buffer.from(JSON.stringify(isi), "utf-8").toString("base64url");
  const tanda = createHmac("sha256", rahasia).update(payload).digest("base64url");
  return `${payload}.${tanda}`;
}

export function verifikasiTokenSesi(token: string, rahasia: string): IsiSesi | null {
  const bagian = token.split(".");
  if (bagian.length !== 2) return null;
  const [payload, tanda] = bagian;
  const diharapkan = createHmac("sha256", rahasia).update(payload).digest("base64url");
  const a = Buffer.from(tanda);
  const b = Buffer.from(diharapkan);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const isi = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as IsiSesi;
    if (typeof isi.staffId !== "number" || typeof isi.exp !== "number") return null;
    if (isi.exp <= Date.now()) return null;
    return isi;
  } catch {
    return null;
  }
}

export interface OpsiCookie {
  httpOnly: true;
  sameSite: "lax" | "none" | "strict";
  secure: boolean;
  path: "/";
  maxAge: number;
}

// Cookie mengikuti protokol request yang terlihat Express (dengan trust proxy aktif di balik
// reverse proxy HTTPS), atau bisa diatur eksplisit lewat COOKIE_SECURE / COOKIE_SAMESITE.
export function opsiCookie(req?: Pick<Request, "secure">): OpsiCookie {
  const nilaiSameSite = process.env.COOKIE_SAMESITE?.toLowerCase();
  const sameSite: OpsiCookie["sameSite"] =
    nilaiSameSite === "none" || nilaiSameSite === "strict" ? nilaiSameSite : "lax";

  const nilaiSecure = process.env.COOKIE_SECURE?.toLowerCase();
  let secure: boolean;
  if (nilaiSecure === "true") {
    secure = true;
  } else if (nilaiSecure === "false" && sameSite !== "none") {
    secure = false;
  } else if (sameSite === "none") {
    secure = true; // SameSite=None wajib Secure di browser
  } else {
    secure = req?.secure ?? process.env.NODE_ENV === "production";
  }

  return {
    httpOnly: true,
    sameSite,
    secure,
    path: "/",
    maxAge: DURASI_SESI_MS
  };
}
