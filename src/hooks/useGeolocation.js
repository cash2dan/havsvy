import { useEffect, useState } from "react";

const DEFAULT = { lat: 57.7089, lon: 11.9746 }; // Göteborg som fallback

export function useGeolocation() {
  const [pos, setPos] = useState(DEFAULT);
  const [status, setStatus] = useState("⏳ Väntar på GPS…");
  const [isReal, setIsReal] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus("❌ GPS ej tillgänglig");
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lon: p.coords.longitude });
        setIsReal(true);
        setStatus(
          `✅ ${p.coords.latitude.toFixed(4)}°N ${p.coords.longitude.toFixed(4)}°E`
        );
      },
      () => setStatus("⚠️ Demo-position (Göteborg)"),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  return { pos, status, isReal };
}
