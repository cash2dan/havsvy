// HUD-kort för aktiv navigation – visas ovanpå kartan när waypoints finns.
export default function NavHUD({ nav, speedKn, auto, onToggleAuto, onReached, onClear }) {
  if (!nav) return null;

  const fmtDur = (h) => {
    if (h == null) return "–";
    const mins = Math.round(h * 60);
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)} h ${mins % 60} min`;
  };
  const fmtClock = (d) =>
    d ? d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }) : "–";

  const cell = (label, value, color = "#00d4ff") => (
    <div style={{ flex: 1, minWidth: 70 }}>
      <div style={{ fontSize: 8, color: "#4a7a9b", letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 700, color, marginTop: 1 }}>{value}</div>
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        top: 12,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 500,
        background: "#040d18ee",
        border: "1px solid #ffcc0055",
        borderRadius: 12,
        padding: "10px 14px",
        minWidth: 280,
        maxWidth: "92%",
        fontFamily: "JetBrains Mono, monospace",
        boxShadow: "0 4px 20px #000a",
        backdropFilter: "blur(4px)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 9, color: "#ffcc00", letterSpacing: 2 }}>
          🧭 AKTIV NAVIGATION · WP {nav.idx}/{nav.total}
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={onToggleAuto} style={btn(auto ? "#2f9e6e" : "#4a7a9b")}>
            {auto ? "⟳ AUTO PÅ" : "⟳ AUTO AV"}
          </button>
          <button onClick={onReached} style={btn("#2f9e6e")}>✓ Nådd</button>
          <button onClick={onClear} style={btn("#ef4444")}>✕ Rensa</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        {cell("BÄRING", `${Math.round(nav.brg).toString().padStart(3, "0")}°`, "#ffcc00")}
        {cell("LEG → WP1", `${nav.legKm.toFixed(2)} km`)}
        {cell("FART", `${speedKn.toFixed(1)} kn`)}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        {cell("KVAR (RUTT)", `${nav.totalKm.toFixed(2)} km`, "#ffcc00")}
        {cell("TID KVAR", fmtDur(nav.etaH))}
        {cell("ETA", fmtClock(nav.eta), "#ffcc00")}
      </div>
      {nav.etaH == null && (
        <div style={{ fontSize: 8, color: "#4a7a9b", marginTop: 6 }}>
          ETA kräver fart &gt; 0 – börja röra dig (eller dra pricken) för uppskattning.
        </div>
      )}
    </div>
  );
}

const btn = (color) => ({
  background: "transparent",
  border: `1px solid ${color}`,
  borderRadius: 6,
  color,
  padding: "3px 8px",
  fontFamily: "JetBrains Mono",
  fontSize: 9,
  cursor: "pointer",
});
