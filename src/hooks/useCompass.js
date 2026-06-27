import { useCallback, useEffect, useRef, useState } from "react";

// Kompass via DeviceOrientationEvent.
// iOS 13+ kräver ett användarklick som anropar requestPermission() -> activate().
export function useCompass() {
  const [heading, setHeading] = useState(0);
  const [enabled, setEnabled] = useState(false);
  const [needsPermission, setNeedsPermission] = useState(false);
  const handlerRef = useRef(null);

  useEffect(() => {
    const iosNeedsPerm =
      typeof DeviceOrientationEvent !== "undefined" &&
      typeof DeviceOrientationEvent.requestPermission === "function";
    setNeedsPermission(iosNeedsPerm);

    const handler = (e) => {
      if (e.webkitCompassHeading != null) {
        // iOS: redan i grader medurs från norr
        setHeading(e.webkitCompassHeading);
      } else if (e.alpha != null) {
        setHeading((360 - e.alpha) % 360);
      }
    };
    handlerRef.current = handler;

    // På icke-iOS kan vi lyssna direkt utan klick
    if (!iosNeedsPerm) {
      window.addEventListener("deviceorientationabsolute", handler, true);
      window.addEventListener("deviceorientation", handler, true);
      setEnabled(true);
    }

    return () => {
      window.removeEventListener("deviceorientationabsolute", handler, true);
      window.removeEventListener("deviceorientation", handler, true);
    };
  }, []);

  const activate = useCallback(async () => {
    const handler = handlerRef.current;
    try {
      if (
        typeof DeviceOrientationEvent !== "undefined" &&
        typeof DeviceOrientationEvent.requestPermission === "function"
      ) {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") return;
      }
      window.addEventListener("deviceorientationabsolute", handler, true);
      window.addEventListener("deviceorientation", handler, true);
      setEnabled(true);
      setNeedsPermission(false);
    } catch {
      /* användaren nekade */
    }
  }, []);

  return { heading, enabled, needsPermission, activate };
}
