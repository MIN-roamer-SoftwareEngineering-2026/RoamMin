import { useEffect, useState } from "react";
import { cachedForecast, readForecast, type Forecast } from "../api/weather";

export function usePlaceWeather(lat: number, lng: number) {
  const key = lat + "," + lng;
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<{
    key: string;
    data: Forecast | null;
    failed: boolean;
  }>({ key, data: null, failed: false });
  useEffect(() => {
    let active = true,
      running = false;
    let retryTimer = 0;
    async function update(retryOnce = false) {
      if (running) return;
      running = true;
      try {
        const data = await readForecast(lat, lng);
        if (active) setState({ key, data, failed: false });
      } catch {
        if (active) {
          setState({ key, data: cachedForecast(lat, lng), failed: true });
          if (retryOnce)
            retryTimer = window.setTimeout(() => void update(), 3500);
        }
      } finally {
        running = false;
      }
    }
    const resume = () => {
      if (!document.hidden) void update();
    };
    setState({ key, data: cachedForecast(lat, lng), failed: false });
    void update(true);
    const interval = window.setInterval(resume, 15 * 60_000);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      clearInterval(interval);
      clearTimeout(retryTimer);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [key, lat, lng, attempt]);
  return {
    data: state.key === key ? state.data : null,
    failed: state.key === key && state.failed,
    retry: () => retry((a) => a + 1),
  };
}
