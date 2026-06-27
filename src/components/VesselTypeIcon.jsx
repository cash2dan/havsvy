export default function VesselTypeIcon({ type }) {
  if (type === "Ferry") return <span>⛴️</span>;
  if (type === "Tanker") return <span>🛢️</span>;
  if (type === "Fishing") return <span>🎣</span>;
  if (type === "Pleasure") return <span>⛵</span>;
  if (type === "Tug") return <span>🚤</span>;
  if (type === "SAR") return <span>🚁</span>;
  return <span>🚢</span>;
}
