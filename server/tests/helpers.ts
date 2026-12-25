import bcrypt from "bcryptjs";
import type { AppContext } from "../src/config/context.js";
import { loadProductConfig } from "../src/config/loadConfig.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

export interface DataMenu {
  id: number;
  name: string;
  price: number;
  description?: string | null;
  photoUrl?: string | null;
  soldOut?: boolean;
}

export interface DataPembayaran {
  id: number;
  orderId: number;
  method: "CASH" | "QRIS" | "BANK_TRANSFER";
  amount: number;
  cashReceived?: number | null;
  senderName?: string | null;
  paidAt: Date;
}

export interface DataItemPesanan {
  id: number;
  orderId: number;
  menuItemId: number;
  quantity: number;
  unitPrice: number;
  note?: string | null;
}

export interface DataPesanan {
  id: number;
  code: string;
  orderDate: string;
  channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  status: "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  customerName?: string | null;
  cancelReason?: string | null;
  total: number;
  tableId?: number | null;
  createdAt: Date;
  updatedAt: Date;
  items: DataItemPesanan[];
  payments: DataPembayaran[];
}

// In-memory pengganti PrismaClient untuk pengujian (Prisma tetap satu-satunya pintu data di produksi).
export class FakePrisma {
  staff: Record<string, unknown>[] = [];
  menuItems: DataMenu[] = [];
  orders: DataPesanan[] = [];
  payments: DataPembayaran[] = [];

  staffModel = {
    findUnique: async ({ where }: { where: { id?: number; email?: string } }) => {
      return (
        this.staff.find(
          (s) =>
            (where.id !== undefined && s.id === where.id) ||
            (where.email !== undefined && s.email === where.email)
        ) ?? null
      );
    }
  };

  menuItemModel = {
    findMany: async ({ where }: { where?: { id?: { in?: number[] } } } = {}) => {
      const ids = where?.id?.in;
      return this.menuItems.filter((m) => !ids || ids.includes(m.id));
    },
    create: async ({ data }: { data: DataMenu }) => {
      const item = { ...data, id: this.menuItems.length + 1 };
      this.menuItems.push(item);
      return item;
    }
  };

  orderModel = {
    findMany: async ({
      where
    }: {
      where?: {
        status?: string | { not?: string };
        createdAt?: { gte?: Date; lte?: Date };
      };
    } = {}) => {
      const cocok = this.orders
        .filter((o) => {
          if (typeof where?.status === "string" && o.status !== where.status) return false;
          if (where?.status && typeof where.status === "object" && where.status.not) {
            if (o.status === where.status.not) return false;
          }
          if (where?.createdAt?.gte && o.createdAt < where.createdAt.gte) return false;
          if (where?.createdAt?.lte && o.createdAt > where.createdAt.lte) return false;
          return true;
        })
        .map((o) => this.denganRelasi(o));
      return cocok.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id);
    },
    findUnique: async ({ where }: { where: { id: number } }) => {
      const order = this.orders.find((o) => o.id === where.id);
      return order ? this.denganRelasi(order) : null;
    },
    count: async ({ where }: { where?: { orderDate?: string } } = {}) =>
      this.orders.filter((o) => !where?.orderDate || o.orderDate === where.orderDate).length,
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const id = this.orders.length + 1;
      const order: DataPesanan = {
        id,
        code: String(data.code),
        orderDate: String(data.orderDate),
        channel: data.channel as DataPesanan["channel"],
        status: (data.status as DataPesanan["status"]) ?? "NEW",
        customerName: (data.customerName as string | null) ?? null,
        cancelReason: (data.cancelReason as string | null) ?? null,
        total: Number(data.total),
        tableId: (data.tableId as number | null) ?? null,
        createdAt: (data.createdAt as Date) ?? new Date(),
        updatedAt: new Date(),
        items: [],
        payments: []
      };
      const itemData = (data.items as { create: Omit<DataItemPesanan, "id" | "orderId">[] }).create;
      itemData.forEach((it, idx) => {
        order.items.push({ ...it, id: this.nextItemId() + idx, orderId: id });
      });
      this.orders.push(order);
      return this.denganRelasi(order);
    },
    update: async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => {
      const order = this.orders.find((o) => o.id === where.id);
      if (!order) throw new Error("Pesanan tidak ditemukan");
      if (data.status !== undefined) order.status = data.status as DataPesanan["status"];
      if (data.cancelReason !== undefined) order.cancelReason = data.cancelReason as string;
      return this.denganRelasi(order);
    }
  };

  paymentModel = {
    create: async ({ data }: { data: Omit<DataPembayaran, "id" | "paidAt"> & { paidAt?: Date } }) => {
      const payment: DataPembayaran = {
        ...data,
        id: this.payments.length + 1,
        paidAt: data.paidAt ?? new Date()
      };
      this.payments.push(payment);
      const order = this.orders.find((o) => o.id === payment.orderId);
      if (order) order.payments.push(payment);
      return payment;
    }
  };

  get prisma(): PrismaClient {
    return {
      staff: this.staffModel,
      menuItem: this.menuItemModel,
      order: this.orderModel,
      payment: this.paymentModel
    } as unknown as PrismaClient;
  }

  private nextItemId(): number {
    return this.orders.reduce((maks, o) => maks + o.items.length, 0) + 1;
  }

  private denganRelasi(order: DataPesanan) {
    return {
      ...order,
      items: order.items.map((it) => ({
        ...it,
        menuItem: this.menuItems.find((m) => m.id === it.menuItemId) ?? { name: "Menu" }
      })),
      payments: order.payments
    };
  }
}

export function konfigurasiProduk(namaFile: string) {
  process.env.PRODUCT_CONFIG = namaFile;
  return loadProductConfig();
}

export function buatKontekst(
  fake: FakePrisma,
  namaFileKonfigurasi = "lengkap.json"
): AppContext {
  const config = konfigurasiProduk(namaFileKonfigurasi);
  return {
    produk: config.produk,
    fitur: config.fitur,
    prisma: fake.prisma,
    sessionSecret: "rahasia-uji-yang-panjang-dan-aman-123456"
  };
}

export function akunDummy(peran: ("OWNER" | "CASHIER" | "KITCHEN")[], id: number, email: string) {
  return {
    id,
    name: peran[0],
    email,
    passwordHash: bcrypt.hashSync("Sandi123!", 4),
    roles: peran,
    active: true
  };
}

export function waktuJakarta(tanggal: string, jam = "12:00:00"): Date {
  return new Date(`${tanggal}T${jam}+07:00`);
}
