import bcrypt from "bcryptjs";
import { z } from "zod";
import type { AppContext } from "../../config/context.js";
import { buatTokenSesi } from "./session.js";

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export class KesalahanAuth extends Error {
  constructor(
    public readonly kode: string,
    public readonly status: number,
    pesan: string
  ) {
    super(pesan);
  }
}

export interface StaffAuth {
  id: number;
  nama: string;
  email: string;
  peran: ("OWNER" | "CASHIER" | "KITCHEN")[];
}

export async function login(
  ctx: AppContext,
  masukan: z.infer<typeof LoginSchema>
): Promise<{ staff: StaffAuth; token: string }> {
  const staff = await ctx.prisma.staff.findUnique({ where: { email: masukan.email } });
  if (!staff || !staff.active) {
    throw new KesalahanAuth("AUTH_INVALID", 401, "Email atau kata sandi salah");
  }
  const cocok = await bcrypt.compare(masukan.password, staff.passwordHash);
  if (!cocok) {
    throw new KesalahanAuth("AUTH_INVALID", 401, "Email atau kata sandi salah");
  }
  return {
    staff: {
      id: staff.id,
      nama: staff.name,
      email: staff.email,
      peran: staff.roles
    },
    token: buatTokenSesi(staff.id, ctx.sessionSecret)
  };
}

export async function cariStaffAktif(ctx: AppContext, staffId: number): Promise<StaffAuth | null> {
  const staff = await ctx.prisma.staff.findUnique({ where: { id: staffId } });
  if (!staff || !staff.active) return null;
  return {
    id: staff.id,
    nama: staff.name,
    email: staff.email,
    peran: staff.roles
  };
}
