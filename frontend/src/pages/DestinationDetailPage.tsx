import { FavoriteNote } from "../field-guide/TravelNotes";
import { DestinationFilm, films } from "../field-guide/DestinationFilm";
import { PlaceRibbon, SpotDetails, AddPlace } from "../field-guide/DestinationField";
import { landmarks } from "../field-guide/landmarks";
import { photoIndex } from "../field-guide/photos";
import gallery from "../field-guide/gallery.json";
import { useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Hourglass,
  Leaf,
  MapPin,
  NavigationArrow,
  Sparkle,
  Ticket,
} from "@phosphor-icons/react";
import { getDestination } from "../api/destinations";
import { DESTINATION_SAMPLES, type Destination } from "../data/destinations";
import { findNearby, formatDistance } from "../data/distance";
import { destinationCover } from "../data/covers";
import { CATEGORY_GLYPH, DestinationCard, currentLanguage, pickText } from "../components/DestinationCard";
import { useAuthStore } from "../store/authStore";
import { DestinationWeather } from "../components/DestinationWeather";

export function DestinationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const language = currentLanguage();
  const user = useAuthStore((state) => state.user);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getDestination(id ?? "").then((result) => {
      if (!active) return;
      setDestination(result);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <main className="page-shell destination-detail-page">
        <p className="status-line" role="status">
          {t("dest.loading")}
        </p>
      </main>
    );
  }

  if (!destination) {
    return (
      <main className="page-shell destination-detail-page">
        <p className="empty-state">{t("dest.notFound")}</p>
        <div className="destination-detail-actions">
          <Link className="button button-secondary" to="/destinations">
            <ArrowLeft size={16} />
            {t("dest.back")}
          </Link>
        </div>
      </main>
    );
  }

  const related = DESTINATION_SAMPLES.filter(
    (item) => item.category === destination.category && item.id !== destination.id,
  ).slice(0, 3);

  const nearby = findNearby(destination, DESTINATION_SAMPLES, 3);
  const nearbyDistance = (km: number) =>
    t("dest.distanceKm", { value: formatDistance(km) });

  const facts = [
    {
      key: "address",
      label: t("dest.address"),
      value: pickText(destination.address, language),
      icon: <MapPin size={17} />,
    },
    {
      key: "hours",
      label: t("dest.hours"),
      value: pickText(destination.hours, language),
      icon: <Clock size={17} />,
    },
    {
      key: "ticket",
      label: t("dest.ticket"),
      value: pickText(destination.ticket, language),
      icon: <Ticket size={17} />,
    },
    {
      key: "duration",
      label: t("dest.duration"),
      value: pickText(destination.duration, language),
      icon: <Hourglass size={17} />,
    },
    {
      key: "bestSeason",
      label: t("dest.bestSeason"),
      value: pickText(destination.bestSeason, language),
      icon: <Leaf size={17} />,
    },
  ];

  const film = films[destination.id];
  const photo = gallery[photoIndex[destination.id]];
  return (
    <main className="page-shell destination-detail-page">
      <PlaceRibbon id={destination.id} />
      <Link className="destination-back" to="/destinations">
        <ArrowLeft size={15} />
        {t("dest.back")}
      </Link>

      <section
        className={`destination-hero category-${destination.category}${film ? " fg-film-hero" : ""}`}
        style={
          {
            "--hero-photo": `url(${photo?.image ?? destinationCover(destination.id)})`,
          } as CSSProperties
        }
      >
        {film && <DestinationFilm key={destination.id} id={destination.id} english={language === "en"} />}
        <div className="destination-hero-copy">
          {film && <p className="film-locality"><MapPin size={14} aria-hidden="true"/>{pickText(destination.district, language)}<span aria-hidden="true">·</span>{t(`dest.${destination.category}`)}</p>}
          <h1>{pickText(destination.name, language)}</h1>
          {film ? <p className="destination-hero-summary">{film[language]}</p> : <>
          <p className="destination-hero-meta">
            <MapPin size={14} />
            {pickText(destination.district, language)}
            <span className="destination-dot" />
            {t(`dest.${destination.category}`)}
            <span className="destination-dot" />
            {t("dest.heat")} {destination.heat}
          </p>
          <p className="destination-hero-summary">
            {pickText(destination.summary, language)}
          </p>
          <div className="destination-tags">
            {destination.tags.map((tag) => (
              <span key={tag.zh}>{pickText(tag, language)}</span>
            ))}
          </div>
          </>}
        </div>
        {!film && <div className="destination-hero-glyph" aria-hidden>
          {CATEGORY_GLYPH[destination.category]}
        </div>}
      </section>

      {film && <details className="fg-film-reading">
        <summary>{language === "en" ? "About this place" : "景点简介"}</summary>
        <p>{pickText(destination.district, language)} · {t(`dest.${destination.category}`)} · {t("dest.heat")} {destination.heat}</p>
        <p>{pickText(destination.summary, language)}</p>
        <p>{language === "en" ? "Film source" : "影像出处"} · <a href={film.source} target="_blank" rel="noreferrer">{film.credit}</a></p>
        <div className="destination-tags">{destination.tags.map(tag => <span key={tag.zh}>{pickText(tag, language)}</span>)}</div>
      </details>}
      <SpotDetails id={destination.id} />
      <dl className="destination-facts">
        {facts.map((fact) => (
          <div key={fact.key}>
            <dt>
              {fact.icon}
              {fact.label}
            </dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>

      {Number.isFinite(destination.coords.lat) && Number.isFinite(destination.coords.lng) && (
        <DestinationWeather
          name={pickText(destination.name, language)}
          key={`${destination.coords.lat},${destination.coords.lng}`}
          lat={destination.coords.lat}
          lng={destination.coords.lng}
        />
      )}

      <section className="destination-highlights">
        <h2>
          <Sparkle size={18} weight="duotone" />
          {t("dest.highlights")}
        </h2>
        <ol>
          {destination.highlights.map((highlight, index) => (
            <li key={highlight.zh}>
              <span className="destination-highlight-index">{index + 1}</span>
              {pickText(highlight, language)}
            </li>
          ))}
        </ol>
      </section>

      <div className="destination-detail-actions">
        {user && landmarks[destination.id] && (
          <AddPlace key={user.id + ":" + destination.id} id={destination.id} userId={user.id} />
        )}
        <div className="destination-action-pair">
          <Link
            className="button button-primary"
            to={user ? `/trips/new?from=${destination.id}` : "/login"}
          >
            {user && language === "zh" ? "以此地创建行程" : user ? t("dest.planTrip") : t("dest.loginToPlan")}
            <ArrowUpRight size={16} />
          </Link>

          <a
            className="button button-secondary destination-xhs-link"
            href={`https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(
              pickText(destination.name, language),
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {language === "en" ? "Xiaohongshu guides" : "小红书攻略"}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>

        <p className="field-hint">{t("dest.planHint")}</p>
      </div>

      {user && <FavoriteNote key={user.id + ":" + destination.id} user={user.id} id={destination.id} />}
      {nearby.length > 0 && (
        <section className="destination-nearby">
          <h2>
            <NavigationArrow size={18} weight="duotone" />
            {t("dest.nearby")}
          </h2>
          <p className="field-hint">{t("dest.nearbyNote")}</p>
          <div className="destination-grid">
            {nearby.map((entry) => (
              <DestinationCard
                key={entry.item.id}
                item={entry.item}
                distanceLabel={nearbyDistance(entry.km)}
              />
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="destination-related">
          <h2>{t("dest.related")}</h2>
          <div className="destination-grid">
            {related.map((item) => (
              <DestinationCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      <p className="field-hint destination-source-note">{t("dest.sourceNote")}</p>
    </main>
  );
}
