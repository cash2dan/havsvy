import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet-rotate"; // patchar L med kartrotation (setBearing m.m.)
import { bearing, haversine } from "../utils/geo.js";

// Fartygsikon: roterad pil (kurs) + prick. Färgas cyan om vald.
// mapBearing kompenserar för kartrotation (markörer roterar inte med kartan).
function vesselIcon(v, active, mapBearing = 0) {
  const color = active ? "#00d4ff" : "#00ff88";
  const course = v.heading != null && v.heading < 360 ? v.heading : v.cog || 0;
  const rot = mapBearing + course;
  return L.divIcon({
    className: "havsvy-vessel",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `
      <svg width="26" height="26" viewBox="0 0 26 26">
        <g transform="rotate(${rot} 13 13)">
          <path d="M13 2 L18 22 L13 17 L8 22 Z" fill="${color}" stroke="#040d18" stroke-width="0.8"/>
        </g>
      </svg>`,
  });
}

// Info-ruta som visas vid klick på ett fartyg
function vesselPopup(v, pos) {
  const brg = Math.round(bearing(pos.lat, pos.lon, v.lat, v.lon));
  const dist = (v.dist ?? haversine(pos.lat, pos.lon, v.lat, v.lon)).toFixed(1);
  const row = (l, val) =>
    `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px">
      <span style="color:#4a7a9b;letter-spacing:1px">${l}</span>
      <span style="color:#00d4ff">${val}</span>
    </div>`;
  return `<div style="font-family:'JetBrains Mono',monospace;font-size:11px;min-width:160px">
    <div style="font-weight:700;color:#c8dde8;margin-bottom:6px">${v.flag} ${v.name}</div>
    ${row("TYP", v.type)}
    ${row("AVSTÅND", dist + " km")}
    ${row("BÄRING", brg + "°")}
    ${row("KURS", (v.cog ?? "–") + "°")}
    ${row("FART", (v.sog ?? "–") + " kn")}
    ${row("DEST", v.destination || "–")}
    ${row("MMSI", v.mmsi)}
  </div>`;
}

// Numrerad waypoint-markör (första = aktiv = gul)
function waypointIcon(n, active) {
  const color = active ? "#ffcc00" : "#00d4ff";
  return L.divIcon({
    className: "",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:50%;background:${color};color:#040d18;
      border:2px solid #040d18;display:flex;align-items:center;justify-content:center;
      font:700 11px 'JetBrains Mono',monospace;box-shadow:0 0 6px ${color}">${n}</div>`,
  });
}

export default function MapView({
  vessels,
  pos,
  selected,
  onSelect,
  follow,
  onUserPan,
  onMovePosition,
  onBoundsChange,
  track = [],
  waypoints = [],
  waypointMode = false,
  onAddWaypoint,
  onRemoveWaypoint,
  onMoveWaypoint,
  orientation = "north", // "north" | "course" | "free"
  course = null, // egen kurs över grund (grader)
}) {
  const mapRef = useRef(null);
  const bearingRef = useRef(0); // aktuell kartrotation (grader)
  const selfRef = useRef(null);
  const layerRef = useRef(null);
  const trackLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const activeLayerRef = useRef(null);
  const wpLayerRef = useRef(null);
  const markersRef = useRef(new Map()); // mmsi -> marker
  // Senaste callbacks/props för handlers som sätts upp en gång
  const cbRef = useRef({});
  cbRef.current = { onMovePosition, onBoundsChange, onAddWaypoint, onRemoveWaypoint, onMoveWaypoint, pos };

  // Initiera kartan en gång
  useEffect(() => {
    const container = document.getElementById("havsvy-map");
    // Skydda mot dubbel-init (React StrictMode / Vite HMR) som annars kastar
    // "Map container is already initialized" och kraschar hela appen.
    if (!container || container._leaflet_id) return;

    const map = L.map(container, {
      center: [pos.lat, pos.lon],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
      rotate: true,
      touchRotate: true, // två fingrar = snurra på telefon
      rotateControl: false, // egen knapp istället
      bearing: 0,
    });
    mapRef.current = map;

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    L.tileLayer("https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenSeaMap",
    }).addTo(map);

    selfRef.current = L.marker([pos.lat, pos.lon], {
      icon: L.divIcon({ className: "", html: '<div class="havsvy-self"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
      zIndexOffset: 1000,
      draggable: true,
    }).addTo(map);
    selfRef.current.bindTooltip("Dra för att flytta positionen", {
      direction: "top",
      offset: [0, -10],
    });
    selfRef.current.on("dragend", (e) => {
      const { lat, lng } = e.target.getLatLng();
      cbRef.current.onMovePosition?.({ lat, lon: lng });
    });

    // Lager: spår + ruttlinjer ligger i overlayPane (under markörer automatiskt)
    trackLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    activeLayerRef.current = L.layerGroup().addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    wpLayerRef.current = L.layerGroup().addTo(map);

    // Sluta följa när användaren drar kartan manuellt
    map.on("dragstart", () => onUserPan?.());

    // När kartan roterar: kompensera fartygens kurspilar (markörer roterar inte
    // med kartan). Throttlas till hela grader för prestanda.
    let lastRound = 0;
    map.on("rotate", () => {
      const b = map.getBearing();
      bearingRef.current = b;
      const r = Math.round(b);
      if (r === lastRound) return;
      lastRound = r;
      for (const m of markersRef.current.values()) {
        if (m._v) m.setIcon(vesselIcon(m._v, m._active, b));
      }
    });

    // Rapportera synligt område uppåt (för AIS-prenumeration) – moveend = efter pan/zoom
    const emitBounds = () => {
      const b = map.getBounds();
      cbRef.current.onBoundsChange?.({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
    };
    map.on("moveend", emitBounds);
    emitBounds();

    return () => {
      map.remove();
      mapRef.current = null;
      selfRef.current = null;
      layerRef.current = null;
      trackLayerRef.current = null;
      routeLayerRef.current = null;
      activeLayerRef.current = null;
      wpLayerRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Uppdatera egen position + ev. auto-centrering
  useEffect(() => {
    selfRef.current?.setLatLng([pos.lat, pos.lon]);
    if (follow) mapRef.current?.panTo([pos.lat, pos.lon], { animate: true });
  }, [pos.lat, pos.lon, follow]);

  // Rita om fartygsmarkörer
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const seen = new Set();

    vessels.forEach((v) => {
      if (v.lat == null || v.lon == null) return;
      seen.add(v.mmsi);
      const active = selected?.mmsi === v.mmsi;
      const html = vesselPopup(v, pos);
      const b = bearingRef.current;
      let m = markersRef.current.get(v.mmsi);
      if (!m) {
        m = L.marker([v.lat, v.lon], { icon: vesselIcon(v, active, b) });
        m.bindPopup(html);
        m.on("click", () => onSelect(v));
        m.addTo(layer);
        markersRef.current.set(v.mmsi, m);
      } else {
        m.setLatLng([v.lat, v.lon]);
        m.setIcon(vesselIcon(v, active, b));
        m.setPopupContent(html);
      }
      m._v = v; // för rotate-kompensation
      m._active = active;
    });

    // Ta bort markörer för fartyg som försvunnit
    for (const [mmsi, m] of markersRef.current) {
      if (!seen.has(mmsi)) {
        layer.removeLayer(m);
        markersRef.current.delete(mmsi);
      }
    }
  }, [vessels, selected, onSelect]);

  // Rita avtonande spårlinje (äldst = mest genomskinlig)
  useEffect(() => {
    const layer = trackLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const n = track.length;
    for (let i = 1; i < n; i++) {
      const frac = (n - 1) > 0 ? i / (n - 1) : 1; // nyaste = 1
      L.polyline(
        [
          [track[i - 1].lat, track[i - 1].lon],
          [track[i].lat, track[i].lon],
        ],
        { color: "#00d4ff", weight: 3, opacity: 0.12 + 0.78 * frac }
      ).addTo(layer);
    }
  }, [track]);

  // Rita waypoint-markörer + ruttlinje genom dem
  useEffect(() => {
    const wl = wpLayerRef.current;
    const rl = routeLayerRef.current;
    if (!wl || !rl) return;
    wl.clearLayers();
    rl.clearLayers();

    if (waypoints.length > 1) {
      L.polyline(
        waypoints.map((w) => [w.lat, w.lon]),
        { color: "#ffcc00", weight: 2, opacity: 0.6, dashArray: "4 6" }
      ).addTo(rl);
    }

    waypoints.forEach((w, i) => {
      const m = L.marker([w.lat, w.lon], { icon: waypointIcon(i + 1, i === 0), draggable: true });
      m.bindTooltip("Dra för att flytta · klicka för att radera", { direction: "top", offset: [0, -12] });
      m.on("click", (e) => {
        L.DomEvent.stop(e);
        cbRef.current.onRemoveWaypoint?.(w.id);
      });
      m.on("dragend", (e) => {
        const { lat, lng } = e.target.getLatLng();
        cbRef.current.onMoveWaypoint?.(w.id, { lat, lon: lng });
      });
      m.addTo(wl);
    });
  }, [waypoints]);

  // Aktiv leg: linje från egen position till nästa waypoint (beror på pos)
  useEffect(() => {
    const al = activeLayerRef.current;
    if (!al) return;
    al.clearLayers();
    if (waypoints.length) {
      L.polyline(
        [
          [pos.lat, pos.lon],
          [waypoints[0].lat, waypoints[0].lon],
        ],
        { color: "#ffcc00", weight: 2.5, opacity: 0.9, dashArray: "8 6" }
      ).addTo(al);
    }
  }, [waypoints, pos.lat, pos.lon]);

  // Kartorientering: nord upp / färdriktning upp (course-up). "free" = manuellt.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.setBearing) return;
    if (orientation === "north") map.setBearing(0);
    else if (orientation === "course" && course != null) map.setBearing(-course);
    // "free": rör inte bäringen – användaren snurrar själv
  }, [orientation, course]);

  // Waypoint-läge: hårkors + klick på kartan lägger till punkt
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getContainer();
    if (!waypointMode) return;
    c.style.cursor = "crosshair";
    const handler = (e) =>
      cbRef.current.onAddWaypoint?.({ lat: e.latlng.lat, lon: e.latlng.lng });
    map.on("click", handler);
    return () => {
      map.off("click", handler);
      c.style.cursor = "";
    };
  }, [waypointMode]);

  return <div id="havsvy-map" style={{ width: "100%", height: "100%" }} />;
}
