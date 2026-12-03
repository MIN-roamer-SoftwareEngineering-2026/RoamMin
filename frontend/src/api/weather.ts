export interface ForecastDay {
  date: string;
  high: number;
  low: number;
  code: number;
}

export async function getWeather(lat: number, lng: number, signal: AbortSignal): Promise<ForecastDay[]> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    daily: "temperature_2m_max,temperature_2m_min,weather_code",
    timezone: "Asia/Shanghai",
    forecast_days: "7",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!response.ok) throw new Error("Weather request failed");

  const { daily } = await response.json();
  const dates: unknown = daily?.time;
  if (!Array.isArray(dates) || dates.length !== 7) throw new Error("Incomplete forecast");

  return dates.map((date, index) => {
    const high = daily.temperature_2m_max?.[index];
    const low = daily.temperature_2m_min?.[index];
    const code = daily.weather_code?.[index];
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(high) || !Number.isFinite(low) || !Number.isInteger(code)) {
      throw new Error("Invalid forecast");
    }
    return { date, high, low, code };
  });
}
