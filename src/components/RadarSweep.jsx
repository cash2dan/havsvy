import { useEffect, useRef, useState } from "react";
import { haversine, bearing } from "../utils/geo.js";

const MAX_DIST = 30; // km räckvidd

export default function RadarSweep({ vessels, userLat, userLon, coastline = [] }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const angleRef = useRef(0);
  const dataRef = useRef({ vessels, userLat, userLon });
  const coastPathRef = useRef(null);
  const [size, setSize] = useState(280); // logisk CSS-storlek (kvadratisk)

  // Håll senaste data utan att starta om animationsloopen
  dataRef.current = { vessels, userLat, userLon };

  // Mät containerns bredd och håll radarn kvadratisk + responsiv
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.round(el.clientWidth);
      if (w > 0) setSize(Math.max(200, Math.min(w, 460)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sätt canvasens backing-store i device-pixlar (skarpt på telefoner) + CSS-storlek
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
  }, [size]);

  // Bygg Path2D för kustlinjen (land) i samma device-pixlar som ritas
  useEffect(() => {
    const canvas = canvasRef.current;
    const px = canvas ? canvas.width : size;
    const s = px / 240;
    const cx = px / 2;
    const cy = px / 2;
    const maxR = px / 2 - 8 * s;
    const path = new Path2D();
    for (const line of coastline) {
      let started = false;
      for (const pt of line) {
        const dist = haversine(userLat, userLon, pt.lat, pt.lon);
        if (dist > MAX_DIST) {
          started = false;
          continue;
        }
        const rad = (bearing(userLat, userLon, pt.lat, pt.lon) * Math.PI) / 180 - Math.PI / 2;
        const r = (dist / MAX_DIST) * maxR;
        const x = cx + Math.cos(rad) * r;
        const y = cy + Math.sin(rad) * r;
        if (!started) {
          path.moveTo(x, y);
          started = true;
        } else {
          path.lineTo(x, y);
        }
      }
    }
    coastPathRef.current = path;
  }, [coastline, userLat, userLon, size]);

  // Animationsloop – läser canvasens dimensioner varje ruta så resize hanteras live
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    function draw() {
      const px = canvas.width;
      const s = px / 240; // skalfaktor mot ursprungsdesignen (240 px)
      const cx = px / 2;
      const cy = px / 2;
      const maxR = px / 2 - 8 * s;
      const { vessels, userLat, userLon } = dataRef.current;

      ctx.clearRect(0, 0, px, px);

      ctx.fillStyle = "#040d18";
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fill();

      [0.25, 0.5, 0.75, 1].forEach((f) => {
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2);
        ctx.strokeStyle = f === 1 ? "#00d4ff44" : "#00d4ff22";
        ctx.lineWidth = (f === 1 ? 1.5 : 0.8) * s;
        ctx.stroke();
        if (f < 1) {
          ctx.fillStyle = "#00d4ff44";
          ctx.font = `${8 * s}px JetBrains Mono`;
          ctx.fillText(`${Math.round(MAX_DIST * f)}km`, cx + maxR * f + 2 * s, cy - 2 * s);
        }
      });

      ctx.strokeStyle = "#00d4ff18";
      ctx.lineWidth = 0.8 * s;
      ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();

      // Land (kustlinje) – som radarekon från land
      if (coastPathRef.current) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
        ctx.clip();
        ctx.strokeStyle = "#2f9e6e";
        ctx.shadowColor = "#2f9e6e";
        ctx.shadowBlur = 4 * s;
        ctx.lineWidth = 1.2 * s;
        ctx.lineJoin = "round";
        ctx.stroke(coastPathRef.current);
        ctx.restore();
      }

      const sweepAngle = angleRef.current;
      const sweepLen = (Math.PI * 2) / 3;
      const grd = ctx.createLinearGradient(
        cx, cy,
        cx + Math.cos(sweepAngle) * maxR,
        cy + Math.sin(sweepAngle) * maxR
      );
      grd.addColorStop(0, "#00d4ff00");
      grd.addColorStop(0.7, "#00d4ff18");
      grd.addColorStop(1, "#00d4ff44");
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, sweepAngle - sweepLen, sweepAngle);
      ctx.closePath();
      ctx.fillStyle = grd;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR);
      ctx.strokeStyle = "#00d4ffcc";
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();

      vessels.forEach((v) => {
        if (v.lat == null || v.lon == null) return;
        const dist = haversine(userLat, userLon, v.lat, v.lon);
        if (dist > MAX_DIST) return;
        const bear = (bearing(userLat, userLon, v.lat, v.lon) * Math.PI) / 180 - Math.PI / 2;
        const r = (dist / MAX_DIST) * maxR;
        const vx = cx + Math.cos(bear) * r;
        const vy = cy + Math.sin(bear) * r;

        ctx.beginPath();
        ctx.arc(vx, vy, 5 * s, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff8822";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(vx, vy, 3 * s, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff88";
        ctx.fill();

        ctx.fillStyle = "#00ff88aa";
        ctx.font = `${7 * s}px JetBrains Mono`;
        ctx.fillText((v.name || "").split(" ")[0], vx + 6 * s, vy - 4 * s);

        const cogRad = ((v.cog || 0) * Math.PI) / 180 - Math.PI / 2;
        const cogLen = 12 * s;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(cogRad) * cogLen, vy + Math.sin(cogRad) * cogLen);
        ctx.strokeStyle = "#00ff8888";
        ctx.lineWidth = 1 * s;
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.arc(cx, cy, 5 * s, 0, Math.PI * 2);
      ctx.fillStyle = "#00d4ff33";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 3 * s, 0, Math.PI * 2);
      ctx.fillStyle = "#00d4ff";
      ctx.fill();

      angleRef.current = (angleRef.current + 0.02) % (Math.PI * 2);
      animRef.current = requestAnimationFrame(draw);
    }

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  return (
    <div ref={wrapRef} style={{ width: "100%" }}>
      <canvas ref={canvasRef} style={{ borderRadius: "50%", display: "block", margin: "0 auto" }} />
    </div>
  );
}
