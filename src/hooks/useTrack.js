import { useEffect, useRef, useState } from "react";
import { haversine, bearing } from "../utils/geo.js";

// Spårar positionen var intervalMs och bygger en rutt. Beräknar även fart (kn)
// från senaste segmentet. Fungerar både med riktig GPS och manuell testposition.
const MAX_POINTS = 720; // ~1 h vid 5 s intervall

export function useTrack(pos, intervalMs = 5000) {
  const [track, setTrack] = useState([]);
  const [speedKn, setSpeedKn] = useState(0);
  const [course, setCourse] = useState(null); // kurs över grund (grader)
  const posRef = useRef(pos);
  posRef.current = pos;
  const trackRef = useRef([]);

  useEffect(() => {
    const id = setInterval(() => {
      const p = posRef.current;
      if (p?.lat == null) return;
      const now = Date.now();
      const arr = trackRef.current;
      const last = arr[arr.length - 1];

      if (last) {
        const distKm = haversine(last.lat, last.lon, p.lat, p.lon);
        const dtH = (now - last.t) / 3_600_000;
        if (dtH > 0) setSpeedKn((distKm / 1.852) / dtH);
        if (distKm < 0.003) return; // < 3 m: stillastående, ingen ny punkt
        setCourse(bearing(last.lat, last.lon, p.lat, p.lon)); // kurs vid rörelse
      }

      const next = [...arr, { lat: p.lat, lon: p.lon, t: now }];
      trackRef.current = next.length > MAX_POINTS ? next.slice(-MAX_POINTS) : next;
      setTrack(trackRef.current);
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  const reset = () => {
    trackRef.current = [];
    setTrack([]);
    setSpeedKn(0);
    setCourse(null);
  };

  return { track, speedKn, course, reset };
}
