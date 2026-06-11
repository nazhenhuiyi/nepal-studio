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
    include: ["test/unit/**/*.test.ts", "test/unit/**/*.test.tsx"],
  },
});
