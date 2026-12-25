import { z } from "zod";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../../core/errors.js";

export const BuatKategoriSchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi"),
  sortOrder: z.number().int().min(0).optional()
});

export function daftarKategori(ctx: AppContext) {
  return ctx.prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }]
  });
}

export async function buatKategori(
  ctx: AppContext,
  masukan: z.infer<typeof BuatKategoriSchema>
) {
  const sudahAda = await ctx.prisma.category.findFirst({
    where: { name: masukan.name }
  });
  if (sudahAda) {
    throw new KesalahanDomain("CATEGORY_EXISTS", 409, "Kategori dengan nama tersebut sudah ada");
  }
  return ctx.prisma.category.create({
    data: {
      name: masukan.name,
      sortOrder: masukan.sortOrder ?? 0
    }
  });
}
