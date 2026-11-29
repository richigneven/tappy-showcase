import { defineConfig } from "vitest/config";
import path from "node:path";

// Tests für die reine Logik in lib/ (ohne Browser, ohne Datenbank)
export default defineConfig({
  test: { include: ["tests/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, ".") } },
});
