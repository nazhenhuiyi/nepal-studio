import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/e2e/cutout/**/*.e2e.ts"],
    testTimeout: 180_000,
  },
});
