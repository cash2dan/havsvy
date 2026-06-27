import { useEffect, useState } from "react";
import { boundingBox } from "../utils/geo.js";

// Hämtar kustlinjer (OSM natural=coastline) runt positionen via Overpass,
// så radarn kan rita land som en riktig radar. Best effort – tyst vid fel.
// OBS: skärgårdsdata är tung; vi glesar ut och cachar per område i minnet.
const OVERPASS = "https://overpass-api.de/api/interpreter";
const MIN_DEG = 0.0018; // utglesning ~200 m – mer än nog för en 240 px radar
const cache = new Map(); // områdesnyckel -> linjer

export function useCoastline(lat, lon, radiusKm = 18, enabled = true) {
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(false);

  // Hämta bara om vi flyttat oss mer än ~0,1° (≈11 km)
  const key =
    lat != null && lon != null ? `${lat.toFixed(1)}:${lon.toFixed(1)}:${radiusKm}` : null;

  useEffect(() => {
    if (!enabled || key == null) {
      setLines([]);
      return;
    }
    if (cache.has(key)) {
      setLines(cache.get(key));
      return;
    }

    let cancelled = false;
    setLoading(true);
    const [[s, w], [n, e]] = boundingBox(lat, lon, radiusKm);
    // out geom; (INTE "geometry") ger varje ways nodkoordinater inline
    const query =
      `[out:json][timeout:25];` +
      `way["natural"="coastline"](${s},${w},${n},${e});` +
      `out geom;`;

    fetch(OVERPASS, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(query),
    })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const ls = [];
        for (const el of d.elements || []) {
          if (!el.geometry?.length) continue;
          const line = [];
          let last = null;
          for (const p of el.geometry) {
            if (
              !last ||
              Math.abs(p.lat - last.lat) > MIN_DEG ||
              Math.abs(p.lon - last.lon) > MIN_DEG
            ) {
              line.push({ lat: p.lat, lon: p.lon });
              last = p;
            }
          }
          if (line.length >= 2) ls.push(line);
        }
        cache.set(key, ls);
        setLines(ls);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  return { lines, loading };
}
