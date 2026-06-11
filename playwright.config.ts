import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "test/e2e/electron",
  outputDir: "test-output/playwright",
  timeout: 60_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
