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

export interface HasilPembayaran {
  payment: {
    id: number;
    orderId: number;
    method: "CASH" | "QRIS" | "BANK_TRANSFER";
    amount: number;
    cashReceived: number | null;
    senderName: string | null;
    paidAt: Date;
  };
  change: number;
}

export async function catatPembayaran(
  ctx: AppContext,
  orderId: number,
  masukan: z.infer<typeof CatatPembayaranSchema>
): Promise<HasilPembayaran> {
  if (!metodeDiizinkan(ctx.fitur, masukan.method)) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Metode pembayaran tidak aktif pada produk ini");
  }

  const order = await ctx.prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true }
  });
  if (!order) {
    throw new KesalahanDomain("ORDER_NOT_FOUND", 404, "Pesanan tidak ditemukan");
  }
  if (order.status === "CANCELLED") {
    throw new KesalahanDomain(
      "ORDER_CANCELLED",
      409,
      "Pesanan yang dibatalkan tidak dapat dibayar"
    );
  }
  // FR-PAY-01: satu pesanan hanya memiliki satu pembayaran.
  if (order.payments.length > 0) {
    throw new KesalahanDomain(
      "ORDER_ALREADY_PAID",
      409,
      "Pesanan sudah memiliki pembayaran"
    );
  }
  // FR-PAY-01: jumlah yang dicatat harus sama dengan total pesanan.
  if (masukan.amount !== order.total) {
    throw new KesalahanDomain(
      "PAYMENT_AMOUNT_MISMATCH",
      400,
      "Jumlah pembayaran harus sama dengan total pesanan"
    );
  }

  let cashReceived: number | null = null;
  let change = 0;
  if (masukan.method === "CASH") {
    if (masukan.cashReceived === undefined) {
      throw new KesalahanDomain(
        "CASH_RECEIVED_REQUIRED",
        400,
        "Uang diterima wajib diisi untuk pembayaran tunai"
      );
    }
    // FR-PAY-02: uang tunai yang diterima tidak boleh kurang dari total.
    if (masukan.cashReceived < order.total) {
      throw new KesalahanDomain(
        "INSUFFICIENT_CASH",
        400,
        "Uang diterima kurang dari total pesanan"
      );
    }
    cashReceived = masukan.cashReceived;
    change = cashReceived - order.total;
  }

  const payment = await ctx.prisma.payment.create({
    data: {
      orderId,
      method: masukan.method,
      amount: masukan.amount,
      cashReceived,
      senderName: masukan.senderName ?? null
    }
  });

  return { payment, change };
}
