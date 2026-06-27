export default function CompassRose({ heading }) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return (
    <div style={{ position: "relative", width: 140, height: 140 }}>
      <svg viewBox="0 0 140 140" width="140" height="140">
        <circle cx="70" cy="70" r="68" fill="none" stroke="#1a3a5c" strokeWidth="2" />
        <circle cx="70" cy="70" r="60" fill="none" stroke="#00d4ff22" strokeWidth="1" />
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
        <g transform={`rotate(${heading}, 70, 70)`}>
          <polygon points="70,18 66,70 70,62 74,70" fill="#ef4444" opacity="0.9" />
          <polygon points="70,122 66,70 70,78 74,70" fill="#1a3a5c" opacity="0.9" />
          <circle cx="70" cy="70" r="4" fill="#00d4ff" />
          <circle cx="70" cy="70" r="2" fill="#080f1a" />
        </g>
        <text
          x="70"
          y="136"
          textAnchor="middle"
          fill="#00d4ff"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
        >
          {Math.round(heading).toString().padStart(3, "0")}°
        </text>
      </svg>
    </div>
  );
}
