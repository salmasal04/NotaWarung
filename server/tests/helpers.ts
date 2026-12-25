import bcrypt from "bcryptjs";
import type { AppContext } from "../src/config/context.js";
import { loadProductConfig } from "../src/config/loadConfig.js";
import type { PrismaClient } from "../src/generated/prisma/client.js";

export interface DataStaff {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  roles: ("OWNER" | "CASHIER" | "KITCHEN")[];
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface DataMenu {
  id: number;
  name: string;
  price: number;
  description?: string | null;
  photoUrl?: string | null;
  soldOut?: boolean;
  categoryId?: number | null;
}

export interface DataKategori {
  id: number;
  name: string;
  sortOrder: number;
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

export interface DataDeliveryInfo {
  id: number;
  orderId: number;
  recipientName: string;
  phone: string;
  address: string;
  fee: number;
}

export interface DataCustomer {
  id: number;
  name: string;
  phone: string;
  points: number;
}

export interface DataPesanan {
  id: number;
  code: string;
  orderDate: string;
  channel: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  status: "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  customerName?: string | null;
  customerId?: number | null;
  nomorMeja?: string | null;
  nomorTelepon?: string | null;
  cancelReason?: string | null;
  total: number;
  tableId?: number | null;
  createdAt: Date;
  updatedAt: Date;
  items: DataItemPesanan[];
  payments: DataPembayaran[];
  deliveryInfo?: DataDeliveryInfo | null;
}

// In-memory pengganti PrismaClient untuk pengujian (Prisma tetap satu-satunya pintu data di produksi).
export class FakePrisma {
  staff: DataStaff[] = [];
  menuItems: DataMenu[] = [];
  categories: DataKategori[] = [];
  customers: DataCustomer[] = [];
  orders: DataPesanan[] = [];
  payments: DataPembayaran[] = [];

  customerModel = {
    findUnique: async ({ where }: { where: { id?: number; phone?: string } }) =>
      this.customers.find(
        (c) =>
          (where.id !== undefined && c.id === where.id) ||
          (where.phone !== undefined && c.phone === where.phone)
      ) ?? null,
    create: async ({ data }: { data: { name: string; phone: string } }) => {
      const id = this.customers.reduce((maks, c) => Math.max(maks, c.id), 0) + 1;
      const customer: DataCustomer = {
        id,
        name: data.name,
        phone: data.phone,
        points: 0
      };
      this.customers.push(customer);
      return customer;
    }
  };

  categoryModel = {
    findMany: async ({
      orderBy
    }: { orderBy?: Array<{ sortOrder?: "asc" | "desc" } | { id?: "asc" | "desc" }> } = {}) => {
      const hasil = [...this.categories];
      // Cukup dukung pengurutan sortOrder lalu id seperti yang dipakai daftarKategori.
      const urutanSort = orderBy?.find((o) => "sortOrder" in o)?.sortOrder ?? "asc";
      const urutanId = orderBy?.find((o) => "id" in o)?.id ?? "asc";
      hasil.sort((a, b) => {
        const selisih = a.sortOrder - b.sortOrder;
        if (selisih !== 0) return urutanSort === "desc" ? -selisih : selisih;
        const selisihId = a.id - b.id;
        return urutanId === "desc" ? -selisihId : selisihId;
      });
      return hasil;
    },
    findUnique: async ({ where }: { where: { id: number } }) =>
      this.categories.find((k) => k.id === where.id) ?? null,
    findFirst: async ({ where }: { where?: { name?: string } } = {}) =>
      this.categories.find((k) => where?.name === undefined || k.name === where.name) ?? null,
    create: async ({ data }: { data: { name: string; sortOrder?: number } }) => {
      const id = this.categories.reduce((maks, k) => Math.max(maks, k.id), 0) + 1;
      const kategori: DataKategori = {
        id,
        name: data.name,
        sortOrder: data.sortOrder ?? 0
      };
      this.categories.push(kategori);
      return kategori;
    }
  };

  staffModel = {
    findUnique: async ({ where }: { where: { id?: number; email?: string } }) => {
      return (
        this.staff.find(
          (s) =>
            (where.id !== undefined && s.id === where.id) ||
            (where.email !== undefined && s.email === where.email)
        ) ?? null
      );
    },
    findMany: async ({ orderBy }: { orderBy?: { id?: "asc" | "desc" } } = {}) => {
      const hasil = [...this.staff];
      if (orderBy?.id === "desc") hasil.sort((a, b) => b.id - a.id);
      else hasil.sort((a, b) => a.id - b.id);
      return hasil;
    },
    create: async ({
      data
    }: {
      data: {
        name: string;
        email: string;
        passwordHash: string;
        roles: ("OWNER" | "CASHIER" | "KITCHEN")[];
        active?: boolean;
      };
    }) => {
      const id = this.staff.reduce((maks, s) => Math.max(maks, s.id), 0) + 1;
      const sekarang = new Date();
      const staff: DataStaff = {
        id,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        roles: [...data.roles],
        active: data.active ?? true,
        createdAt: sekarang,
        updatedAt: sekarang
      };
      this.staff.push(staff);
      return staff;
    },
    update: async ({ where, data }: { where: { id: number }; data: Partial<DataStaff> }) => {
      const staff = this.staff.find((s) => s.id === where.id);
      if (!staff) throw new Error("Akun staf tidak ditemukan");
      Object.assign(staff, data, { updatedAt: new Date() });
      return staff;
    }
  };

  menuItemModel = {
    findMany: async ({ where }: { where?: { id?: { in?: number[] } } } = {}) => {
      const ids = where?.id?.in;
      return this.menuItems.filter((m) => !ids || ids.includes(m.id));
    },
    findUnique: async ({ where }: { where: { id: number } }) => {
      return this.menuItems.find((m) => m.id === where.id) ?? null;
    },
    create: async ({ data }: { data: Partial<DataMenu> & { name: string; price: number } }) => {
      const id = this.menuItems.reduce((maks, m) => Math.max(maks, m.id), 0) + 1;
      const item: DataMenu = {
        id,
        name: data.name,
        price: data.price,
        description: data.description ?? null,
        photoUrl: data.photoUrl ?? null,
        soldOut: data.soldOut ?? false,
        categoryId: data.categoryId ?? null
      };
      this.menuItems.push(item);
      return item;
    },
    update: async ({
      where,
      data
    }: {
      where: { id: number };
      data: Partial<DataMenu>;
    }) => {
      const item = this.menuItems.find((m) => m.id === where.id);
      if (!item) throw new Error("Menu tidak ditemukan");
      Object.assign(item, data);
      return item;
    },
    delete: async ({ where }: { where: { id: number } }) => {
      const index = this.menuItems.findIndex((m) => m.id === where.id);
      if (index < 0) throw new Error("Menu tidak ditemukan");
      const [dihapus] = this.menuItems.splice(index, 1);
      return dihapus;
    }
  };

  orderItemModel = {
    count: async ({ where }: { where?: { menuItemId?: number } } = {}) => {
      return this.orders.reduce(
        (jumlah, o) =>
          jumlah +
          o.items.filter((it) => where?.menuItemId === undefined || it.menuItemId === where.menuItemId)
            .length,
        0
      );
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
      const id = this.orders.reduce((maks, o) => Math.max(maks, o.id), 0) + 1;
      const order: DataPesanan = {
        id,
        code: String(data.code),
        orderDate: String(data.orderDate),
        channel: data.channel as DataPesanan["channel"],
        status: (data.status as DataPesanan["status"]) ?? "NEW",
        customerName: (data.customerName as string | null) ?? null,
        customerId: (data.customerId as number | null) ?? null,
        nomorMeja: (data.nomorMeja as string | null) ?? null,
        nomorTelepon: (data.nomorTelepon as string | null) ?? null,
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
      if (data.deliveryInfo && typeof data.deliveryInfo === "object" && "create" in data.deliveryInfo) {
        const info = (data.deliveryInfo as { create: Omit<DataDeliveryInfo, "id" | "orderId"> }).create;
        order.deliveryInfo = { ...info, id: 1, orderId: id };
      }
      if (data.payments && typeof data.payments === "object" && "create" in data.payments) {
        const bayar = (
          data.payments as {
            create: Omit<DataPembayaran, "id" | "orderId" | "paidAt"> & { paidAt?: Date };
          }
        ).create;
        const payment: DataPembayaran = {
          ...bayar,
          id: this.payments.reduce((maks, p) => Math.max(maks, p.id), 0) + 1,
          orderId: id,
          paidAt: bayar.paidAt ?? new Date()
        };
        this.payments.push(payment);
        order.payments.push(payment);
      }
      this.orders.push(order);
      return this.denganRelasi(order);
    },
    update: async ({ where, data }: { where: { id: number }; data: Record<string, unknown> }) => {
      const order = this.orders.find((o) => o.id === where.id);
      if (!order) throw new Error("Pesanan tidak ditemukan");

      for (const [kunci, nilai] of Object.entries(data)) {
        if (kunci === "items" || nilai === undefined) continue;
        (order as unknown as Record<string, unknown>)[kunci] = nilai;
      }

      if (data.items && typeof data.items === "object") {
        const items = data.items as {
          deleteMany?: unknown;
          create?: Omit<DataItemPesanan, "id" | "orderId">[];
        };
        if (items.deleteMany !== undefined) order.items = [];
        if (items.create) {
          for (const it of items.create) {
            order.items.push({ ...it, id: this.nextItemId(), orderId: order.id });
          }
        }
      }

      order.updatedAt = new Date();
      return this.denganRelasi(order);
    }
  };

  paymentModel = {
    create: async ({ data }: { data: Omit<DataPembayaran, "id" | "paidAt"> & { paidAt?: Date } }) => {
      const payment: DataPembayaran = {
        ...data,
        id: this.payments.reduce((maks, p) => Math.max(maks, p.id), 0) + 1,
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
      category: this.categoryModel,
      customer: this.customerModel,
      menuItem: this.menuItemModel,
      orderItem: this.orderItemModel,
      order: this.orderModel,
      payment: this.paymentModel
    } as unknown as PrismaClient;
  }

  private nextItemId(): number {
    return (
      this.orders.reduce((maks, o) => Math.max(maks, ...o.items.map((it) => it.id)), 0) + 1
    );
  }

  private denganRelasi(order: DataPesanan) {
    return {
      ...order,
      items: order.items.map((it) => ({
        ...it,
        menuItem: this.menuItems.find((m) => m.id === it.menuItemId) ?? { name: "Menu" }
      })),
      payments: order.payments,
      customer: order.customerId
        ? this.customers.find((c) => c.id === order.customerId) ?? null
        : null,
      table: null,
      deliveryInfo: order.deliveryInfo ?? null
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

export function akunDummy(
  peran: ("OWNER" | "CASHIER" | "KITCHEN")[],
  id: number,
  email: string
): DataStaff {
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
