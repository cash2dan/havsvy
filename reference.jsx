import { useState, useEffect, useRef, useCallback } from "react";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/marine";

// Demo AIS vessels (replace with live aisstream.io data in PWA)
const DEMO_VESSELS = [
    { mmsi: "265801000", name: "STENA SCANDINAVICA", type: "Ferry", flag: "🇸🇪", lat: 57.72, lon: 11.98, cog: 220, sog: 18.4, destination: "Kiel" },
    { mmsi: "211583000", name: "FINNLINES STAR", type: "Cargo", flag: "🇫🇮", lat: 57.68, lon: 11.85, cog: 45, sog: 12.1, destination: "Helsinki" },
    { mmsi: "257123000", name: "COLOR MAGIC", type: "Ferry", flag: "🇳🇴", lat: 57.75, lon: 12.05, cog: 180, sog: 21.3, destination: "Oslo" },
    { mmsi: "265444000", name: "GOTHENBURG TRADER", type: "Tanker", flag: "🇸🇪", lat: 57.65, lon: 11.92, cog: 90, sog: 8.7, destination: "Gothenburg" },
    { mmsi: "219123000", name: "DANA SIRENA", type: "Ferry", flag: "🇩🇰", lat: 57.78, lon: 11.75, cog: 310, sog: 15.2, destination: "Copenhagen" },
];

function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearing(lat1, lon1, lat2, lon2) {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos((lat2 * Math.PI) / 180);
    const x = Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) - Math.sin((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.cos(dLon);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function VesselTypeIcon({ type }) {
    if (type === "Ferry") return <span>⛴️</span>;
    if (type === "Tanker") return <span>🛢️</span>;
    return <span>🚢</span>;
}

function CompassRose({ heading }) {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    return (
        <div style={{ position: "relative", width: 140, height: 140 }}>
            <svg viewBox="0 0 140 140" width="140" height="140">
                {/* Outer ring */}
                <circle cx="70" cy="70" r="68" fill="none" stroke="#1a3a5c" strokeWidth="2" />
                <circle cx="70" cy="70" r="60" fill="none" stroke="#00d4ff22" strokeWidth="1" />
                {/* Tick marks */}
                {Array.from({ length: 72 }).map((_, i) => {
                    const angle = (i * 5 * Math.PI) / 180;
                    const isMajor = i % 6 === 0;
                    const r1 = isMajor ? 52 : 55;
                    const r2 = 60;
                    return (
                        <line
                            key={i}
                            x1={70 + r1 * Math.sin(angle)}
                            y1={70 - r1 * Math.cos(angle)}
                            x2={70 + r2 * Math.sin(angle)}
                            y2={70 - r2 * Math.cos(angle)}
                            stroke={isMajor ? "#00d4ff88" : "#1a3a5c"}
                            strokeWidth={isMajor ? 1.5 : 0.8}
                        />
                    );
                })}
                {/* Cardinal direction labels */}
                {dirs.map((d, i) => {
                    const angle = (i * 45 * Math.PI) / 180;
                    const r = 44;
                    const isCardinal = i % 2 === 0;
                    return (
                        <text
                            key={d}
                            x={70 + r * Math.sin(angle)}
                            y={70 - r * Math.cos(angle) + 4}
                            textAnchor="middle"
                            fill={isCardinal ? "#00d4ff" : "#4a7a9b"}
                            fontSize={isCardinal ? "10" : "7"}
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight={isCardinal ? "700" : "400"}
                        >
                            {d}
                        </text>
                    );
                })}
                {/* Rotating needle group */}
                <g transform={`rotate(${heading}, 70, 70)`}>
                    {/* North needle (red) */}
                    <polygon points="70,18 66,70 70,62 74,70" fill="#ef4444" opacity="0.9" />
                    {/* South needle (dark) */}
                    <polygon points="70,122 66,70 70,78 74,70" fill="#1a3a5c" opacity="0.9" />
                    {/* Center dot */}
                    <circle cx="70" cy="70" r="4" fill="#00d4ff" />
                    <circle cx="70" cy="70" r="2" fill="#080f1a" />
                </g>
                {/* Heading readout */}
                <text x="70" y="136" textAnchor="middle" fill="#00d4ff" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    {Math.round(heading).toString().padStart(3, "0")}°
                </text>
            </svg>
        </div>
    );
}

function RadarSweep({ vessels, userLat, userLon }) {
    const canvasRef = useRef(null);
    const animRef = useRef(null);
    const angleRef = useRef(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const size = canvas.width;
        const cx = size / 2;
        const cy = size / 2;
        const maxR = size / 2 - 8;
        const maxDist = 30; // km

        function draw() {
            ctx.clearRect(0, 0, size, size);

            // Background
            ctx.fillStyle = "#040d18";
            ctx.beginPath();
            ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
            ctx.fill();

            // Concentric rings
            [0.25, 0.5, 0.75, 1].forEach((f) => {
                ctx.beginPath();
                ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
                ctx.strokeStyle = f === 1 ? "#00d4ff44" : "#00d4ff22";
                ctx.lineWidth = f === 1 ? 1.5 : 0.8;
                ctx.stroke();
                if (f < 1) {
                    ctx.fillStyle = "#00d4ff44";
                    ctx.font = "8px JetBrains Mono";
                    ctx.fillText(`${Math.round(maxDist * f)}km`, cx + maxR * f + 2, cy - 2);
                }
            });

            // Cross hairs
            ctx.strokeStyle = "#00d4ff18";
            ctx.lineWidth = 0.8;
            ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();

            // Sweep gradient
            const sweepAngle = angleRef.current;
            const grad = ctx.createConicalGradient ? null : null;
            // Fallback sweep using arc
            const sweepLen = (Math.PI * 2) / 3;
            const grd = ctx.createLinearGradient(cx, cy, cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR);
            grd.addColorStop(0, "#00d4ff00");
            grd.addColorStop(0.7, "#00d4ff18");
            grd.addColorStop(1, "#00d4ff44");
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, maxR, sweepAngle - sweepLen, sweepAngle);
            ctx.closePath();
            ctx.fillStyle = grd;
            ctx.fill();

            // Sweep line
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR);
            ctx.strokeStyle = "#00d4ffcc";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Vessels
            vessels.forEach((v) => {
                const dist = haversine(userLat, userLon, v.lat, v.lon);
                if (dist > maxDist) return;
                const bear = (bearing(userLat, userLon, v.lat, v.lon) * Math.PI) / 180 - Math.PI / 2;
                const r = (dist / maxDist) * maxR;
                const vx = cx + Math.cos(bear) * r;
                const vy = cy + Math.sin(bear) * r;

                // Blip glow
                ctx.beginPath();
                ctx.arc(vx, vy, 5, 0, Math.PI * 2);
                ctx.fillStyle = "#00ff8822";
                ctx.fill();
                ctx.beginPath();
                ctx.arc(vx, vy, 3, 0, Math.PI * 2);
                ctx.fillStyle = "#00ff88";
                ctx.fill();

                // Vessel name
                ctx.fillStyle = "#00ff88aa";
                ctx.font = "7px JetBrains Mono";
                ctx.fillText(v.name.split(" ")[0], vx + 6, vy - 4);

                // COG line
                const cogRad = (v.cog * Math.PI) / 180 - Math.PI / 2;
                const cogLen = 12;
                ctx.beginPath();
                ctx.moveTo(vx, vy);
                ctx.lineTo(vx + Math.cos(cogRad) * cogLen, vy + Math.sin(cogRad) * cogLen);
                ctx.strokeStyle = "#00ff8888";
                ctx.lineWidth = 1;
                ctx.stroke();
            });

            // Own ship
            ctx.beginPath();
            ctx.arc(cx, cy, 5, 0, Math.PI * 2);
            ctx.fillStyle = "#00d4ff33";
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx, cy, 3, 0, Math.PI * 2);
            ctx.fillStyle = "#00d4ff";
            ctx.fill();

            angleRef.current = (angleRef.current + 0.02) % (Math.PI * 2);
            animRef.current = requestAnimationFrame(draw);
        }

        animRef.current = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(animRef.current);
    }, [vessels, userLat, userLon]);

    return <canvas ref={canvasRef} width={240} height={240} style={{ borderRadius: "50%", display: "block" }} />;
}

function WeatherCard({ weather }) {
    if (!weather) return (
        <div style={{ color: "#4a7a9b", fontSize: 12, fontFamily: "JetBrains Mono", padding: "12px 0" }}>
            Hämtar väderdata…
        </div>
    );
    const waveH = weather.hourly?.wave_height?.[0] ?? "–";
    const windSpeed = weather.hourly?.wind_speed_10m?.[0] ?? "–";
    const windDir = weather.hourly?.wind_direction_10m?.[0] ?? "–";
    const swellH = weather.hourly?.swell_wave_height?.[0] ?? "–";

    const dirLabel = (deg) => {
        if (deg === "–") return "–";
        const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
        return dirs[Math.round(deg / 22.5) % 16];
    };

    const beaufort = (ms) => {
        if (ms === "–") return "–";
        if (ms < 0.3) return "0 Stiltje";
        if (ms < 1.6) return "1 Svag";
        if (ms < 3.4) return "2 Svag";
        if (ms < 5.5) return "3 Lätt";
        if (ms < 8.0) return "4 Måttlig";
        if (ms < 10.8) return "5 Frisk";
        if (ms < 13.9) return "6 Styv";
        return "7+ Storm";
    };

    return (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            {[
                { label: "VÅGHÖJD", value: `${waveH}m`, icon: "🌊" },
                { label: "DYNING", value: `${swellH}m`, icon: "〰️" },
                { label: "VIND", value: `${windSpeed} m/s`, icon: "💨" },
                { label: "BEAUFORT", value: beaufort(windSpeed), icon: "🎯" },
                { label: "VINDRIKT.", value: `${dirLabel(windDir)} ${windDir}°`, icon: "🧭" },
                { label: "STATUS", value: windSpeed < 8 ? "✅ Bra" : "⚠️ Stormigt", icon: "📊" },
            ].map(({ label, value, icon }) => (
                <div key={label} style={{
                    background: "#0d1f35",
                    border: "1px solid #1a3a5c",
                    borderRadius: 6,
                    padding: "8px 10px",
                }}>
                    <div style={{ color: "#4a7a9b", fontSize: 9, fontFamily: "JetBrains Mono", letterSpacing: 1 }}>{icon} {label}</div>
                    <div style={{ color: "#00d4ff", fontSize: 13, fontFamily: "JetBrains Mono", fontWeight: 700, marginTop: 3 }}>{value}</div>
                </div>
            ))}
        </div>
    );
}

export default function Havsvy() {
    const [pos, setPos] = useState({ lat: 57.7089, lon: 11.9746 }); // Göteborg default
    const [heading, setHeading] = useState(0);
    const [weather, setWeather] = useState(null);
    const [vessels, setVessels] = useState(DEMO_VESSELS);
    const [selected, setSelected] = useState(null);
    const [gpsStatus, setGpsStatus] = useState("⏳ Väntar på GPS…");
    const [tick, setTick] = useState(0);

    // GPS
    useEffect(() => {
        if (!navigator.geolocation) { setGpsStatus("❌ GPS ej tillgänglig"); return; }
        const id = navigator.geolocation.watchPosition(
            (p) => {
                setPos({ lat: p.coords.latitude, lon: p.coords.longitude });
                setGpsStatus(`✅ ${p.coords.latitude.toFixed(4)}°N ${p.coords.longitude.toFixed(4)}°E`);
            },
            () => setGpsStatus("⚠️ Demo-position (Göteborg)"),
            { enableHighAccuracy: true }
        );
        return () => navigator.geolocation.clearWatch(id);
    }, []);

    // Compass
    useEffect(() => {
        const handler = (e) => {
            if (e.webkitCompassHeading != null) setHeading(e.webkitCompassHeading);
            else if (e.alpha != null) setHeading(360 - e.alpha);
        };
        if (window.DeviceOrientationEvent?.requestPermission) {
            // iOS 13+ — will be triggered by user gesture in real PWA
        }
        window.addEventListener("deviceorientation", handler);
        return () => window.removeEventListener("deviceorientation", handler);
    }, []);

    // Weather
    useEffect(() => {
        const url = `${OPEN_METEO_URL}?latitude=${pos.lat}&longitude=${pos.lon}&hourly=wave_height,swell_wave_height,wind_speed_10m,wind_direction_10m&forecast_days=1&timezone=auto`;
        fetch(url).then(r => r.json()).then(setWeather).catch(() => { });
    }, [pos.lat, pos.lon]);

    // Animate vessel positions slightly for demo realism
    useEffect(() => {
        const id = setInterval(() => {
            setVessels(v => v.map(vessel => ({
                ...vessel,
                lat: vessel.lat + (Math.cos(vessel.cog * Math.PI / 180) * vessel.sog * 0.000005),
                lon: vessel.lon + (Math.sin(vessel.cog * Math.PI / 180) * vessel.sog * 0.000005),
            })));
            setTick(t => t + 1);
        }, 2000);
        return () => clearInterval(id);
    }, []);

    const sortedVessels = [...vessels]
        .map(v => ({ ...v, dist: haversine(pos.lat, pos.lon, v.lat, v.lon) }))
        .sort((a, b) => a.dist - b.dist);

    return (
        <div style={{
            background: "#080f1a",
            minHeight: "100vh",
            color: "#c8dde8",
            fontFamily: "Inter, sans-serif",
            padding: 0,
            overflow: "hidden",
        }}>
            {/* Import fonts */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #040d18; }
        ::-webkit-scrollbar-thumb { background: #1a3a5c; border-radius: 2px; }
        .vessel-row:hover { background: #0d1f35 !important; cursor: pointer; }
        .vessel-row.active { background: #0d1f35 !important; border-left: 2px solid #00d4ff !important; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.6} }
      `}</style>

            {/* Header */}
            <div style={{
                background: "#040d18",
                borderBottom: "1px solid #1a3a5c",
                padding: "10px 16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 20 }}>⚓</span>
                    <div>
                        <div style={{ fontFamily: "JetBrains Mono", fontWeight: 700, color: "#00d4ff", fontSize: 16, letterSpacing: 2 }}>HAVSVY</div>
                        <div style={{ fontSize: 9, color: "#4a7a9b", letterSpacing: 1 }}>MARITIM SITUATIONSBILD</div>
                    </div>
                </div>
                <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b" }}>{gpsStatus}</div>
                    <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#00d4ff44", marginTop: 2, animation: "blink 2s infinite" }}>
                        ● LIVE · {sortedVessels.length} FARTYG
                    </div>
                </div>
            </div>

            {/* Main layout */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 260px", height: "calc(100vh - 53px)", overflow: "hidden" }}>

                {/* Left: Radar + Compass + Weather */}
                <div style={{ padding: 16, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>

                    {/* Radar + Compass row */}
                    <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                        {/* Radar */}
                        <div style={{ background: "#040d18", border: "1px solid #1a3a5c", borderRadius: 12, padding: 12 }}>
                            <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1, marginBottom: 8 }}>📡 RADARVY · 30 KM RÄCKVIDD</div>
                            <RadarSweep vessels={sortedVessels} userLat={pos.lat} userLon={pos.lon} />
                        </div>

                        {/* Compass + info */}
                        <div style={{ flex: 1, minWidth: 160, display: "flex", flexDirection: "column", gap: 12 }}>
                            <div style={{ background: "#040d18", border: "1px solid #1a3a5c", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", alignItems: "center" }}>
                                <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1, marginBottom: 8, alignSelf: "flex-start" }}>🧭 KURS</div>
                                <CompassRose heading={heading} />
                            </div>

                            {/* Quick stats */}
                            <div style={{ background: "#040d18", border: "1px solid #1a3a5c", borderRadius: 12, padding: 12 }}>
                                <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1, marginBottom: 8 }}>📍 POSITION</div>
                                <div style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: "#00d4ff", lineHeight: 1.8 }}>
                                    <div>{pos.lat.toFixed(4)}° N</div>
                                    <div>{pos.lon.toFixed(4)}° E</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Weather */}
                    <div style={{ background: "#040d18", border: "1px solid #1a3a5c", borderRadius: 12, padding: 12 }}>
                        <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1, marginBottom: 10 }}>🌊 MARINA FÖRHÅLLANDEN · JUST NU</div>
                        <WeatherCard weather={weather} />
                    </div>
                </div>

                {/* Right: Vessel list */}
                <div style={{
                    background: "#040d18",
                    borderLeft: "1px solid #1a3a5c",
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                }}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid #1a3a5c" }}>
                        <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1 }}>🚢 FARTYG I NÄRHETEN</div>
                        <div style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: "#00d4ff44", marginTop: 2 }}>SORTERAT PÅ AVSTÅND</div>
                    </div>

                    <div style={{ overflowY: "auto", flex: 1 }}>
                        {sortedVessels.map((v) => (
                            <div
                                key={v.mmsi}
                                className={`vessel-row${selected?.mmsi === v.mmsi ? " active" : ""}`}
                                onClick={() => setSelected(selected?.mmsi === v.mmsi ? null : v)}
                                style={{
                                    padding: "10px 14px",
                                    borderBottom: "1px solid #0d1f35",
                                    borderLeft: "2px solid transparent",
                                    transition: "all 0.15s",
                                }}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ fontFamily: "JetBrains Mono", fontSize: 11, fontWeight: 700, color: "#c8dde8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                            {v.flag} {v.name}
                                        </div>
                                        <div style={{ fontSize: 10, color: "#4a7a9b", marginTop: 2 }}>{v.type}</div>
                                    </div>
                                    <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 8 }}>
                                        <div style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: "#00d4ff", fontWeight: 700 }}>
                                            {v.dist.toFixed(1)} km
                                        </div>
                                        <div style={{ fontSize: 10, color: "#4a7a9b" }}>{v.sog} kn</div>
                                    </div>
                                </div>

                                {/* Expanded detail */}
                                {selected?.mmsi === v.mmsi && (
                                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #1a3a5c" }}>
                                        {[
                                            ["KURS", `${v.cog}°`],
                                            ["FART", `${v.sog} knop`],
                                            ["DESTINATION", v.destination],
                                            ["MMSI", v.mmsi],
                                            ["BÄRING", `${Math.round(bearing(pos.lat, pos.lon, v.lat, v.lon))}°`],
                                        ].map(([label, value]) => (
                                            <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                                                <span style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1 }}>{label}</span>
                                                <span style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: "#00d4ff" }}>{value}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Bottom hint */}
                    <div style={{ padding: "10px 14px", borderTop: "1px solid #1a3a5c", fontSize: 9, fontFamily: "JetBrains Mono", color: "#1a3a5c", textAlign: "center" }}>
                        KLICKA PÅ FARTYG FÖR DETALJER
                    </div>
                </div>
            </div>
        </div>
    );
}