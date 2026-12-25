import { z } from "zod";
import type { AppContext } from "../../config/context.js";

export const BuatMenuSchema = z.object({
  name: z.string().min(1),
  price: z.number().int().positive(),
  description: z.string().optional(),
  photoUrl: z.string().optional()
});

export function daftarMenu(ctx: AppContext) {
  return ctx.prisma.menuItem.findMany({ orderBy: { id: "asc" } });
}

export function buatMenu(ctx: AppContext, masukan: z.infer<typeof BuatMenuSchema>) {
  return ctx.prisma.menuItem.create({ data: masukan });
}
