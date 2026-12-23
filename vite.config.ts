import { defineConfig } from "vite";

// base "./" permite servir o build de qualquer caminho (GitHub Pages, subpastas).
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    sourcemap: false,
    chunkSizeWarningLimit: 1200
  },
  server: {
    port: 5173
  },
  preview: {
    port: 4173
  }
});