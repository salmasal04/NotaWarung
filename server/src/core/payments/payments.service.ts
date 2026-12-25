import { z } from "zod";
import { metodeDiizinkan } from "../../config/batasanFitur.js";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";

export const DataPembayaranSchema = z.object({
  method: z.enum(["CASH", "QRIS", "BANK_TRANSFER"]),
  cashReceived: z.number().int().min(0).optional(),
  senderName: z.string().min(1).optional()
});

export const CatatPembayaranSchema = DataPembayaranSchema.extend({
  amount: z.number().int().positive()
});

export interface PembayaranTervalidasi {
  method: "CASH" | "QRIS" | "BANK_TRANSFER";
  amount: number;
  cashReceived: number | null;
  senderName: string | null;
  change: number;
}

// FR-PAY-01 & FR-PAY-02: aturan satu pembayaran penuh dan kembalian tunai.
// Dipakai oleh pencatatan pembayaran terpisah maupun pembuatan pesanan Bayar di Awal (FR-PAY-05).
export function validasiPembayaran(
  ctx: AppContext,
  total: number,
  masukan: {
    method: "CASH" | "QRIS" | "BANK_TRANSFER";
    amount?: number;
    cashReceived?: number;
    senderName?: string;
  }
): PembayaranTervalidasi {
  if (!metodeDiizinkan(ctx.fitur, masukan.method)) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Metode pembayaran tidak aktif pada produk ini");
  }
  if (masukan.amount !== undefined && masukan.amount !== total) {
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
    if (masukan.cashReceived < total) {
      throw new KesalahanDomain(
        "INSUFFICIENT_CASH",
        400,
        "Uang diterima kurang dari total pesanan"
      );
    }
    cashReceived = masukan.cashReceived;
    change = cashReceived - total;
  }

  return {
    method: masukan.method,
    amount: total,
    cashReceived,
    senderName: masukan.senderName ?? null,
    change
  };
}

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

  const tervalidasi = validasiPembayaran(ctx, order.total, masukan);

  const payment = await ctx.prisma.payment.create({
    data: {
      orderId,
      method: tervalidasi.method,
      amount: tervalidasi.amount,
      cashReceived: tervalidasi.cashReceived,
      senderName: tervalidasi.senderName
    }
  });

  return { payment, change: tervalidasi.change };
}
