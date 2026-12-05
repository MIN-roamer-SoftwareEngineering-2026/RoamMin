import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const API_PROXY = {
  "/api": {
    target: "http://localhost:8080",
    changeOrigin: true,
  },
};

// Framework code, strings and icons change far less often than pages. Giving
// them their own files means a release only invalidates the page chunks, and the
// browser can reuse the rest from cache.
function vendorChunk(id: string): string | undefined {
  if (!id.includes("node_modules")) return undefined;
  if (id.includes("@phosphor-icons")) return "vendor-icons";
  if (
    /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|zustand)[\\/]/.test(
      id,
    )
  ) {
    return "vendor-react";
  }
  if (id.includes("i18next")) return "vendor-i18n";
  if (id.includes("axios")) return "vendor-http";
  // Leaflet is only imported by the lazy map, so its file stays lazy as well.
  if (id.includes("leaflet")) return "vendor-leaflet";
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Some editors save files by atomic replace, which makes the native file
    // watcher throw EBUSY on Windows. Polling keeps HMR stable during demos.
    watch: {
      usePolling: true,
      interval: 300,
    },
    proxy: API_PROXY,
  },
  // `vite preview` serves the built files; proxying keeps a production build
  // usable for the rehearsal on 12/12 without pointing it at a second origin.
  preview: {
    port: 4173,
    proxy: API_PROXY,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
});
