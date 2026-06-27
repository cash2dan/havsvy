import VesselTypeIcon from "./VesselTypeIcon.jsx";
import { bearing } from "../utils/geo.js";

export default function VesselList({ vessels, pos, selected, onSelect }) {
  return (
    <div
      style={{
        background: "#040d18",
        borderLeft: "1px solid #1a3a5c",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        height: "100%",
      }}
    >
      <div style={{ padding: "12px 14px", borderBottom: "1px solid #1a3a5c" }}>
        <div style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1 }}>
          🚢 FARTYG I NÄRHETEN
        </div>
        <div style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: "#00d4ff44", marginTop: 2 }}>
          SORTERAT PÅ AVSTÅND
        </div>
      </div>

      <div style={{ overflowY: "auto", flex: 1 }}>
        {vessels.length === 0 && (
          <div style={{ padding: "16px 14px", fontSize: 10, fontFamily: "JetBrains Mono", color: "#4a7a9b" }}>
            Inga fartyg inom räckvidd ännu…
          </div>
        )}
        {vessels.map((v) => (
          <div
            key={v.mmsi}
            className={`vessel-row${selected?.mmsi === v.mmsi ? " active" : ""}`}
            onClick={() => onSelect(selected?.mmsi === v.mmsi ? null : v)}
            style={{
              padding: "10px 14px",
              borderBottom: "1px solid #0d1f35",
              borderLeft: "2px solid transparent",
              transition: "all 0.15s",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontFamily: "JetBrains Mono",
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#c8dde8",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {v.flag} {v.name}
                </div>
                <div style={{ fontSize: 10, color: "#4a7a9b", marginTop: 2 }}>
                  <VesselTypeIcon type={v.type} /> {v.type}
                </div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0, marginLeft: 8 }}>
                <div style={{ fontFamily: "JetBrains Mono", fontSize: 12, color: "#00d4ff", fontWeight: 700 }}>
                  {v.dist.toFixed(1)} km
                </div>
                <div style={{ fontSize: 10, color: "#4a7a9b" }}>{v.sog} kn</div>
              </div>
            </div>

            {selected?.mmsi === v.mmsi && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #1a3a5c" }}>
                {[
                  ["KURS", `${v.cog ?? "–"}°`],
                  ["FART", `${v.sog ?? "–"} knop`],
                  ["DESTINATION", v.destination || "–"],
                  ["MMSI", v.mmsi],
                  ["BÄRING", `${Math.round(bearing(pos.lat, pos.lon, v.lat, v.lon))}°`],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontSize: 9, fontFamily: "JetBrains Mono", color: "#4a7a9b", letterSpacing: 1 }}>
                      {label}
                    </span>
                    <span style={{ fontSize: 10, fontFamily: "JetBrains Mono", color: "#00d4ff" }}>{value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div
        style={{
          padding: "10px 14px",
          borderTop: "1px solid #1a3a5c",
          fontSize: 9,
          fontFamily: "JetBrains Mono",
          color: "#1a3a5c",
          textAlign: "center",
        }}
      >
        KLICKA PÅ FARTYG FÖR DETALJER
      </div>
    </div>
  );
}
