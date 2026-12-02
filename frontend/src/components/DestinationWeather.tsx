import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getWeather, type ForecastDay } from "../api/weather";

type WeatherState =
  | { status: "loading" | "unavailable" }
  | { status: "ready"; days: ForecastDay[] };

function weatherIcon(code: number) {
  if (code === 0) return "☀️";
  if (code === 1 || code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "🌨️";
  if (code >= 95) return "⛈️";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "🌧️";
  return "—";
}

export function DestinationWeather({ lat, lng }: { lat: number; lng: number }) {
  const { t, i18n } = useTranslation();
  const [weather, setWeather] = useState<WeatherState>({ status: "loading" });

  useEffect(() => {
    const request = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 3000);
    let active = true;

    async function loadWeather() {
      try {
        const days = await getWeather(lat, lng, request.signal);
        if (active) setWeather({ status: "ready", days });
      } catch {
        if (active) setWeather({ status: "unavailable" });
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void loadWeather();
    return () => {
      active = false;
      request.abort();
      window.clearTimeout(timeout);
    };
  }, [lat, lng]);

  const format = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: "unit",
    unit: "celsius",
    maximumFractionDigits: 1,
  });

  return (
    <section className="destination-highlights">
      <h2>{t("dest.weather.title")}</h2>
      {weather.status === "ready" ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {weather.days.map((day) => (
            <li key={day.date}>
              <time dateTime={day.date}>{day.date.slice(5)}</time>{" "}
              <span>{weatherIcon(day.code)}</span>
              <div>{t("dest.weather.highLow", {
                high: format.format(day.high),
                low: format.format(day.low),
              })}</div>
            </li>
          ))}
        </ul>
      ) : <p role="status">{t(`dest.weather.${weather.status}`)}</p>}
      <a className="field-hint" href="https://open-meteo.com/">
        {t("dest.weather.source")}
      </a>
    </section>
  );
}
