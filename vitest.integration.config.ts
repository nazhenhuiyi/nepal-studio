import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const alias = {
  "@": resolve(__dirname, "src/renderer"),
  "@main": resolve(__dirname, "src/main"),
  "@shared": resolve(__dirname, "src/shared"),
};

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    include: ["test/integration/**/*.test.ts", "test/integration/**/*.test.tsx"],
  },
});
