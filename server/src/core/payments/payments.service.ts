import { z } from "zod";
import { metodeDiizinkan } from "../../config/batasanFitur.js";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";

export const CatatPembayaranSchema = z.object({
  method: z.enum(["CASH", "QRIS", "BANK_TRANSFER"]),
  amount: z.number().int().positive(),
  cashReceived: z.number().int().min(0).optional(),
  senderName: z.string().min(1).optional()
});

export async function catatPembayaran(
  ctx: AppContext,
  orderId: number,
  masukan: z.infer<typeof CatatPembayaranSchema>
) {
  if (!metodeDiizinkan(ctx.fitur, masukan.method)) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Metode pembayaran tidak aktif pada produk ini");
  }

  const order = await ctx.prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new KesalahanDomain("ORDER_NOT_FOUND", 404, "Pesanan tidak ditemukan");
  }
  if (order.status === "CANCELLED") {
    throw new KesalahanDomain("ORDER_CANCELLED", 409, "Pesanan yang dibatalkan tidak dapat dibayar");
  }

  return ctx.prisma.payment.create({
    data: {
      orderId,
      method: masukan.method,
      amount: masukan.amount,
      cashReceived: masukan.cashReceived ?? null,
      senderName: masukan.senderName ?? null
    }
  });
}
