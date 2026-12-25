import { z } from "zod";
import { kanalDiizinkan } from "../../config/batasanFitur.js";
import { jakartaDayBounds, todayJakarta } from "../../config/waktu.js";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";

const TanggalSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

export const FilterOrderSchema = z
  .object({
    status: z.enum(["NEW", "PREPARING", "READY", "COMPLETED", "CANCELLED"]).optional(),
    from: TanggalSchema.optional(),
    to: TanggalSchema.optional()
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "Tanggal mulai tidak boleh setelah tanggal akhir",
    path: ["from"]
  });

export const BuatOrderSchema = z.object({
  channel: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]),
  customerName: z.string().min(1).optional(),
  tableId: z.number().int().positive().optional(),
  delivery: z
    .object({
      recipientName: z.string().min(1),
      phone: z.string().min(1),
      address: z.string().min(1),
      fee: z.number().int().min(0).default(0)
    })
    .optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().positive(),
        note: z.string().optional()
      })
    )
    .min(1)
});

export const UbahStatusSchema = z.object({
  status: z.enum(["NEW", "PREPARING", "READY", "COMPLETED", "CANCELLED"]),
  cancelReason: z.string().min(1).optional()
});

// FR-ORD-04: daftar item pengganti; item yang tidak dicantumkan berarti dihapus.
export const UbahItemOrderSchema = z.object({
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().positive(),
        note: z.string().trim().nullish()
      })
    )
    .min(1, "Pesanan harus memiliki minimal satu item")
});

const URUTAN_STATUS = ["NEW", "PREPARING", "READY", "COMPLETED"] as const;

export async function daftarOrder(ctx: AppContext, filter: z.infer<typeof FilterOrderSchema>) {
  const createdAt: { gte?: Date; lte?: Date } = {};
  if (filter.from) createdAt.gte = jakartaDayBounds(filter.from).mulai;
  if (filter.to) createdAt.lte = jakartaDayBounds(filter.to).akhir;

  return ctx.prisma.order.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(createdAt.gte || createdAt.lte ? { createdAt } : {})
    },
    include: { items: true, payments: true },
    orderBy: { createdAt: "desc" }
  });
}

export async function buatOrder(ctx: AppContext, masukan: z.infer<typeof BuatOrderSchema>) {
  if (!kanalDiizinkan(ctx.fitur, masukan.channel)) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Kanal pesanan tidak aktif pada produk ini");
  }

  const ids = Array.from(new Set(masukan.items.map((i) => i.menuItemId)));
  const menu = await ctx.prisma.menuItem.findMany({ where: { id: { in: ids } } });
  const petaMenu = new Map(menu.map((m) => [m.id, m]));

  let total = masukan.delivery?.fee ?? 0;
  const itemData = masukan.items.map((item) => {
    const m = petaMenu.get(item.menuItemId);
    if (!m) {
      throw new KesalahanDomain("MENU_NOT_FOUND", 400, "Menu tidak ditemukan");
    }
    if (m.soldOut) {
      throw new KesalahanDomain("MENU_SOLD_OUT", 400, "Menu sedang habis");
    }
    const unitPrice = m.price;
    total += unitPrice * item.quantity;
    return {
      menuItemId: m.id,
      quantity: item.quantity,
      unitPrice,
      note: item.note ?? null
    };
  });

  const orderDate = todayJakarta();
  const jumlahHariIni = await ctx.prisma.order.count({ where: { orderDate } });
  const code = `A-${String(jumlahHariIni + 1).padStart(3, "0")}`;

  return ctx.prisma.order.create({
    data: {
      code,
      orderDate,
      channel: masukan.channel,
      status: "NEW",
      customerName: masukan.customerName ?? null,
      total,
      tableId: masukan.tableId ?? null,
      items: { create: itemData },
      ...(masukan.delivery
        ? {
            deliveryInfo: {
              create: {
                recipientName: masukan.delivery.recipientName,
                phone: masukan.delivery.phone,
                address: masukan.delivery.address,
                fee: masukan.delivery.fee
              }
            }
          }
        : {})
    },
    include: { items: true, payments: true }
  });
}

export async function ubahStatus(
  ctx: AppContext,
  orderId: number,
  masukan: z.infer<typeof UbahStatusSchema>
) {
  const order = await ctx.prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true }
  });
  if (!order) {
    throw new KesalahanDomain("ORDER_NOT_FOUND", 404, "Pesanan tidak ditemukan");
  }

  if (masukan.status === "CANCELLED") {
    if (order.status !== "NEW" && order.status !== "PREPARING") {
      throw new KesalahanDomain("INVALID_STATUS", 409, "Pembatalan hanya dari status NEW atau PREPARING");
    }
    if (!masukan.cancelReason) {
      throw new KesalahanDomain("CANCEL_REASON_REQUIRED", 400, "Alasan pembatalan wajib diisi");
    }
    return ctx.prisma.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED", cancelReason: masukan.cancelReason }
    });
  }

  const dari = URUTAN_STATUS.indexOf(order.status as (typeof URUTAN_STATUS)[number]);
  const ke = URUTAN_STATUS.indexOf(masukan.status);
  if (dari < 0 || ke !== dari + 1) {
    throw new KesalahanDomain("INVALID_STATUS", 409, "Perubahan status tidak mengikuti urutan yang diizinkan");
  }

  const sudahLunas = order.payments.reduce((jumlah, p) => jumlah + p.amount, 0) >= order.total;
  if (ctx.fitur.waktuBayar === "DI_AWAL" && masukan.status === "PREPARING" && !sudahLunas) {
    throw new KesalahanDomain("ORDER_NOT_PAID", 409, "Pesanan belum lunas");
  }
  if (ctx.fitur.waktuBayar === "DI_AKHIR" && masukan.status === "COMPLETED" && !sudahLunas) {
    throw new KesalahanDomain("ORDER_NOT_PAID", 409, "Pesanan belum lunas");
  }

  return ctx.prisma.order.update({ where: { id: orderId }, data: { status: masukan.status } });
}

// FR-ORD-04: ubah item hanya saat pesanan masih Diproses (NEW) dan belum dibayar.
export async function ubahItemOrder(
  ctx: AppContext,
  orderId: number,
  masukan: z.infer<typeof UbahItemOrderSchema>
) {
  const order = await ctx.prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, payments: true, deliveryInfo: true }
  });
  if (!order) {
    throw new KesalahanDomain("ORDER_NOT_FOUND", 404, "Pesanan tidak ditemukan");
  }
  if (order.status !== "NEW") {
    throw new KesalahanDomain(
      "ORDER_NOT_EDITABLE",
      409,
      "Item pesanan hanya dapat diubah saat pesanan berstatus Diproses (NEW)"
    );
  }
  if (order.payments.length > 0) {
    throw new KesalahanDomain(
      "ORDER_ALREADY_PAID",
      409,
      "Item pesanan tidak dapat diubah karena pesanan sudah memiliki pembayaran"
    );
  }

  // Gabungkan menu yang sama agar satu menu tetap menjadi satu baris item.
  const diminta = new Map<number, { quantity: number; note: string | null }>();
  for (const item of masukan.items) {
    const ada = diminta.get(item.menuItemId);
    diminta.set(item.menuItemId, {
      quantity: (ada?.quantity ?? 0) + item.quantity,
      note: item.note ?? ada?.note ?? null
    });
  }

  const idMenu = Array.from(diminta.keys());
  const menu = await ctx.prisma.menuItem.findMany({ where: { id: { in: idMenu } } });
  const petaMenu = new Map(menu.map((m) => [m.id, m]));
  const itemLama = new Map(order.items.map((it) => [it.menuItemId, it]));

  let total = order.deliveryInfo?.fee ?? 0;
  const itemData = Array.from(diminta.entries()).map(([menuItemId, jumlah]) => {
    const m = petaMenu.get(menuItemId);
    if (!m) {
      throw new KesalahanDomain("MENU_NOT_FOUND", 400, "Menu tidak ditemukan");
    }
    const lama = itemLama.get(menuItemId);
    if (!lama && m.soldOut) {
      throw new KesalahanDomain("MENU_SOLD_OUT", 400, "Menu sedang habis");
    }
    // Harga item lama dipertahankan sesuai aturan harga satuan disalin saat dipesan.
    const unitPrice = lama ? lama.unitPrice : m.price;
    total += unitPrice * jumlah.quantity;
    return {
      menuItemId,
      quantity: jumlah.quantity,
      unitPrice,
      note: jumlah.note ?? lama?.note ?? null
    };
  });

  return ctx.prisma.order.update({
    where: { id: orderId },
    data: {
      total,
      items: {
        deleteMany: {},
        create: itemData
      }
    },
    include: { items: true, payments: true, deliveryInfo: true }
  });
}
