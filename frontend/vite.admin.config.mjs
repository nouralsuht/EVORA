import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    manifest: "manifest.json",
    outDir: fileURLToPath(new URL("../backend/public/admin-assets/", import.meta.url)),
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: {
      input: fileURLToPath(new URL("./src/admin/main.jsx", import.meta.url)),
    },
  },
});
