export interface ForecastDay {
  date: string;
  high: number;
  low: number;
  code: number;
}
export interface CurrentWeather {
  temperature: number;
  code: number;
  daylight: boolean;
  at: number;
}
export interface Forecast {
  days: ForecastDay[];
  current: CurrentWeather | null;
  fetchedAt: number;
}

const recent = new Map<string, Forecast>();
const pending = new Map<string, Promise<Forecast>>();
const slot = (lat: number, lng: number) => lat + "," + lng;
const FRESH = 15 * 60_000;
const dayInChina = (time: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(time);

export function cachedForecast(lat: number, lng: number): Forecast | null {
  const data = recent.get(slot(lat, lng));
  return data &&
    data.days[0]?.date === dayInChina(Date.now()) &&
    Date.now() - data.fetchedAt < 90 * 60_000
    ? data
    : null;
}

async function fetchForecast(lat: number, lng: number): Promise<Forecast> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: "temperature_2m,weather_code,is_day",
    daily: "temperature_2m_max,temperature_2m_min,weather_code",
    timezone: "Asia/Shanghai",
    forecast_days: "7",
  });
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(
      "https://api.open-meteo.com/v1/forecast?" + params,
      { signal: controller.signal },
    );
    if (!response.ok) throw new Error("Forecast request failed");
    const { daily, current } = await response.json();
    if (
      !Array.isArray(daily?.time) ||
      daily.time.length !== 7 ||
      daily.time[0] !== dayInChina(Date.now())
    )
      throw new Error("Outdated forecast");
    const days: ForecastDay[] = daily.time.map(
      (date: string, index: number) => {
        const high = daily.temperature_2m_max?.[index],
          low = daily.temperature_2m_min?.[index],
          code = daily.weather_code?.[index];
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          !Number.isFinite(high) ||
          !Number.isFinite(low) ||
          high < low ||
          !Number.isInteger(code)
        )
          throw new Error("Incomplete forecast");
        return { date, high, low, code };
      },
    );
    const fetchedAt = Date.now();
    const at = Date.parse(current?.time + "+08:00");
    const valid =
      Number.isFinite(at) &&
      Math.abs(fetchedAt - at) < 2 * 3600_000 &&
      Number.isFinite(current?.temperature_2m) &&
      Number.isInteger(current?.weather_code) &&
      [0, 1].includes(current?.is_day);
    return {
      days,
      fetchedAt,
      current: valid
        ? {
            at,
            temperature: current.temperature_2m,
            code: current.weather_code,
            daylight: current.is_day === 1,
          }
        : null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function readForecast(lat: number, lng: number): Promise<Forecast> {
  const key = slot(lat, lng);
  const known = cachedForecast(lat, lng);
  if (known && Date.now() - known.fetchedAt < FRESH)
    return Promise.resolve(known);
  const active = pending.get(key);
  if (active) return active;
  const request = fetchForecast(lat, lng)
    .then((data) => {
      recent.set(key, data);
      return data;
    })
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
