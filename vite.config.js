import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Cache only the public app shell, excluding lazy CAD/PDF tools and user data.
function offlineShell() {
  return {
    name: "plotscale-offline-shell",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      const html = String(bundle["index.html"].source);
      const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
      const worker = readFileSync(new URL("./src/service-worker.js", import.meta.url), "utf8");
      const version = createHash("sha256").update(html + worker).digest("hex").slice(0, 16);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: worker.replace("__VERSION__", version).replace('["__ASSETS__"]', JSON.stringify(assets)),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineShell()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("@supabase")) return "cloud";
          if (id.includes("dexie")) return "local-database";
          if (id.includes("zustand")) return "state";
          if (
            id.includes("react-dom") ||
            id.includes("react-router") ||
            /node_modules[\\/]react[\\/]/.test(id)
          ) return "react-vendor";
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
