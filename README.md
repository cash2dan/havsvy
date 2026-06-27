# ⚓ HavsVy

Maritim situationsbild som PWA – marin karta, radar, kompass, marint väder och live AIS-fartyg.

![Stack](https://img.shields.io/badge/React-19-00d4ff) ![Vite](https://img.shields.io/badge/Vite-6-080f1a) ![PWA](https://img.shields.io/badge/PWA-offline-00ff88)

## Funktioner
- 🗺️ **Marin karta** – OpenStreetMap + OpenSeaMap-overlay (Leaflet), din GPS-position och klickbara fartyg med kurspilar
- 📡 **Radarvy** – roterande canvas-radar med fartygsblippar
- 🧭 **Kompassros** – live via telefonens kompass (DeviceOrientationEvent)
- 🌊 **Marint väder** – våghöjd, dyning, vind, Beaufort, vindriktning (Open-Meteo)
- 🚢 **Fartygslista** – sorterad på avstånd, live AIS via aisstream.io
- 📱 **PWA** – installerbar, offline-cachning av karttiles

## Snabbstart
```bash
npm install
cp .env.example .env   # fyll i VITE_AISSTREAM_KEY från https://aisstream.io
npm run dev
```

Öppna http://localhost:5173/havsvy/

## Deploy
Pushas till `main` → GitHub Actions bygger och deployar till GitHub Pages.
Se [CLAUDE.md](./CLAUDE.md) för full setup (Pages-källa + repo-secret).

Live: https://cash2dan.github.io/havsvy/
