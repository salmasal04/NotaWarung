-- FR-ORD-06/07/08: kolom penanda pesanan dan hubungan pesanan ke pelanggan.
ALTER TABLE "Order"
ADD COLUMN "customerId" INTEGER,
ADD COLUMN "nomorMeja" TEXT,
ADD COLUMN "nomorTelepon" TEXT;

CREATE INDEX "Order_customerId_idx" ON "Order"("customerId");

ALTER TABLE "Order"
ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
