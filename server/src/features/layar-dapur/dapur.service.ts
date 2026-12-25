import type { AppContext } from "../../config/context.js";

// FR-KDS-01: antrean dapur berisi pesanan berstatus Diproses (NEW), dari yang paling lama.
export function daftarPesananDapur(ctx: AppContext) {
  return ctx.prisma.order.findMany({
    where: { status: "NEW" },
    include: {
      items: { include: { menuItem: true } },
      table: true,
      customer: true,
      deliveryInfo: true
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }]
  });
}
