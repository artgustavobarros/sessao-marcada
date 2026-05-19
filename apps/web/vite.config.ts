import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tailwindcss(), tanstackRouter(), react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return;
          }

          if (id.includes("/react/") || id.includes("/react-dom/")) {
            return "vendor-react";
          }

          if (id.includes("/@tanstack/")) {
            return "vendor-tanstack";
          }

          if (
            id.includes("/react-hook-form/") ||
            id.includes("/@hookform/") ||
            id.includes("/@t3-oss/") ||
            id.includes("/zod/")
          ) {
            return "vendor-forms";
          }

          if (id.includes("/radix-ui/") || id.includes("/@radix-ui/")) {
            return "vendor-radix";
          }

          if (id.includes("/date-fns/") || id.includes("/react-day-picker/")) {
            return "vendor-dates";
          }

          if (id.includes("/lucide-react/")) {
            return "vendor-icons";
          }

          if (id.includes("/axios/")) {
            return "vendor-http";
          }

          return "vendor";
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    host: true,
  },
  test: {
    environment: "node",
    globals: true,
    include: ["tests/**/*.spec.ts"],
    env: {
      VITE_API_URL: "https://api.example.com",
      VITE_WEB_URL: "https://web.example.com",
    },
  },
});
