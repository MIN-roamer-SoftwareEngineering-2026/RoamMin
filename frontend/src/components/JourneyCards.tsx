import { Link } from "react-router-dom";
import { Plus } from "@phosphor-icons/react";
import { DESTINATION_SAMPLES } from "../data/destinations";
import { destinationCover } from "../data/covers";
import { currentLanguage, pickText } from "./DestinationCard";

/** Three tilted preview cards plus a single call to action, used on the
 *  personal-space cover instead of the old globe illustration. */
const PICKS = ["sanfang-qixiang", "pingtan-island", "shangxiahang"];

export function JourneyCards() {
  const language = currentLanguage();
  const cards = PICKS.map((id) => DESTINATION_SAMPLES.find((item) => item.id === id)).filter(
    (item): item is NonNullable<typeof item> => Boolean(item),
  );

  return (
    <div className="journey-cards">
      <div className="journey-stack">
        {cards.map((item, index) => (
          <article key={item.id} className={`journey-card journey-card-${index}`}>
            <img src={destinationCover(item.id)} alt="" loading="lazy" decoding="async" />
            <div className="journey-card-copy">
              <h3>{pickText(item.name, language)}</h3>
              <p>
                {pickText(item.duration, language)} · {pickText(item.district, language)}
              </p>
            </div>
          </article>
        ))}
      </div>
      <Link className="journey-cta" to="/destinations">
        <Plus size={16} weight="bold" />
        {language === "en" ? "Explore destinations" : "开启你的旅程"}
      </Link>
    </div>
  );
}
