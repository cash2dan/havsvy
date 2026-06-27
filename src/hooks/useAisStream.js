import { useEffect, useRef, useState } from "react";
import { boundingBox } from "../utils/geo.js";
import { shipCategory, mmsiFlag } from "../utils/ais.js";

const AIS_URL = "wss://stream.aisstream.io/v0/stream";
const STALE_MS = 10 * 60 * 1000; // ta bort fartyg som inte uppdaterats på 10 min

// Live AIS via aisstream.io.
// Prenumererar på kartans synliga område (bounds) + en box runt egen position,
// så fartyg syns i kartan oberoende av var man själv befinner sig.
// Reconnectar när området ändras mer än ~0,1°.
export function useAisStream(lat, lon, bounds, apiKey, radiusKm = 50) {
  const [vessels, setVessels] = useState([]);
  const [status, setStatus] = useState(apiKey ? "⏳ Ansluter…" : "🔑 Saknar nyckel");
  const storeRef = useRef(new Map()); // mmsi -> vessel
  const wsRef = useRef(null);

  const r1 = (n) => (n == null ? "_" : n.toFixed(1));
  // Stabil nyckel så vi inte reconnectar vid varje liten förflyttning
  const subKey =
    lat != null && lon != null
      ? `${r1(lat)}:${r1(lon)}|${r1(bounds?.south)}:${r1(bounds?.west)}:${r1(bounds?.north)}:${r1(bounds?.east)}`
      : null;

  useEffect(() => {
    if (!apiKey || subKey == null) return;

    let closedByUs = false;
    let retryTimer = null;
    // Box runt egen position (för radar/lista) + kartans vy (för kartan)
    const boxes = [boundingBox(lat, lon, radiusKm)];
    if (bounds) {
      boxes.push([
        [bounds.south, bounds.west],
        [bounds.north, bounds.east],
      ]);
    }

    function flush() {
      setVessels(Array.from(storeRef.current.values()));
    }

    function connect() {
      const ws = new WebSocket(AIS_URL);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus("📡 AIS live");
        ws.send(
          JSON.stringify({
            APIKey: apiKey,
            BoundingBoxes: boxes,
            FilterMessageTypes: ["PositionReport", "ShipStaticData"],
          })
        );
      };

      // aisstream.io skickar binära frames – kan bli string, ArrayBuffer eller Blob
      ws.onmessage = (evt) => {
        const raw = evt.data;
        if (typeof raw === "string") handleText(raw);
        else if (raw instanceof ArrayBuffer) handleText(new TextDecoder().decode(raw));
        else if (raw && typeof raw.text === "function") raw.text().then(handleText);
      };

      function handleText(text) {
        let data;
        try {
          data = JSON.parse(text);
        } catch {
          return;
        }
        if (data.error) {
          setStatus(`⚠️ ${data.error}`);
          return;
        }
        const meta = data.MetaData || {};
        const mmsi = String(meta.MMSI ?? meta.MMSI_String ?? "");
        if (!mmsi) return;

        const store = storeRef.current;
        const prev = store.get(mmsi) || { mmsi, type: "Vessel", flag: mmsiFlag(mmsi) };

        if (data.MessageType === "PositionReport") {
          const p = data.Message?.PositionReport || {};
          store.set(mmsi, {
            ...prev,
            name: prev.name || meta.ShipName?.trim() || `MMSI ${mmsi}`,
            lat: p.Latitude ?? meta.latitude,
            lon: p.Longitude ?? meta.longitude,
            cog: Math.round(p.Cog ?? prev.cog ?? 0),
            sog: Number((p.Sog ?? prev.sog ?? 0).toFixed(1)),
            heading: p.TrueHeading,
            updated: Date.now(),
          });
        } else if (data.MessageType === "ShipStaticData") {
          const s = data.Message?.ShipStaticData || {};
          store.set(mmsi, {
            ...prev,
            name: s.Name?.trim() || meta.ShipName?.trim() || prev.name || `MMSI ${mmsi}`,
            type: shipCategory(s.Type),
            destination: s.Destination?.trim() || prev.destination,
            updated: Date.now(),
          });
        }
        flush();
      };

      ws.onclose = () => {
        if (closedByUs) return;
        setStatus("🔌 Återansluter…");
        retryTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => ws.close();
    }

    connect();

    // Rensa gamla fartyg periodiskt
    const cleanup = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [k, v] of storeRef.current) {
        if (now - (v.updated || 0) > STALE_MS) {
          storeRef.current.delete(k);
          changed = true;
        }
      }
      if (changed) flush();
    }, 60 * 1000);

    return () => {
      closedByUs = true;
      clearTimeout(retryTimer);
      clearInterval(cleanup);
      wsRef.current?.close();
    };
  }, [subKey, apiKey, radiusKm]); // eslint-disable-line react-hooks/exhaustive-deps

  return { vessels, status };
}
