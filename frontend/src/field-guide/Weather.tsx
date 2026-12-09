import { useFieldCopy } from "./copy";
import { usePlaceWeather } from "../hooks/usePlaceWeather";
import { DESTINATION_SAMPLES } from "../data/destinations";
import { photoIndex } from "./photos";
import gallery from "./gallery.json";

export function Weather({ name }: { name: string }) {
  const copy = useFieldCopy();
  const place = DESTINATION_SAMPLES.find(
    (item) => gallery[photoIndex[item.id]]?.name === name,
  );
  const coords = place?.coords ?? { lat: 26.08, lng: 119.3 };
  const { data } = usePlaceWeather(coords.lat, coords.lng);
  const live = data?.current;
  if (!live) return null;
  const time = new Intl.DateTimeFormat(document.documentElement.lang, {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
  }).format(live.at);
  return (
    <a
      className="fg-weather"
      href="https://open-meteo.com/"
      target="_blank"
      rel="noreferrer"
      title={copy("天气来自 Open-Meteo")}
    >
      {copy(place ? name : "福州市区")} · {Math.round(live.temperature)}° ·{" "}
      {time}
    </a>
  );
}
