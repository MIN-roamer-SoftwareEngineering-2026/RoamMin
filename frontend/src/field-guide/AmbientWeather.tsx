import { createPortal } from "react-dom";
import { usePlaceWeather } from "../hooks/usePlaceWeather";
import type { CurrentWeather } from "../api/weather";
import "./ambient-weather.css";

function sky(c: CurrentWeather | null | undefined) {
  if (!c) return "neutral";
  if (c.code <= 1) return c.daylight ? "sun" : "night";
  if (c.code <= 3) return "cloud";
  if (c.code === 45 || c.code === 48) return "fog";
  if ([71, 73, 75, 77, 85, 86].includes(c.code)) return "snow";
  return c.code >= 51 ? "rain" : "neutral";
}
function Layers({ current }: { current?: CurrentWeather | null }) {
  return (
    <div className={"fg-ambient fg-ambient-" + sky(current)}>
      <i />
      <i />
    </div>
  );
}
function CitySky() {
  const weather = usePlaceWeather(26.08, 119.3);
  return <Layers current={weather.data?.current} />;
}
export function AmbientWeather({ pathname }: { pathname: string }) {
  return (
    <div className="fg-ambient-clip" aria-hidden="true" id="roammin-sky">
      {!/^\/destinations\/[^/]+\/?$/.test(pathname) && <CitySky />}
    </div>
  );
}
export function DestinationSky({
  current,
}: {
  current?: CurrentWeather | null;
}) {
  const target = document.getElementById("roammin-sky");
  return target ? createPortal(<Layers current={current} />, target) : null;
}
