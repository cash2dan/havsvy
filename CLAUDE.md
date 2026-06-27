# HavsVy

Maritim situationsbild som PWA – marin karta, radar, kompass, marint väder och live AIS-fartyg.

## Stack
- **React 19** + **Vite 6**
- **Tailwind CSS v4** (via `@tailwindcss/vite`) – design är till stor del inline-stilar portade från `reference.jsx`
- **Leaflet 1.9** (imperativt, ej react-leaflet) för kartan
- **vite-plugin-pwa** – service worker, offline-cachning av karttiles, manifest
- Deploy: **GitHub Pages** via GitHub Actions

## Köra lokalt
```bash
npm install
npm run dev      # http://localhost:5173/havsvy/
npm run build    # bygger till dist/
npm run preview  # förhandsgranska prod-bygget
```

GPS, kompass och `navigator.geolocation` kräver **HTTPS** (eller localhost). Kompass på iOS kräver dessutom ett användarklick → knappen "Aktivera kompass" i headern.

## Miljövariabler
| Variabel | Beskrivning |
|----------|-------------|
| `VITE_AISSTREAM_KEY` | Nyckel från [aisstream.io](https://aisstream.io). Lokalt i `.env` (gitignored). I CI som repo-secret. |

⚠️ **Säkerhet:** appen är helt statisk, så AIS-nyckeln byggs in i klient-bundlen och är publikt synlig. Det är ofrånkomligt för en ren browser-PWA mot aisstream.io. Nyckeln är gratis – rotera den vid behov på aisstream.io.

## Arkitektur
```
src/
  main.jsx              # React-rot
  App.jsx               # Layout + flikar (Karta/Radar/Fartyg), kopplar ihop allt
  index.css            # Tailwind-import, Leaflet-tema, globala stilar
  components/
    MapView.jsx         # Leaflet: OSM-bas + OpenSeaMap-overlay, GPS-prick, fartyg m. kurspil
    RadarSweep.jsx      # Roterande canvas-radar (från reference.jsx)
    CompassRose.jsx     # SVG-kompass som roterar med heading
    WeatherCard.jsx     # Marint väder-rutnät (Open-Meteo)
    VesselList.jsx      # Fartygslista sorterad på avstånd, expanderbar
    VesselTypeIcon.jsx  # Emoji per fartygstyp
  hooks/
    useGeolocation.js   # watchPosition, fallback Göteborg
    useCompass.js       # DeviceOrientationEvent + iOS requestPermission
    useWeather.js       # Open-Meteo Marine API
    useAisStream.js     # aisstream.io WebSocket, bounding box, reconnect, stale-rensning
  utils/
    geo.js              # haversine, bearing, boundingBox
    ais.js              # AIS-typkod -> kategori, MMSI MID -> flagga
```

## Dataflöden
- **GPS** → `pos` → centrerar karta (följläge), driver väder, AIS bounding box och avståndssortering.
- **AIS** → WebSocket prenumererar på en ~50 km bounding box runt `pos`. `PositionReport` + `ShipStaticData` slås ihop per MMSI. App filtrerar till 50 km radie (haversine) och sorterar på avstånd.
- **Väder** → Open-Meteo Marine: våghöjd, dyning, vind (m/s), vindriktning. Beaufort beräknas i `WeatherCard`.
- **Kompass** → `heading` (0–360°) driver `CompassRose`.

## Deploy (GitHub Pages)
1. Repo: `cash2dan/havsvy`. `base` i `vite.config.js` är `/havsvy/`.
2. I GitHub: **Settings → Pages → Build and deployment → Source = GitHub Actions**.
3. Lägg till repo-secret **`VITE_AISSTREAM_KEY`** (Settings → Secrets and variables → Actions).
4. Push till `main` → workflowen `.github/workflows/deploy.yml` bygger och deployar.
5. Live på `https://cash2dan.github.io/havsvy/`.

## Att tänka på vid ändringar
- Designen ska följa `reference.jsx`: mörkt nautiskt tema, JetBrains Mono för data, palett mörkblå `#040d18`/`#080f1a` + cyan `#00d4ff` + grön blip `#00ff88`.
- `reference.jsx` är ursprungsdesignen (demo-fartyg). Behåll som referens, redigera inte för funktionalitet.
- Kartan är alltid monterad (döljs med `visibility`) så Leaflet inte tappar state vid flikbyte.
