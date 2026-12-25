import "dotenv/config";
import { defineConfig } from "prisma/config";

// prisma generate tidak membutuhkan koneksi database; perintah migrate/dev membutuhkan
// DATABASE_URL dari variabel lingkungan (tidak pernah ditulis ke repositori).
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DATABASE_URL ?? ""
  },
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts"
  }
});
