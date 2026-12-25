import { defineConfig } from "vitest/config";

// NFR-09: setiap kebutuhan Must punya uji otomatis dan cakupan baris logika inti minimal 60%.
export default defineConfig({
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      reporter: ["text"],
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/core/db.ts", "src/app.ts"],
      thresholds: {
        lines: 60
      }
    }
  }
});
