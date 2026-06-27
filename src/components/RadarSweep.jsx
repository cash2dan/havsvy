import { useEffect, useRef } from "react";
import { haversine, bearing } from "../utils/geo.js";

export default function RadarSweep({ vessels, userLat, userLon, coastline = [] }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const angleRef = useRef(0);
  const dataRef = useRef({ vessels, userLat, userLon });
  const coastPathRef = useRef(null);

  // Håll senaste data utan att starta om animationsloopen
  dataRef.current = { vessels, userLat, userLon };

  // Bygg en Path2D för kustlinjen (land) projicerad till radarns polära koordinater.
  // Görs bara när kustlinje eller position ändras – inte varje animationsruta.
  useEffect(() => {
    const size = 240;
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size / 2 - 8;
    const maxDist = 30;
    const path = new Path2D();
    for (const line of coastline) {
      let started = false;
      for (const pt of line) {
        const dist = haversine(userLat, userLon, pt.lat, pt.lon);
        if (dist > maxDist) {
          started = false;
          continue;
        }
        const rad = (bearing(userLat, userLon, pt.lat, pt.lon) * Math.PI) / 180 - Math.PI / 2;
        const r = (dist / maxDist) * maxR;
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
  }, [coastline, userLat, userLon]);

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
      const { vessels, userLat, userLon } = dataRef.current;
      ctx.clearRect(0, 0, size, size);

      ctx.fillStyle = "#040d18";
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fill();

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

      ctx.strokeStyle = "#00d4ff18";
      ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();

      // Land (kustlinje) – som radarekon från land
      if (coastPathRef.current) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
        ctx.clip(); // håll ritningen innanför radarcirkeln
        ctx.strokeStyle = "#2f9e6e";
        ctx.shadowColor = "#2f9e6e";
        ctx.shadowBlur = 4;
        ctx.lineWidth = 1.2;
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
      ctx.lineWidth = 1.5;
      ctx.stroke();

      vessels.forEach((v) => {
        if (v.lat == null || v.lon == null) return;
        const dist = haversine(userLat, userLon, v.lat, v.lon);
        if (dist > maxDist) return;
        const bear = (bearing(userLat, userLon, v.lat, v.lon) * Math.PI) / 180 - Math.PI / 2;
        const r = (dist / maxDist) * maxR;
        const vx = cx + Math.cos(bear) * r;
        const vy = cy + Math.sin(bear) * r;

        ctx.beginPath();
        ctx.arc(vx, vy, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff8822";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(vx, vy, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#00ff88";
        ctx.fill();

        ctx.fillStyle = "#00ff88aa";
        ctx.font = "7px JetBrains Mono";
        ctx.fillText((v.name || "").split(" ")[0], vx + 6, vy - 4);

        const cogRad = ((v.cog || 0) * Math.PI) / 180 - Math.PI / 2;
        const cogLen = 12;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.lineTo(vx + Math.cos(cogRad) * cogLen, vy + Math.sin(cogRad) * cogLen);
        ctx.strokeStyle = "#00ff8888";
        ctx.lineWidth = 1;
        ctx.stroke();
      });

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
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={240}
      style={{ borderRadius: "50%", display: "block" }}
    />
  );
}
