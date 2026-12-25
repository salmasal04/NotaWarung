import { z } from "zod";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";

const HOST_BERBAGI = [
  "share.google",
  "photos.app.goo.gl",
  "maps.app.goo.gl",
  "drive.google.com",
  "photos.google.com",
  "maps.google.com"
];

function urlFotoDiizinkan(nilai: string): boolean {
  if (nilai === "" || (nilai.startsWith("/") && !nilai.startsWith("//"))) return true;
  if (!/^https?:\/\//i.test(nilai)) return false;
  try {
    const host = new URL(nilai).hostname.toLowerCase();
    return !HOST_BERBAGI.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

const FotoUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL foto terlalu panjang")
  .refine(urlFotoDiizinkan, {
    message:
      "URL foto harus berupa tautan langsung ke gambar (http/https), path /, atau kosong; tautan halaman berbagi seperti share.google/Google Drive tidak didukung"
  })
  .transform((nilai) => (nilai === "" ? null : nilai))
  .nullish();

export const BuatMenuSchema = z.object({
  name: z.string().trim().min(1, "Nama menu wajib diisi"),
  price: z.number().int().positive("Harga harus bilangan bulat rupiah positif"),
  description: z.string().trim().nullish(),
  photoUrl: FotoUrlSchema,
  categoryId: z.number().int().positive().nullish(),
  soldOut: z.boolean().optional()
});

export const UbahMenuSchema = z
  .object({
    name: z.string().trim().min(1, "Nama menu wajib diisi").optional(),
    price: z.number().int().positive("Harga harus bilangan bulat rupiah positif").optional(),
    description: z.string().trim().nullish(),
    photoUrl: FotoUrlSchema,
    categoryId: z.number().int().positive().nullish(),
    soldOut: z.boolean().optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Tidak ada perubahan yang dikirim"
  });

const KOLOM_OWNER = new Set([
  "name",
  "price",
  "description",
  "photoUrl",
  "categoryId",
  "soldOut"
]);

export function daftarMenu(ctx: AppContext) {
  return ctx.prisma.menuItem.findMany({ orderBy: { id: "asc" } });
}

async function pastikanKategoriValid(ctx: AppContext, categoryId: number | null | undefined) {
  if (categoryId === undefined || categoryId === null) return;
  if (!ctx.fitur.kategoriMenu) {
    throw new KesalahanDomain(
      "FEATURE_DISABLED",
      404,
      "Fitur kategori menu tidak aktif pada produk ini"
    );
  }
  const kategori = await ctx.prisma.category.findUnique({ where: { id: categoryId } });
  if (!kategori) {
    throw new KesalahanDomain("CATEGORY_NOT_FOUND", 400, "Kategori tidak ditemukan");
  }
}

export async function buatMenu(ctx: AppContext, masukan: z.infer<typeof BuatMenuSchema>) {
  await pastikanKategoriValid(ctx, masukan.categoryId);
  return ctx.prisma.menuItem.create({
    data: {
      name: masukan.name,
      price: masukan.price,
      description: masukan.description ?? null,
      photoUrl: masukan.photoUrl ?? null,
      categoryId: masukan.categoryId ?? null,
      soldOut: masukan.soldOut ?? false
    }
  });
}

// FR-MENU-01 & FR-MENU-02: Pemilik boleh mengubah semua kolom;
// peran staf lain hanya boleh menandai menu habis/tersedia.
export async function ubahMenu(
  ctx: AppContext,
  id: number,
  masukan: z.infer<typeof UbahMenuSchema>,
  bolehUbahSemua: boolean
) {
  if (!bolehUbahSemua) {
    const kolom = Object.keys(masukan).filter((k) => masukan[k as keyof typeof masukan] !== undefined);
    const hanyaHabis = kolom.length > 0 && kolom.every((k) => k === "soldOut");
    if (!hanyaHabis) {
      throw new KesalahanDomain(
        "FORBIDDEN",
        403,
        "Staf hanya dapat menandai menu habis atau tersedia"
      );
    }
  }

  const menu = await ctx.prisma.menuItem.findUnique({ where: { id } });
  if (!menu) {
    throw new KesalahanDomain("MENU_NOT_FOUND", 404, "Menu tidak ditemukan");
  }
  await pastikanKategoriValid(ctx, masukan.categoryId);

  const data: Record<string, unknown> = {};
  for (const kolom of KOLOM_OWNER) {
    const nilai = masukan[kolom as keyof typeof masukan];
    if (nilai !== undefined) data[kolom] = nilai;
  }

  return ctx.prisma.menuItem.update({ where: { id }, data });
}

// FR-MENU-01: menu yang pernah dipesan tidak dihapus, hanya boleh ditandai habis.
export async function hapusMenu(ctx: AppContext, id: number) {
  const menu = await ctx.prisma.menuItem.findUnique({ where: { id } });
  if (!menu) {
    throw new KesalahanDomain("MENU_NOT_FOUND", 404, "Menu tidak ditemukan");
  }

  const terpakai = await ctx.prisma.orderItem.count({ where: { menuItemId: id } });
  if (terpakai > 0) {
    throw new KesalahanDomain(
      "MENU_HAS_ORDERS",
      409,
      "Menu yang pernah dipesan tidak dapat dihapus; tandai sebagai habis"
    );
  }

  await ctx.prisma.menuItem.delete({ where: { id } });
}
