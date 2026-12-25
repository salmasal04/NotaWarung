import { z } from "zod";
import { kanalDiizinkan } from "../../config/batasanFitur.js";
import { jakartaDayBounds, todayJakarta } from "../../config/waktu.js";
import type { AppContext } from "../../config/context.js";
import { KesalahanDomain } from "../errors.js";
import { DataPembayaranSchema, validasiPembayaran } from "../payments/payments.service.js";

const TanggalSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

export const FilterOrderSchema = z
  .object({
    status: z.enum(["NEW", "PREPARING", "READY", "COMPLETED", "CANCELLED"]).optional(),
    from: TanggalSchema.optional(),
    to: TanggalSchema.optional(),
    unpaid: z.enum(["true", "false"]).optional()
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "Tanggal mulai tidak boleh setelah tanggal akhir",
    path: ["from"]
  });

export const BuatOrderSchema = z.object({
  channel: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY"]),
  customerName: z.string().trim().min(1).max(120).optional(),
  nomorMeja: z.string().trim().min(1).max(50).optional(),
  nomorTelepon: z
    .string()
    .trim()
    .min(6, "Nomor telepon minimal 6 karakter")
    .max(25, "Nomor telepon terlalu panjang")
    .regex(/^[+0-9][0-9+\s()-]+$/, "Nomor telepon hanya boleh berisi angka, spasi, +, -, atau tanda kurung")
    .optional(),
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
    .min(1),
  // FR-PAY-05: pada produk Bayar di Awal, pembayaran disertakan saat pesanan dibuat.
  payment: DataPembayaranSchema.optional()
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

  const orders = await ctx.prisma.order.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(createdAt.gte || createdAt.lte ? { createdAt } : {})
    },
    include: { items: { include: { menuItem: true } }, payments: true, customer: true },
    orderBy: { createdAt: "desc" }
  });
  if (filter.unpaid !== "true") return orders;
  return orders.filter((order) => {
    if (order.status === "CANCELLED") return false;
    const terbayar = order.payments.reduce((jumlah, p) => jumlah + p.amount, 0);
    return terbayar < order.total;
  });
}

export function normalisasiNomorTelepon(nilai: string): string {
  const digit = nilai.replace(/\D/g, "");
  if (digit.startsWith("62")) return `0${digit.slice(2)}`;
  if (digit.startsWith("8")) return `0${digit}`;
  return digit;
}

async function tautkanPelanggan(
  ctx: AppContext,
  nomorTelepon: string,
  namaPelanggan?: string
): Promise<{ customerId: number; nomorTelepon: string }> {
  const phone = normalisasiNomorTelepon(nomorTelepon);
  let customer = await ctx.prisma.customer.findUnique({ where: { phone } });
  if (!customer) {
    customer = await ctx.prisma.customer.create({
      data: { name: namaPelanggan ?? phone, phone }
    });
  }
  return { customerId: customer.id, nomorTelepon: phone };
}

export async function buatOrder(ctx: AppContext, masukan: z.infer<typeof BuatOrderSchema>) {
  if (!kanalDiizinkan(ctx.fitur, masukan.channel)) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Kanal pesanan tidak aktif pada produk ini");
  }

  // FR-ORD-06: hanya penanda yang aktif pada produk yang boleh dipakai,
  // dan setiap pesanan wajib mengisi paling sedikit satu penanda aktif.
  const pakaiNomorMeja = ctx.fitur.penandaPesanan.includes("NOMOR_MEJA");
  const pakaiNomorTelepon = ctx.fitur.penandaPesanan.includes("NOMOR_TELEPON");
  if (!pakaiNomorMeja && masukan.nomorMeja) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Nomor meja tidak aktif pada produk ini");
  }
  if (!pakaiNomorTelepon && masukan.nomorTelepon) {
    throw new KesalahanDomain("FEATURE_DISABLED", 404, "Nomor telepon tidak aktif pada produk ini");
  }
  if (!masukan.nomorMeja && !masukan.nomorTelepon) {
    throw new KesalahanDomain(
      "ORDER_MARKER_REQUIRED",
      400,
      "Isi nomor meja atau nomor telepon sesuai penanda yang aktif"
    );
  }

  let customerId: number | null = null;
  let nomorTelepon = masukan.nomorTelepon ?? null;
  // FR-ORD-08: nomor telepon dicocokkan ke pelanggan lama atau membuat pelanggan baru.
  if (masukan.nomorTelepon && pakaiNomorTelepon) {
    const hasil = await tautkanPelanggan(
      ctx,
      masukan.nomorTelepon,
      masukan.customerName?.trim() || undefined
    );
    customerId = hasil.customerId;
    nomorTelepon = hasil.nomorTelepon;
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

  // FR-PAY-05: Bayar di Awal mewajibkan pembayaran disimpan bersama pesanan dalam satu
  // operasi tulis bersarang (atomik). Bayar di Akhir menolak pembayaran saat pembuatan.
  let pembayaran: ReturnType<typeof validasiPembayaran> | null = null;
  if (ctx.fitur.waktuBayar === "DI_AWAL") {
    if (!masukan.payment) {
      throw new KesalahanDomain(
        "PAYMENT_REQUIRED",
        400,
        "Pesanan Bayar di Awal wajib disertai pembayaran"
      );
    }
    pembayaran = validasiPembayaran(ctx, total, { ...masukan.payment, amount: total });
  } else if (masukan.payment) {
    throw new KesalahanDomain(
      "PAYMENT_NOT_ALLOWED",
      400,
      "Pembayaran tidak dapat disertakan saat membuat pesanan Bayar di Akhir"
    );
  }

  return ctx.prisma.order.create({
    data: {
      code,
      orderDate,
      channel: masukan.channel,
      status: "NEW",
      customerName: masukan.customerName ?? null,
      customerId,
      nomorMeja: masukan.nomorMeja ?? null,
      nomorTelepon,
      total,
      tableId: masukan.tableId ?? null,
      items: { create: itemData },
      ...(pembayaran
        ? {
            payments: {
              create: {
                method: pembayaran.method,
                amount: pembayaran.amount,
                cashReceived: pembayaran.cashReceived,
                senderName: pembayaran.senderName
              }
            }
          }
        : {}),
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
    include: { items: { include: { menuItem: true } }, payments: true, customer: true }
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
    if (order.status !== "NEW") {
      throw new KesalahanDomain(
        "INVALID_STATUS",
        409,
        "Pembatalan hanya dari status Diproses (NEW)"
      );
    }
    const sudahDibayar = order.payments.some((p) => p.amount > 0);
    if (sudahDibayar) {
      throw new KesalahanDomain(
        "ORDER_ALREADY_PAID",
        409,
        "Pesanan yang sudah dibayar tidak dapat dibatalkan"
      );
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
