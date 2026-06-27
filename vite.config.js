import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Repo: cash2dan/havsvy -> serveras på https://cash2dan.github.io/havsvy/
export default defineConfig({
  base: "/havsvy/",
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "icons/icon.svg"],
      manifest: {
        name: "HavsVy – Maritim situationsbild",
        short_name: "HavsVy",
        description: "Marin karta, radar, kompass, väder och live AIS-fartyg.",
        theme_color: "#080f1a",
        background_color: "#080f1a",
        display: "standalone",
        orientation: "any",
        scope: "/havsvy/",
        start_url: "/havsvy/",
        icons: [
          { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" },
          { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ],
      },
      workbox: {
        // Cacha karttiles för offline-användning till sjöss
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tile\.openstreetmap\.org\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "osm-tiles",
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: /^https:\/\/tiles\.openseamap\.org\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "openseamap-tiles",
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
});
