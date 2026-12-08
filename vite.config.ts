import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    // The backend's invite / reset links point at http://localhost:5173.
    port: 5173,
    strictPort: true,
  },
  preview: { port: 4173 },
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks so app updates don't bust the whole cache.
        manualChunks(id: string) {
          if (/node_modules\/(react|react-dom|react-router|scheduler)\//.test(id)) return "react";
          if (/node_modules\/(recharts|d3-|victory-vendor)/.test(id)) return "charts";
          return undefined;
        },
      },
    },
  },
});
