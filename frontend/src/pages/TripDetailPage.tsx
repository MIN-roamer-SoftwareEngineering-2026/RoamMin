import { lazy, Suspense, useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  CalendarBlank,
  MapPin,
  MapTrifold,
  Receipt,
  Users,
} from "@phosphor-icons/react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { socialApi } from "../api/social";
import { tripDayColor } from "../components/trip-map-palette";
import type { TripMapDay, TripMapPoint } from "../components/TripMap";
import { UserAvatar } from "../components/UserAvatar";
import { DESTINATION_SAMPLES } from "../data/destinations";
import { distanceKm, formatDistance } from "../data/distance";
import { useAuthStore } from "../store/authStore";
import type { Trip, TripMember, TripPlaceDay } from "../types";
import TripExpensePanel from "./TripExpensePanel";
import "../trips.css";

// Leaflet is ~140 kB; only the trip detail page needs it, so it loads on demand
// instead of riding along in the main bundle.
const TripMap = lazy(() =>
  import("../components/TripMap").then((module) => ({ default: module.TripMap })),
);

type DetailState =
  | { status: "loading" | "unavailable" | "error" }
  | {
      status: "ready";
      trip: Trip;
      members: TripMember[];
      places: TripPlaceDay[];
      placesFailed: boolean;
    };

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const userId = useAuthStore((state) => state.user?.id);
  const tripId = Number(id);
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(tripId) && tripId > 0;

  return (
    <TripDetail key={`${userId}-${id}`} tripId={validId ? tripId : null} />
  );
}

function TripDetail({ tripId }: { tripId: number | null }) {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DetailState>({
    status: tripId === null ? "unavailable" : "loading",
  });

  useEffect(() => {
    if (tripId === null) return;
    let active = true;
    setState({ status: "loading" });
    // Read by URL ID, not navigation state, so deep links and reloads work.
    // The places call is optional: if it fails the page still renders, with an
    // empty plan and a note, instead of failing the whole detail view.
    void Promise.all([
      socialApi.tripDetail(tripId),
      socialApi.tripMembers(tripId),
      socialApi.tripPlaces(tripId).catch(() => null),
    ])
      .then(([trip, members, places]) => {
        if (active)
          setState({
            status: "ready",
            trip,
            members,
            places: places ?? [],
            placesFailed: places === null,
          });
      })
      .catch((reason: unknown) => {
        if (!active) return;
        const status = (reason as { status?: number } | null)?.status;
        setState({
          status: status === 404 || status === 403 ? "unavailable" : "error",
        });
      });
    return () => {
      active = false;
    };
  }, [tripId, attempt]);

  const backLink = (
    <Link className="trip-back-link" to="/trips">
      <ArrowLeft size={17} aria-hidden="true" /> {t("backToTrips")}
    </Link>
  );

  if (state.status !== "ready") {
    return (
      <main className="page-shell trip-page trip-detail-page">
        {backLink}
        <header className="trip-page-heading">
          <h1>{t("tripDetail")}</h1>
        </header>
        {state.status === "loading" ? (
          <p className="trip-state" role="status">
            {t("tripDetailLoading")}
          </p>
        ) : (
          <section className="trip-detail-notice" role="alert">
            {state.status === "unavailable" ? (
              <>
                <h2>{t("tripUnavailable")}</h2>
                <p>{t("tripUnavailableHint")}</p>
              </>
            ) : (
              <>
                <h2>{t("tripDetailLoadFailed")}</h2>
                <button
                  className="button button-secondary"
                  onClick={() => setAttempt((value) => value + 1)}
                >
                  {t("retry")}
                </button>
              </>
            )}
          </section>
        )}
      </main>
    );
  }

  const { trip, members } = state;
  const dates = [trip.startDate, trip.endDate].filter(Boolean).join(" – ");

  return (
    <main className="page-shell trip-page trip-detail-page">
      {backLink}
      <header className="trip-detail-hero">
        <div className="trip-detail-heading">
          <div>
            <p className="trip-eyebrow">
              {t("tripDetail")} · ID {trip.id}
            </p>
            <h1>{trip.title}</h1>
          </div>
          <span className="trip-visibility">
            {t(trip.isPublic ? "publicTrip" : "privateTrip")}
          </span>
        </div>
        <dl className="trip-detail-facts">
          <div>
            <dt>
              <MapPin size={19} aria-hidden="true" />
              {t("destination")}
            </dt>
            <dd>{trip.destination}</dd>
          </div>
          <div>
            <dt>
              <CalendarBlank size={19} aria-hidden="true" />
              {t("tripDates")}
            </dt>
            <dd>{dates || t("dateNotSet")}</dd>
          </div>
          <div>
            <dt>
              <Users size={19} aria-hidden="true" />
              {t("tripMembers")}
            </dt>
            <dd>{members.length}</dd>
          </div>
        </dl>
      </header>

      <div className="trip-detail-grid">
        <section
          className="trip-detail-card trip-detail-places"
          aria-labelledby="trip-places-heading"
        >
          <h2 id="trip-places-heading">
            <MapTrifold size={22} aria-hidden="true" />
            {t("tripPlaces")}
            <TripPlaceCount days={state.places} />
          </h2>
          <TripPlacesPanel days={state.places} failed={state.placesFailed} />
        </section>
        <section
          className="trip-detail-card"
          aria-labelledby="trip-expenses-heading"
        >
          <h2 id="trip-expenses-heading">
            <Receipt size={22} aria-hidden="true" />
            {t("tripExpensesSection")}
          </h2>
          <p>{t("tripExpensesHint")}</p>
          <TripExpensePanel tripId={trip.id} title={trip.title} showSummary />
        </section>
        <section
          className="trip-detail-card trip-detail-members"
          aria-labelledby="trip-members-heading"
        >
          <h2 id="trip-members-heading">
            <Users size={22} aria-hidden="true" />
            {t("tripMembers")} · {members.length}
          </h2>
          <ul className="trip-detail-member-list">
            {members.map((member) => (
              <li key={member.userId}>
                <UserAvatar
                  name={member.nickname || member.username}
                  src={member.avatarUrl}
                  size="small"
                />
                <div>
                  <strong>{member.nickname || member.username}</strong>
                  <small>@{member.username}</small>
                </div>
                <span className="trip-visibility">{t(member.role)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function TripPlaceCount({ days }: { days: TripPlaceDay[] }) {
  const { t } = useTranslation();
  const count = days.reduce((total, day) => total + day.places.length, 0);
  if (count === 0) return null;
  return <span className="trip-count">{t("tripPlaceCount", { count })}</span>;
}

interface RouteRow {
  placeId: number;
  order: number;
  name: string;
  district: string | null;
  coords: { lat: number; lng: number } | null;
}

interface RouteDay {
  dayIndex: number;
  rows: RouteRow[];
  /** Straight-line total for the day, null when fewer than two stops have coordinates. */
  km: number | null;
}

/**
 * Read-only route panel: the day list and the map share one selection, so a
 * marker click highlights its row and a row click pans to its marker.
 * Coordinates are resolved from the Fuzhou sample data, because the places API
 * stores a `destinationId` only; a stop we have no coordinates for is listed
 * without a marker rather than placed at a guessed position.
 */
function TripPlacesPanel({
  days,
  failed,
}: {
  days: TripPlaceDay[];
  failed: boolean;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === "en" ? "en" : "zh";
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);

  const routeDays = useMemo<RouteDay[]>(() => {
    const samples = new Map(DESTINATION_SAMPLES.map((item) => [item.id, item]));
    return days
      .map((day) => {
        const rows = [...day.places]
          .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
          .map((place, index): RouteRow => {
            const sample = samples.get(place.destinationId);
            return {
              placeId: place.id,
              order: index + 1,
              name: sample ? sample.name[language] : place.destinationId,
              district: sample ? sample.district[language] : null,
              coords: sample ? sample.coords : null,
            };
          });
        const located = rows.filter((row) => row.coords !== null);
        let km: number | null = null;
        if (located.length > 1) {
          km = 0;
          for (let index = 1; index < located.length; index += 1) {
            km += distanceKm(located[index - 1].coords!, located[index].coords!);
          }
        }
        return { dayIndex: day.dayIndex, rows, km };
      })
      .filter((day) => day.rows.length > 0)
      .sort((a, b) => a.dayIndex - b.dayIndex);
  }, [days, language]);

  const mapDays = useMemo<TripMapDay[]>(
    () =>
      routeDays
        .map((day) => {
          const points: TripMapPoint[] = [];
          for (const row of day.rows) {
            if (!row.coords) continue;
            points.push({
              placeId: row.placeId,
              dayIndex: day.dayIndex,
              order: row.order,
              label: row.name,
              lat: row.coords.lat,
              lng: row.coords.lng,
            });
          }
          return { dayIndex: day.dayIndex, points };
        })
        .filter((day) => day.points.length > 0),
    [routeDays],
  );

  if (routeDays.length === 0) {
    return (
      <div className="trip-places-layout">
        <div className="trip-map-shell trip-map-shell-empty">
          <Suspense
            fallback={
              <div className="trip-map trip-map-pending" role="status">
                {t("tripMapLoading")}
              </div>
            }
          >
            <TripMap
              days={[]}
              selectedPlaceId={null}
              onSelect={() => undefined}
              label={t("tripMapLabel")}
            />
          </Suspense>
          <div className="trip-places-overlay">
            <MapPin size={28} weight="duotone" aria-hidden="true" />
            <p>{failed ? t("tripPlacesLoadFailed") : t("tripPlacesPlaceholder")}</p>
          </div>
        </div>
        <div className="trip-route-panel">
          <p className="trip-route-heading">{t("tripRouteHeading")}</p>
          <p className="trip-map-hint">{t("tripMapHint")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="trip-places-layout">
      {mapDays.length > 0 ? (
        <div className="trip-map-shell">
          <Suspense
            fallback={
              <div className="trip-map trip-map-pending" role="status">
                {t("tripMapLoading")}
              </div>
            }
          >
            <TripMap
              days={mapDays}
              selectedPlaceId={selectedPlaceId}
              onSelect={setSelectedPlaceId}
              label={t("tripMapLabel")}
            />
          </Suspense>
        </div>
      ) : (
        <div className="trip-places-placeholder">
          <MapPin size={32} weight="duotone" aria-hidden="true" />
          <p>{t("tripPlacesNoCoords")}</p>
        </div>
      )}
      <div className="trip-route-panel">
        <p className="trip-route-heading">{t("tripRouteHeading")}</p>
        <ul className="trip-route">
          {routeDays.map((day) => (
            <li key={day.dayIndex} className="trip-route-day">
              <p className="trip-route-day-head">
                <span
                  className="trip-route-swatch"
                  style={{ "--pin-color": tripDayColor(day.dayIndex) } as CSSProperties}
                  aria-hidden="true"
                />
                <strong>{t("tripDayLabel", { n: day.dayIndex + 1 })}</strong>
                <small>{t("tripDayCount", { count: day.rows.length })}</small>
                {day.km === null ? null : (
                  <small className="trip-route-day-km">
                    {t("tripDayDistance", { km: formatDistance(day.km) })}
                  </small>
                )}
              </p>
              <ul className="trip-route-stops">
                {day.rows.map((row) => (
                  <li key={row.placeId}>
                    <button
                      type="button"
                      className={`trip-route-row${row.placeId === selectedPlaceId ? " is-selected" : ""}`}
                      aria-pressed={row.placeId === selectedPlaceId}
                      onClick={() => setSelectedPlaceId(row.placeId)}
                    >
                      <span
                        className="trip-route-number"
                        style={{ "--pin-color": tripDayColor(day.dayIndex) } as CSSProperties}
                      >
                        {row.order}
                      </span>
                      <span className="trip-route-text">
                        <strong>{row.name}</strong>
                        {row.district ? <small>{row.district}</small> : null}
                      </span>
                      {row.coords ? null : (
                        <span className="trip-route-flag">{t("tripPlaceNoCoords")}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className="trip-map-hint">{t("tripMapHint")}</p>
      </div>
    </div>
  );
}
