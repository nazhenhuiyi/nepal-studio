import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import electron from "vite-plugin-electron/simple";

const alias = {
  "@": resolve(__dirname, "src/renderer"),
  "@main": resolve(__dirname, "src/main"),
  "@shared": resolve(__dirname, "src/shared"),
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    electron({
      main: {
        entry: "src/main/index.ts",
        vite: {
          resolve: {
            alias,
          },
          build: {
            outDir: "dist-electron/main",
            emptyOutDir: true,
            rollupOptions: {
              external: ["@openai/codex-sdk"],
              output: {
                inlineDynamicImports: true,
              },
            },
          },
        },
      },
      preload: {
        input: "src/preload/index.ts",
        vite: {
          resolve: {
            alias,
          },
          build: {
            outDir: "dist-electron/preload",
            emptyOutDir: true,
            rollupOptions: {
              output: {
                entryFileNames: "[name].cjs",
              },
            },
          },
        },
      },
    }),
  ],
  resolve: {
    alias,
  },
  build: {
    outDir: "dist/renderer",
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
