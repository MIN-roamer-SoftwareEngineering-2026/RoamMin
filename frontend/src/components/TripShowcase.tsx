// My Trips showcase: one card per trip with the same day-by-day route the
// detail page draws (shared through useTripRoute), read-only.

import { lazy, Suspense, useState, type CSSProperties } from "react";
import { ArrowRight, CalendarBlank, MapPin, Path } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useTripPlaces } from "../hooks/useTripPlaces";
import { useTripRoute } from "../hooks/useTripRoute";
import { formatDistance } from "../data/distance";
import { tripDayColor } from "./trip-map-palette";
import type { Trip } from "../types";

const TripMap = lazy(() =>
  import("./TripMap").then((module) => ({ default: module.TripMap })),
);

export function TripShowcase({ trip }: { trip: Trip }) {
  const { t } = useTranslation();
  const places = useTripPlaces(trip.id);
  const route = useTripRoute(trip.id, places.days);
  const [chosenDay, setChosenDay] = useState<number | "all">("all");
  const focusDayIndex =
    chosenDay !== "all" &&
    route.routeDays.some((day) => day.dayIndex === chosenDay)
      ? chosenDay
      : null;
  const visibleDays =
    focusDayIndex === null
      ? route.routeDays
      : route.routeDays.filter((day) => day.dayIndex === focusDayIndex);
  const stopCount = route.routeDays.reduce((n, day) => n + day.rows.length, 0);
  const dates = [trip.startDate, trip.endDate].filter(Boolean).join(" – ");

  let state: string | null = null;
  if (places.loading) state = t("tripShowcaseLoading");
  else if (places.failed) state = t("tripPlacesLoadFailed");
  else if (stopCount === 0) state = t("tripShowcaseEmpty");
  else if (route.mapDays.length === 0) state = t("tripPlacesNoCoords");

  return (
    <article
      className="trip-showcase"
      aria-labelledby={`trip-${trip.id}-title`}
    >
      <header className="trip-showcase-head">
        <div>
          <h2 id={`trip-${trip.id}-title`}>{trip.title}</h2>
          <p>
            <span>
              <MapPin size={15} aria-hidden="true" />
              {trip.destination}
            </span>
            <span>
              <CalendarBlank size={15} aria-hidden="true" />
              {dates || t("dateNotSet")}
            </span>
            {stopCount > 0 && (
              <span>
                <Path size={15} aria-hidden="true" />
                {t("tripPlaceCount", { count: stopCount })}
              </span>
            )}
          </p>
        </div>
        <Link className="trip-showcase-open" to={`/trips/${trip.id}`}>
          {t("tripShowcaseOpen")}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>
      {route.routeDays.length > 1 && (
        <div
          className="trip-day-tabs"
          role="toolbar"
          aria-label={t("tripDayTabs")}
        >
          <button
            type="button"
            aria-pressed={focusDayIndex === null}
            onClick={() => setChosenDay("all")}
          >
            {t("tripDayOverview")}
          </button>
          {route.routeDays.map((day) => (
            <button
              key={day.dayIndex}
              type="button"
              aria-pressed={focusDayIndex === day.dayIndex}
              style={
                { "--pin-color": tripDayColor(day.dayIndex) } as CSSProperties
              }
              onClick={() => setChosenDay(day.dayIndex)}
            >
              {t("tripDayShort", { n: day.dayIndex + 1 })}
            </button>
          ))}
        </div>
      )}
      <div
        className={`trip-showcase-body${visibleDays.length > 0 ? "" : " is-single"}`}
      >
        <div className="trip-showcase-map trip-map-shell">
          {state ? (
            <p className="trip-showcase-state" role="status">
              {state}
            </p>
          ) : (
            <Suspense
              fallback={
                <div className="trip-map trip-map-pending" role="status">
                  {t("tripMapLoading")}
                </div>
              }
            >
              <TripMap
                days={route.mapDays}
                routes={route.mapRoutes}
                selectedPlaceId={null}
                onSelect={() => undefined}
                focusDayIndex={focusDayIndex}
                label={t("tripShowcaseMapLabel", { title: trip.title })}
                enterFullscreenLabel={t("tripMapEnterFullscreen")}
                exitFullscreenLabel={t("tripMapExitFullscreen")}
              />
            </Suspense>
          )}
        </div>
        {visibleDays.length > 0 && (
          <ol className="trip-showcase-days">
            {visibleDays.map((day) => {
              const totals = route.dayTotals(day.dayIndex);
              return (
                <li
                  key={day.dayIndex}
                  style={
                    {
                      "--pin-color": tripDayColor(day.dayIndex),
                    } as CSSProperties
                  }
                >
                  <p className="trip-route-day-head">
                    <span className="trip-route-day-badge">
                      {t("tripDayShort", { n: day.dayIndex + 1 })}
                    </span>
                    {totals && (
                      <small className="trip-route-day-km">
                        {t("tripDayTotals", {
                          km: formatDistance(totals.km),
                          minutes: totals.minutes,
                        })}
                      </small>
                    )}
                  </p>
                  <p className="trip-showcase-stops">
                    {day.rows.map((row) => (
                      <span key={row.placeId}>
                        <b>{row.order}</b>
                        {row.name}
                      </span>
                    ))}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}
