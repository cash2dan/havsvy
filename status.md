# Status

_Senast uppdaterad: 2026-06-27_

## Senaste tillägg (navigation)
- [x] Ruttspårning: egen position loggas var 5:e sek, ritas som avtonande linje på kartan ([useTrack.js])
- [x] Fart (kn) beräknas från spårets senaste segment (funkar även med manuell testposition)
- [x] Waypoint-läge: knapp aktiverar klick-på-karta för att sätta punkter; klicka på en punkt för att radera
- [x] Ruttlinje genom waypoints + gul streckad "aktiv leg" från egen position till nästa punkt
- [x] NavHUD ovanpå kartan: bäring, avstånd (km/NM), fart, tid kvar och ETA (klockslag)
- [x] "✓ Nådd" hoppar till nästa waypoint, "✕ Rensa" tömmer rutten

## Tidigare


## Klart ✅
- [x] Projektstruktur uppsatt (React 19 + Vite 6 + Tailwind v4 + Leaflet + PWA)
- [x] Alla dependencies installerade
- [x] Marin karta (Leaflet): OSM-bas + OpenSeaMap seamark-overlay
- [x] GPS-position som blå puls-prick, auto-centrering (följläge + "Centrera"-knapp)
- [x] Fartyg som klickbara ikoner med roterad kurspil på kartan
- [x] Radarvy – roterande canvas-radar med blippar och kurslinjer (från reference.jsx)
- [x] Kompassros – roterar med DeviceOrientationEvent, "Aktivera kompass"-knapp för iOS
- [x] Marint väder från Open-Meteo (våghöjd, dyning, vind m/s, Beaufort, vindriktning)
- [x] Fartygslista sorterad på avstånd, expanderbar (kurs, fart, destination, bäring, MMSI)
- [x] Live AIS via aisstream.io WebSocket, bounding box + 50 km radiefilter, reconnect
- [x] PWA: manifest, service worker, offline-cachning av karttiles
- [x] GitHub Actions-workflow för Pages-deploy
- [x] CLAUDE.md + status.md
- [x] Produktionsbygge verifierat (`npm run build` OK)

## Kvar / nästa steg 🔜
- [ ] **Git:** initialt commit + push till `cash2dan/havsvy` (repo ej skapat på GitHub än)
- [ ] **GitHub:** sätt Pages-källa till "GitHub Actions"
- [ ] **GitHub:** lägg till repo-secret `VITE_AISSTREAM_KEY`
- [ ] Testa på riktig telefon (GPS + kompass kräver HTTPS — funkar efter Pages-deploy)
- [ ] Verifiera live AIS-flöde med riktig position till sjöss / vid kust

## Kända begränsningar / beslut
- AIS-nyckeln blir publik i klient-bundlen (ofrånkomligt för statisk browser-PWA). Gratis nyckel, kan roteras.
- PWA-ikoner är SVG (`sizes: any`) i stället för PNG — funkar på moderna Android/Chrome.
- Använder Leaflet imperativt (ej react-leaflet) för full kontroll på overlay + ikoner.
- Layout är flikbaserad (Karta/Radar/Fartyg) för mobil-PWA; reference.jsx har desktop-2-kolumnslayout.

## Användbart
- Lokalt: `npm run dev` → http://localhost:5173/havsvy/
- Live (efter deploy): https://cash2dan.github.io/havsvy/
