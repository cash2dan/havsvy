import { useEffect, useState } from "react";

// OBS: marint väder (våg/dyning) ligger på marine-api.open-meteo.com,
// medan vind ligger på det vanliga forecast-API:t (api.open-meteo.com).
const MARINE_URL = "https://marine-api.open-meteo.com/v1/marine";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";

export function useWeather(lat, lon) {
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    if (lat == null || lon == null) return;
    let cancelled = false;

    const marineUrl =
      `${MARINE_URL}?latitude=${lat}&longitude=${lon}` +
      `&current=wave_height,swell_wave_height&timezone=auto`;
    const forecastUrl =
      `${FORECAST_URL}?latitude=${lat}&longitude=${lon}` +
      `&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=ms&timezone=auto`;

    const getJson = (url) =>
      fetch(url)
        .then((r) => r.json())
        .then((d) => (d?.error ? {} : d))
        .catch(() => ({}));

    Promise.all([getJson(marineUrl), getJson(forecastUrl)]).then(([marine, forecast]) => {
      if (cancelled) return;
      const m = marine.current || {};
      const f = forecast.current || {};
      // Behåll {hourly:{...:[v]}}-formen så WeatherCard kan läsa [0]
      setWeather({
        hourly: {
          wave_height: [m.wave_height],
          swell_wave_height: [m.swell_wave_height],
          wind_speed_10m: [f.wind_speed_10m],
          wind_direction_10m: [f.wind_direction_10m],
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [lat, lon]);

  return weather;
}
