// Hjälpfunktioner för att tolka rå AIS-data från aisstream.io

// AIS "ship and cargo type"-kod -> kategori (matchar reference.jsx: Ferry/Tanker/Cargo + fler)
export function shipCategory(typeCode) {
  const t = Number(typeCode);
  if (!t) return "Vessel";
  if (t >= 60 && t <= 69) return "Ferry"; // Passagerare
  if (t >= 80 && t <= 89) return "Tanker";
  if (t >= 70 && t <= 79) return "Cargo";
  if (t === 30) return "Fishing";
  if (t >= 31 && t <= 32) return "Tug";
  if (t >= 36 && t <= 37) return "Pleasure";
  if (t === 50) return "Pilot";
  if (t === 51) return "SAR";
  if (t === 55) return "Law";
  return "Vessel";
}

// MMSI MID (första 3 siffror) -> flagg-emoji för vanliga nordsjö-/Östersjöländer
const MID_FLAGS = {
  265: "🇸🇪", 266: "🇸🇪",
  257: "🇳🇴", 258: "🇳🇴", 259: "🇳🇴",
  230: "🇫🇮",
  219: "🇩🇰", 220: "🇩🇰",
  211: "🇩🇪", 218: "🇩🇪",
  244: "🇳🇱", 245: "🇳🇱", 246: "🇳🇱",
  232: "🇬🇧", 233: "🇬🇧", 234: "🇬🇧", 235: "🇬🇧",
  227: "🇫🇷", 228: "🇫🇷",
  273: "🇷🇺",
  276: "🇪🇪",
  275: "🇱🇻",
  277: "🇱🇹",
  261: "🇵🇱",
  205: "🇧🇪",
};

export function mmsiFlag(mmsi) {
  const mid = parseInt(String(mmsi).slice(0, 3), 10);
  return MID_FLAGS[mid] || "🏳️";
}
