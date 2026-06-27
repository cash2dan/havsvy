import { useEffect, useMemo, useState } from "react";
import MapView from "./components/MapView.jsx";
import NavHUD from "./components/NavHUD.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import RadarSweep from "./components/RadarSweep.jsx";
import CompassRose from "./components/CompassRose.jsx";
import WeatherCard from "./components/WeatherCard.jsx";
import VesselList from "./components/VesselList.jsx";
import { useGeolocation } from "./hooks/useGeolocation.js";
import { useCompass } from "./hooks/useCompass.js";
import { useWeather } from "./hooks/useWeather.js";
import { useAisStream } from "./hooks/useAisStream.js";
import { useCoastline } from "./hooks/useCoastline.js";
import { useTrack } from "./hooks/useTrack.js";
import { haversine, bearing } from "./utils/geo.js";

const RADIUS_KM = 50;
const AIS_KEY = import.meta.env.VITE_AISSTREAM_KEY;

const panel = { background: "#040d18", border: "1px solid #1a3a5c", borderRadius: 12, padding: 12 };
const panelLabel = { fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1, marginBottom: 8 };

export default function App() {
  const { pos: gpsPos, status: gpsStatus } = useGeolocation();
  // Manuell position (för test) åsidosätter GPS när satt – måste definieras
  // före hookarna nedan som använder pos.
  const [manualPos, setManualPos] = useState(null);
  const pos = manualPos ?? gpsPos;

  const [tab, setTab] = useState("map");
  const [selected, setSelected] = useState(null);
  const [follow, setFollow] = useState(true);
  const [mapBounds, setMapBounds] = useState(null); // kartans synliga område
  const [landOn, setLandOn] = useState(true); // rita land på radarn
  const [waypoints, setWaypoints] = useState([]); // navigeringspunkter
  const [waypointMode, setWaypointMode] = useState(false); // klick-för-att-sätta
  const [autoAdvance, setAutoAdvance] = useState(true); // växla vid ankomst
  const [orientation, setOrientation] = useState("north"); // north | course | free

  const { heading, enabled: compassOn, needsPermission, activate } = useCompass();
  const weather = useWeather(pos.lat, pos.lon);
  const { lines: coastline, loading: landLoading } = useCoastline(pos.lat, pos.lon, 18, landOn);
  const { vessels, status: aisStatus } = useAisStream(pos.lat, pos.lon, mapBounds, AIS_KEY, RADIUS_KM);
  const { track, speedKn, course } = useTrack(pos, 5000);

  const addWaypoint = (p) => setWaypoints((w) => [...w, { id: Date.now() + Math.random(), ...p }]);
  const removeWaypoint = (id) => setWaypoints((w) => w.filter((p) => p.id !== id));
  const moveWaypoint = (id, p) => setWaypoints((w) => w.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const clearWaypoints = () => setWaypoints([]);
  const reachedWaypoint = () => setWaypoints((w) => w.slice(1)); // markera nästa nådd

  // Automatisk växling: ta bort nästa waypoint när vi är inom ankomstradien
  const ARRIVAL_KM = 0.05; // 50 m
  useEffect(() => {
    if (!autoAdvance || !waypoints.length) return;
    if (haversine(pos.lat, pos.lon, waypoints[0].lat, waypoints[0].lon) <= ARRIVAL_KM) {
      setWaypoints((w) => w.slice(1));
    }
  }, [autoAdvance, pos.lat, pos.lon, waypoints]);

  // Aktiv navigation: egen position -> nästa waypoint, + total kvarvarande ruttdistans
  const nav = useMemo(() => {
    if (!waypoints.length) return null;
    const wp = waypoints[0];
    const legKm = haversine(pos.lat, pos.lon, wp.lat, wp.lon);
    const brg = bearing(pos.lat, pos.lon, wp.lat, wp.lon);
    let totalKm = legKm;
    for (let i = 1; i < waypoints.length; i++) {
      totalKm += haversine(waypoints[i - 1].lat, waypoints[i - 1].lon, waypoints[i].lat, waypoints[i].lon);
    }
    const etaH = speedKn > 0.2 ? totalKm / 1.852 / speedKn : null; // hela rutten: NM / kn = h
    const eta = etaH != null ? new Date(Date.now() + etaH * 3_600_000) : null;
    return { wp, idx: 1, total: waypoints.length, legKm, totalKm, brg, etaH, eta };
  }, [waypoints, pos.lat, pos.lon, speedKn]);

  const moveTo = (p) => {
    setManualPos(p);
    setFollow(false); // håll kvar vyn där användaren släppte pricken
  };

  // Alla fartyg med position – visas i kartan (oberoende av egen position)
  const mapVessels = useMemo(
    () => vessels.filter((v) => v.lat != null && v.lon != null),
    [vessels]
  );

  // Fartyg inom radien från egen position, sorterade på avstånd – radar + lista
  const sorted = useMemo(
    () =>
      mapVessels
        .map((v) => ({ ...v, dist: haversine(pos.lat, pos.lon, v.lat, v.lon) }))
        .filter((v) => v.dist <= RADIUS_KM)
        .sort((a, b) => a.dist - b.dist),
    [mapVessels, pos.lat, pos.lon]
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden", color: "#c8dde8" }}>
      {/* Header */}
      <div
        style={{
          background: "#040d18",
          borderBottom: "1px solid #1a3a5c",
          padding: "10px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 20 }}>⚓</span>
          <div>
            <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, color: "#00d4ff", fontSize: 16, letterSpacing: 2 }}>
              HAVSVY
            </div>
            <div style={{ fontSize: 9, color: "#4a7a9b", letterSpacing: 1 }}>MARITIM SITUATIONSBILD</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {needsPermission && !compassOn && (
            <button onClick={activate} style={btn}>
              🧭 Aktivera kompass
            </button>
          )}
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: manualPos ? "#00d4ff" : "#4a7a9b" }}>
              {manualPos
                ? `✋ Manuell ${pos.lat.toFixed(4)}°N ${pos.lon.toFixed(4)}°E`
                : gpsStatus}
            </div>
            <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#00d4ff88", marginTop: 2, animation: "blink 2s infinite" }}>
              ● {aisStatus} · {sorted.length} FARTYG
            </div>
          </div>
        </div>
      </div>

      {/* Innehåll */}
      <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
        {/* Karta – alltid monterad så Leaflet inte tappar state, döljs vid annan flik */}
        <div style={{ position: "absolute", inset: 0, visibility: tab === "map" ? "visible" : "hidden" }}>
          <ErrorBoundary label="Kartan kunde inte laddas">
            <MapView
              vessels={mapVessels}
              pos={pos}
              selected={selected}
              onSelect={setSelected}
              follow={follow}
              onUserPan={() => setFollow(false)}
              onMovePosition={moveTo}
              onBoundsChange={setMapBounds}
              track={track}
              waypoints={waypoints}
              waypointMode={waypointMode}
              onAddWaypoint={addWaypoint}
              onRemoveWaypoint={removeWaypoint}
              onMoveWaypoint={moveWaypoint}
              orientation={orientation}
              course={course}
            />
          </ErrorBoundary>

          <NavHUD
            nav={nav}
            speedKn={speedKn}
            auto={autoAdvance}
            onToggleAuto={() => setAutoAdvance((v) => !v)}
            onReached={reachedWaypoint}
            onClear={clearWaypoints}
          />

          <div style={{ position: "absolute", bottom: 16, right: 16, zIndex: 500, display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
            <button
              onClick={() => setOrientation((o) => (o === "north" ? "course" : o === "course" ? "free" : "north"))}
              style={{ ...btn, ...(orientation !== "north" ? { background: "#3a2f0d", borderColor: "#ffcc00", color: "#ffcc00" } : {}) }}
            >
              {orientation === "north" ? "🧭 Nord upp" : orientation === "course" ? "➤ Färdriktning" : "🔄 Fri rotation"}
            </button>
            <button
              onClick={() => setWaypointMode((v) => !v)}
              style={{ ...btn, ...(waypointMode ? { background: "#3a2f0d", borderColor: "#ffcc00", color: "#ffcc00" } : {}) }}
            >
              📍 Waypoint {waypointMode ? "PÅ" : "AV"}
            </button>
            {manualPos && (
              <button onClick={() => { setManualPos(null); setFollow(true); }} style={btn}>
                📡 Till GPS-läge
              </button>
            )}
            {!follow && (
              <button onClick={() => setFollow(true)} style={btn}>
                📍 Centrera
              </button>
            )}
          </div>
        </div>

        {/* Radar / kompass / väder */}
        {tab === "radar" && (
          <div style={{ position: "absolute", inset: 0, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Radar – full bredd */}
            <div style={panel}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ ...panelLabel, marginBottom: 0 }}>📡 RADARVY · 30 KM</span>
                <button
                  onClick={() => setLandOn((v) => !v)}
                  style={{
                    background: landOn ? "#0d2f22" : "#0d1f35",
                    border: `1px solid ${landOn ? "#2f9e6e" : "#1a3a5c"}`,
                    borderRadius: 6,
                    color: landOn ? "#2f9e6e" : "#4a7a9b",
                    padding: "2px 8px",
                    fontFamily: "JetBrains Mono",
                    fontSize: 9,
                    letterSpacing: 1,
                    cursor: "pointer",
                  }}
                >
                  {landLoading ? "⏳ LAND…" : landOn ? "🟢 LAND PÅ" : "○ LAND AV"}
                </button>
              </div>
              <RadarSweep vessels={sorted} userLat={pos.lat} userLon={pos.lon} coastline={coastline} />
            </div>

            {/* Kompass + position sida vid sida */}
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <div style={{ ...panel, flex: 1, minWidth: 150, display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ ...panelLabel, alignSelf: "flex-start" }}>🧭 KURS {compassOn ? "" : "(ej aktiv)"}</div>
                <CompassRose heading={heading} />
              </div>
              <div style={{ ...panel, flex: 1, minWidth: 130 }}>
                <div style={panelLabel}>📍 POSITION</div>
                <div style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: "#00d4ff", lineHeight: 1.8 }}>
                  <div>{pos.lat.toFixed(4)}° N</div>
                  <div>{pos.lon.toFixed(4)}° E</div>
                </div>
              </div>
            </div>
            <div style={panel}>
              <div style={{ ...panelLabel, marginBottom: 10 }}>🌊 MARINA FÖRHÅLLANDEN · JUST NU</div>
              <WeatherCard weather={weather} />
            </div>
          </div>
        )}

        {/* Fartygslista */}
        {tab === "list" && (
          <div style={{ position: "absolute", inset: 0 }}>
            <VesselList vessels={sorted} pos={pos} selected={selected} onSelect={setSelected} />
          </div>
        )}
      </div>

      {/* Bottennavigering */}
      <div style={{ display: "flex", borderTop: "1px solid #1a3a5c", background: "#040d18", flexShrink: 0 }}>
        {[
          ["map", "🗺️", "KARTA"],
          ["radar", "📡", "RADAR"],
          ["list", "🚢", `FARTYG (${sorted.length})`],
        ].map(([id, icon, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            style={{
              flex: 1,
              background: tab === id ? "#0d1f35" : "transparent",
              border: "none",
              borderTop: tab === id ? "2px solid #00d4ff" : "2px solid transparent",
              color: tab === id ? "#00d4ff" : "#4a7a9b",
              padding: "10px 4px",
              fontFamily: "JetBrains Mono",
              fontSize: 10,
              letterSpacing: 1,
              cursor: "pointer",
            }}
          >
            <div style={{ fontSize: 18 }}>{icon}</div>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

const btn = {
  background: "#0d1f35",
  border: "1px solid #00d4ff",
  borderRadius: 8,
  color: "#00d4ff",
  padding: "6px 12px",
  fontFamily: "JetBrains Mono",
  fontSize: 11,
  cursor: "pointer",
};
