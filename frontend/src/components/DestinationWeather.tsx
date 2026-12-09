import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Thermometer,
  ArrowClockwise,
} from "@phosphor-icons/react";
import { usePlaceWeather } from "../hooks/usePlaceWeather";
import { DestinationSky } from "../field-guide/AmbientWeather";
import type { ForecastDay } from "../api/weather";
import "./destination-weather.css";

function condition(code: number) {
  if (code === 0) return { icon: Sun, zh: "晴", en: "Clear" };
  if (code === 1 || code === 2)
    return { icon: CloudSun, zh: "晴间多云", en: "Partly cloudy" };
  if (code === 3) return { icon: Cloud, zh: "阴", en: "Overcast" };
  if (code === 45 || code === 48)
    return { icon: CloudFog, zh: "雾", en: "Fog" };
  if (code >= 95)
    return { icon: CloudLightning, zh: "雷雨", en: "Thunderstorms" };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { icon: CloudSnow, zh: "降雪", en: "Snow" };
  if ([51, 53, 55, 56, 57].includes(code))
    return { icon: CloudRain, zh: "细雨", en: "Drizzle" };
  return { icon: CloudRain, zh: "降雨", en: "Rain" };
}
function WeekChart({ days, en }: { days: ForecastDay[]; en: boolean }) {
  const [day, select] = useState(0);
  const controls = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const selected = days[day];
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(en ? "en-US" : "zh-CN", {
      timeZone: "UTC",
      ...options,
    }).format(new Date(date + "T12:00:00Z"));
  const min = Math.min(...days.map((d) => d.low)),
    max = Math.max(...days.map((d) => d.high));
  const y = (value: number) =>
    33 + (84 * (max - value)) / Math.max(4, max - min);
  const xy = (key: "high" | "low") =>
    days.map((d, i) => [(i + 0.5) * 100, y(d[key])].join(","));
  const high = xy("high"),
    low = xy("low");
  const desc = condition(selected.code);
  return (
    <>
      <div
        className="wx22-days"
        role="group"
        aria-label={en ? "Select a day" : "选择预报日期"}
      >
        {days.map((d, i) => {
          const cond = condition(d.code),
            Icon = cond.icon;
          const name =
            i === 0
              ? en
                ? "Today"
                : "今天"
              : format(d.date, { weekday: "short" });
          return (
            <button
              type="button"
              ref={(el) => {
                controls.current[i] = el;
              }}
              key={d.date}
              aria-pressed={i === day}
              aria-label={
                format(d.date, { month: "long", day: "numeric" }) +
                " · " +
                cond[en ? "en" : "zh"] +
                " · " +
                (en ? "high " : "最高 ") +
                d.high +
                "° · " +
                (en ? "low " : "最低 ") +
                d.low +
                "°"
              }
              onClick={() => select(i)}
              onKeyDown={(e) => {
                let next = i;
                if (e.key === "ArrowRight") next = (i + 1) % 7;
                else if (e.key === "ArrowLeft") next = (i + 6) % 7;
                else if (e.key === "Home") next = 0;
                else if (e.key === "End") next = 6;
                else return;
                e.preventDefault();
                select(next);
                controls.current[next]?.focus();
              }}
            >
              <span>{name}</span>
              <small>
                {format(d.date, { month: "numeric", day: "numeric" })}
              </small>
              <Icon size={20} weight="duotone" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="wx22-graph" aria-hidden="true">
        <svg viewBox="0 0 700 150" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--wx-high)" stopOpacity=".16" />
              <stop offset="1" stopColor="var(--wx-low)" stopOpacity=".07" />
            </linearGradient>
          </defs>
          {[40, 75, 110].map((v) => (
            <line
              key={v}
              x1="0"
              x2="700"
              y1={v}
              y2={v}
              className="wx22-guide"
            />
          ))}
          <polygon
            points={high.concat([...low].reverse()).join(" ")}
            fill={"url(#" + id + ")"}
          />
          <polyline points={high.join(" ")} className="wx22-hot" />
          <polyline points={low.join(" ")} className="wx22-cool" />
        </svg>
        {days.map((d, i) => (
          <div
            className={"wx22-column" + (i === day ? " is-current" : "")}
            key={d.date}
            style={{ left: (i * 100) / 7 + "%" }}
          >
            <span
              className="wx22-dot high"
              style={{ top: y(d.high) / 1.5 + "%" }}
            >
              <b>{Math.round(d.high)}°</b>
            </span>
            <span
              className="wx22-dot low"
              style={{ top: y(d.low) / 1.5 + "%" }}
            >
              <b>{Math.round(d.low)}°</b>
            </span>
          </div>
        ))}
      </div>
      <p className="wx22-reading" aria-live="polite">
        {format(selected.date, { month: "short", day: "numeric" })} ·{" "}
        {desc[en ? "en" : "zh"]}{" "}
        <span>
          {Math.round(selected.low)}° – {Math.round(selected.high)}°
        </span>
      </p>
    </>
  );
}
export function DestinationWeather({
  lat,
  lng,
  name,
}: {
  lat: number;
  lng: number;
  name: string;
}) {
  const { i18n } = useTranslation();
  const en = i18n.language.startsWith("en");
  const { data, failed, retry } = usePlaceWeather(lat, lng);
  const title = useId();
  return (
    <>
      <DestinationSky current={data?.current} />
      <section className="wx22-card" aria-labelledby={title}>
        <header>
          <div>
            <div className="wx22-loc">
              <Thermometer size={16} /> {name} ·{" "}
              {data?.current
                ? (en ? "Now " : "现在 ") +
                  Math.round(data.current.temperature) +
                  "°C · " +
                  condition(data.current.code)[en ? "en" : "zh"]
                : "°C"}
            </div>
            <h2 id={title}>{en ? "Seven-day forecast" : "七日气温趋势"}</h2>
          </div>
          {data && (
            <div className="wx22-legend">
              <span>{en ? "High" : "最高"}</span>
              <span>{en ? "Low" : "最低"}</span>
            </div>
          )}
        </header>
        {data ? (
          <WeekChart days={data.days} en={en} />
        ) : (
          <p className="wx22-state" role="status">
            {failed
              ? en
                ? "Forecast unavailable for this place."
                : "暂时无法取得这个景点的预报。"
              : en
                ? "Getting the local forecast…"
                : "正在获取当地预报…"}
          </p>
        )}
        <footer>
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
            Open-Meteo ↗
          </a>
          {data && (
            <small>
              {en ? "Updated " : "更新于 "}
              {new Intl.DateTimeFormat(en ? "en-GB" : "zh-CN", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Asia/Shanghai",
                hour12: false,
              }).format(data.fetchedAt)}
              {failed ? (en ? " · cached" : " · 缓存") : ""}
            </small>
          )}
          {failed && (
            <button type="button" onClick={retry}>
              <ArrowClockwise size={15} />
              {en ? "Retry" : "重试"}
            </button>
          )}
        </footer>
      </section>
    </>
  );
}
