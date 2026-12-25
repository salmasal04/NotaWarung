import bcrypt from "bcryptjs";
import { z } from "zod";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";

export const PeranSchema = z.enum(["OWNER", "CASHIER", "KITCHEN"]);

export const BuatPenggunaSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi"),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .transform((v) => v.toLowerCase()),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
  roles: z.array(PeranSchema).min(1, "Pilih minimal satu peran")
});

export const UbahPenggunaSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi").optional(),
    email: z
      .string()
      .trim()
      .email("Format email tidak valid")
      .transform((v) => v.toLowerCase())
      .optional(),
    password: z.string().min(6, "Kata sandi minimal 6 karakter").optional(),
    roles: z.array(PeranSchema).min(1, "Pilih minimal satu peran").optional(),
    active: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim"
  });

export type Peran = z.infer<typeof PeranSchema>;

export interface PenggunaPublik {
  id: number;
  name: string;
  email: string;
  roles: Peran[];
  active: boolean;
}

interface BarisStaff {
  id: number;
  name: string;
  email: string;
  roles: string[];
  active: boolean;
}

function kePublik(staff: BarisStaff): PenggunaPublik {
  return {
    id: staff.id,
    name: staff.name,
    email: staff.email,
    roles: staff.roles as Peran[],
    active: staff.active
  };
}

export async function daftarPengguna(ctx: AppContext): Promise<PenggunaPublik[]> {
  const semua = await ctx.prisma.staff.findMany({ orderBy: { id: "asc" } });
  return semua.map(kePublik);
}

export async function buatPengguna(
  ctx: AppContext,
  masukan: z.infer<typeof BuatPenggunaSchema>
): Promise<PenggunaPublik> {
  const sudahAda = await ctx.prisma.staff.findUnique({ where: { email: masukan.email } });
  if (sudahAda) {
    throw new KesalahanDomain("EMAIL_TAKEN", 409, "Email sudah digunakan oleh akun lain");
  }

  const passwordHash = await bcrypt.hash(masukan.password, 10);
  const peranUnik = Array.from(new Set(masukan.roles));
  const dibuat = await ctx.prisma.staff.create({
    data: {
      name: masukan.name,
      email: masukan.email,
      passwordHash,
      roles: peranUnik,
      active: true
    }
  });
  return kePublik(dibuat);
}

export async function ubahPengguna(
  ctx: AppContext,
  id: number,
  masukan: z.infer<typeof UbahPenggunaSchema>,
  aktorId: number
): Promise<PenggunaPublik> {
  const staff = await ctx.prisma.staff.findUnique({ where: { id } });
  if (!staff) {
    throw new KesalahanDomain("USER_NOT_FOUND", 404, "Akun staf tidak ditemukan");
  }

  if (masukan.email && masukan.email !== staff.email) {
    const emailDipakai = await ctx.prisma.staff.findUnique({ where: { email: masukan.email } });
    if (emailDipakai && emailDipakai.id !== id) {
      throw new KesalahanDomain("EMAIL_TAKEN", 409, "Email sudah digunakan oleh akun lain");
    }
  }

  if (id === aktorId && masukan.active === false) {
    throw new KesalahanDomain(
      "CANNOT_DEACTIVATE_SELF",
      409,
      "Pemilik tidak dapat menonaktifkan akun yang sedang digunakan"
    );
  }

  const data: {
    name?: string;
    email?: string;
    passwordHash?: string;
    roles?: Peran[];
    active?: boolean;
  } = {};
  if (masukan.name !== undefined) data.name = masukan.name;
  if (masukan.email !== undefined) data.email = masukan.email;
  if (masukan.password !== undefined) data.passwordHash = await bcrypt.hash(masukan.password, 10);
  if (masukan.roles !== undefined) data.roles = Array.from(new Set(masukan.roles));
  if (masukan.active !== undefined) data.active = masukan.active;

  const diperbarui = await ctx.prisma.staff.update({ where: { id }, data });
  return kePublik(diperbarui);
}
