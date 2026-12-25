import bcrypt from "bcryptjs";
import { buatPrismaClient } from "../src/core/db.js";
import { type PaymentMethod } from "../src/generated/prisma/client.js";
import { jakartaDateString } from "../src/config/waktu.js";

const prisma = buatPrismaClient();

const DEMO_ACCOUNTS = [
  { name: "Pemilik Demo", email: "pemilik@notawarung.test", password: "Pemilik123!", roles: ["OWNER"] as const },
  { name: "Kasir Demo", email: "kasir@notawarung.test", password: "Kasir123!", roles: ["CASHIER"] as const },
  { name: "Staf Dapur Demo", email: "dapur@notawarung.test", password: "Dapur123!", roles: ["KITCHEN"] as const }
];

const DEMO_MENU = [
  { id: 1, name: "Nasi Goreng Kampung", price: 15000, category: "Makanan", photoUrl: "/images/nasi-goreng.jpg" },
  { id: 2, name: "Mie Goreng Warung", price: 13000, category: "Makanan", photoUrl: "/images/mie-goreng.jpg" },
  { id: 3, name: "Ayam Penyet Sambal", price: 20000, category: "Makanan", photoUrl: "/images/ayam-penyet.jpg" },
  { id: 4, name: "Es Teh Manis", price: 5000, category: "Minuman", photoUrl: "/images/es-teh.jpg" },
  { id: 5, name: "Kopi Hitam Tubruk", price: 6000, category: "Minuman", photoUrl: "/images/kopi-hitam.jpg", soldOut: true }
];

async function main() {
  await prisma.outlet.upsert({
    where: { id: 1 },
    update: { name: "Warung Kita" },
    create: { id: 1, name: "Warung Kita", address: "Jl. Contoh No. 1" }
  });

  for (const akun of DEMO_ACCOUNTS) {
    const passwordHash = await bcrypt.hash(akun.password, 10);
    await prisma.staff.upsert({
      where: { email: akun.email },
      update: { name: akun.name, passwordHash, roles: [...akun.roles], active: true },
      create: { name: akun.name, email: akun.email, passwordHash, roles: [...akun.roles] }
    });
  }

  for (const kategori of ["Makanan", "Minuman"]) {
    await prisma.category.upsert({
      where: { id: kategori === "Makanan" ? 1 : 2 },
      update: { name: kategori },
      create: { id: kategori === "Makanan" ? 1 : 2, name: kategori }
    });
  }

  for (const menu of DEMO_MENU) {
    await prisma.menuItem.upsert({
      where: { id: menu.id },
      update: {
        name: menu.name,
        price: menu.price,
        photoUrl: menu.photoUrl,
        soldOut: menu.soldOut ?? false,
        categoryId: menu.category === "Makanan" ? 1 : 2
      },
      create: {
        id: menu.id,
        name: menu.name,
        price: menu.price,
        photoUrl: menu.photoUrl,
        soldOut: menu.soldOut ?? false,
        categoryId: menu.category === "Makanan" ? 1 : 2
      }
    });
  }

  for (let nomor = 1; nomor <= 4; nomor++) {
    await prisma.diningTable.upsert({
      where: { number: nomor },
      update: {},
      create: { number: nomor, seats: 4, qrToken: `meja-${nomor}` }
    });
  }

  // Seed memakai id eksplisit untuk sebagian tabel; sinkronkan sequence agar insert berikutnya tidak bentrok.
  for (const tabel of ["Outlet", "Category", "MenuItem"]) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${tabel}"', 'id'), COALESCE((SELECT MAX("id") FROM "${tabel}"), 0) + 1, false)`
    );
  }

  // Data contoh agar laporan rekap langsung bisa dicoba; dijalankan hanya jika belum ada pesanan.
  if ((await prisma.order.count()) === 0) {
    const sekarang = new Date();
    const kemarin = new Date(sekarang.getTime() - 24 * 60 * 60 * 1000);
    const hariIni = jakartaDateString(sekarang);
    const hariKemarin = jakartaDateString(kemarin);

    const contoh = [
      {
        code: "A-001",
        orderDate: hariKemarin,
        createdAt: kemarin,
        status: "COMPLETED" as const,
        channel: "DINE_IN" as const,
        customerName: "Pelanggan Contoh",
        nomorMeja: "1",
        total: 35000,
        items: [
          { menuItemId: 1, quantity: 2, unitPrice: 15000 },
          { menuItemId: 4, quantity: 1, unitPrice: 5000 }
        ],
        payments: [
          { method: "CASH" as PaymentMethod, amount: 35000, cashReceived: 50000, paidAt: kemarin }
        ]
      },
      {
        code: "A-001",
        orderDate: hariIni,
        createdAt: sekarang,
        status: "COMPLETED" as const,
        channel: "TAKEAWAY" as const,
        customerName: "Pelanggan Contoh",
        nomorTelepon: "081234567890",
        total: 28000,
        items: [
          { menuItemId: 2, quantity: 1, unitPrice: 13000 },
          { menuItemId: 3, quantity: 1, unitPrice: 20000 }
        ],
        payments: [{ method: "QRIS" as PaymentMethod, amount: 28000, paidAt: sekarang }]
      },
      {
        code: "A-002",
        orderDate: hariIni,
        createdAt: sekarang,
        status: "CANCELLED" as const,
        cancelReason: "Pelanggan membatalkan",
        channel: "DINE_IN" as const,
        nomorMeja: "2",
        total: 20000,
        items: [{ menuItemId: 3, quantity: 1, unitPrice: 20000 }],
        payments: []
      }
    ];

    for (const o of contoh) {
      await prisma.order.create({
        data: {
          code: o.code,
          orderDate: o.orderDate,
          createdAt: o.createdAt,
          status: o.status,
          channel: o.channel,
          customerName: "customerName" in o ? o.customerName : null,
          nomorMeja: "nomorMeja" in o ? o.nomorMeja : null,
          nomorTelepon: "nomorTelepon" in o ? o.nomorTelepon : null,
          cancelReason: "cancelReason" in o ? o.cancelReason : null,
          total: o.total,
          items: { create: o.items },
          payments: {
            create: o.payments.map((p) => ({
              method: p.method,
              amount: p.amount,
              paidAt: p.paidAt,
              cashReceived: "cashReceived" in p ? p.cashReceived : null
            }))
          }
        }
      });
    }
  }

  console.log("[NotaWarung] Seed selesai: akun demo, menu, meja, dan data contoh siap.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
