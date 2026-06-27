export default function WeatherCard({ weather }) {
  if (!weather)
    return (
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
        { label: "STATUS", value: windSpeed !== "–" && windSpeed < 8 ? "✅ Bra" : "⚠️ Stormigt", icon: "📊" },
      ].map(({ label, value, icon }) => (
        <div
          key={label}
          style={{
            background: "#0d1f35",
            border: "1px solid #1a3a5c",
            borderRadius: 6,
            padding: "8px 10px",
          }}
        >
          <div style={{ color: "#4a7a9b", fontSize: 9, fontFamily: "JetBrains Mono", letterSpacing: 1 }}>
            {icon} {label}
          </div>
          <div style={{ color: "#00d4ff", fontSize: 13, fontFamily: "JetBrains Mono", fontWeight: 700, marginTop: 3 }}>
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}
