import { useFieldCopy } from "./copy";
import { useEffect, useState } from "react";

const forecasts = new Map<string, { until: number; text: Promise<string> }>();
function readForecast(island: boolean, copy: (value: string) => string) {
  const area = copy(island ? "平潭城区" : "福州市区");
  const cached = forecasts.get(area);
  if (cached && cached.until > Date.now()) return cached.text;
  const coords = island
    ? "latitude=25.50&longitude=119.79"
    : "latitude=26.08&longitude=119.30";
  const text = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    try {
      const r = await fetch(
        "https://api.open-meteo.com/v1/forecast?" +
          coords +
          "&current=temperature_2m,weather_code&timeformat=unixtime",
        { signal: controller.signal },
      );
      if (!r.ok) return "";
      const c = (await r.json()).current;
      if (
        !c ||
        !Number.isFinite(c.temperature_2m) ||
        !Number.isFinite(c.time) ||
        Math.abs(Date.now() / 1000 - c.time) > 7200
      )
        return "";
      const time = new Intl.DateTimeFormat(
        document.documentElement.lang || "zh-CN",
        {
          timeZone: "Asia/Shanghai",
          hour: "2-digit",
          minute: "2-digit",
        },
      ).format(c.time * 1000);
      return area + " · " + Math.round(c.temperature_2m) + "°C · " + time;
    } catch {
      return "";
    } finally {
      clearTimeout(timeout);
    }
  })();
  forecasts.set(area, { until: Date.now() + 600000, text });
  return text;
}
export function Weather({ island }: { island: boolean }) {
  const copy = useFieldCopy();
  const [text, setText] = useState("");
  useEffect(() => {
    let active = true;
    setText("");
    void readForecast(island, copy).then((value) => {
      if (active) setText(value);
    });
    return () => {
      active = false;
    };
  }, [island, copy]);
  return text ? (
    <a
      className="fg-weather"
      href="https://open-meteo.com/"
      target="_blank"
      rel="noreferrer"
      title={copy("天气来自 Open-Meteo")}
    >
      {text}
    </a>
  ) : null;
}
