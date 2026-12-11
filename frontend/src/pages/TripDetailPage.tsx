import {
  Fragment,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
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
import {
  requestRouteLeg,
  type RouteLeg,
  type TravelMode,
} from "../api/routing";
import { TripRouteLeg, TripRouteModeLegend } from "../components/TripRouteLeg";
import { tripDayColor } from "../components/trip-map-palette";
import {
  createTripRouteLeg,
  isTripRouteMode,
  type TripRouteMode,
} from "../components/trip-route-legs";
import type {
  TripMapCandidate,
  TripMapDay,
  TripMapPoint,
  TripMapRoute,
} from "../components/TripMap";
import { UserAvatar } from "../components/UserAvatar";
import { DESTINATION_SAMPLES } from "../data/destinations";
import { distanceKm, formatDistance } from "../data/distance";
import { useTripPlaces } from "../hooks/useTripPlaces";
import { useAuthStore } from "../store/authStore";
import type { Trip, TripMember, TripPlaceDay } from "../types";
import TripExpensePanel from "./TripExpensePanel";
import "../trips.css";

// Leaflet is ~140 kB; only the trip detail page needs it, so it loads on demand
// instead of riding along in the main bundle.
const TripMap = lazy(() =>
  import("../components/TripMap").then((module) => ({
    default: module.TripMap,
  })),
);

type DetailState =
  | { status: "loading" | "unavailable" | "error" }
  | {
      status: "ready";
      trip: Trip;
      members: TripMember[];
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
  const userId = useAuthStore((current) => current.user?.id);
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DetailState>({
    status: tripId === null ? "unavailable" : "loading",
  });
  // One owner for the plan: the map and the day list both read this controller
  // (docs/TRIP_PLAN_STATE.md), so nobody keeps a second copy of the stops.
  const places = useTripPlaces(tripId);

  useEffect(() => {
    if (tripId === null) return;
    let active = true;
    setState({ status: "loading" });
    // Read by URL ID, not navigation state, so deep links and reloads work.
    // The plan loads through its own hook: if it fails the page still renders,
    // with an empty plan and a note, instead of failing the whole detail view.
    void Promise.all([
      socialApi.tripDetail(tripId),
      socialApi.tripMembers(tripId),
    ])
      .then(([trip, members]) => {
        if (active) setState({ status: "ready", trip, members });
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
            <TripPlaceCount days={places.days} />
          </h2>
          <TripPlacesPanel
            key={trip.id}
            trip={trip}
            places={places}
            selectedPlaceId={selectedPlaceId}
            onSelect={setSelectedPlaceId}
            editable={trip.ownerId === userId}
          />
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

interface RoutingLeg {
  cacheKey: string;
  legId: string;
  dayIndex: number;
  mode: TravelMode;
  uiMode: TripRouteMode;
  stops: [{ lat: number; lng: number }, { lat: number; lng: number }];
}

const routingModeByLegMode: Record<TripRouteMode, TravelMode> = {
  walk: "walking",
  bike: "cycling",
  transit: "transit",
  drive: "driving",
};
/**
 * Read-only route panel: the day list and the map share one selection, so a
 * marker click highlights its row and a row click pans to its marker.
 * Coordinates are resolved from the Fuzhou sample data, because the places API
 * stores a `destinationId` only; a stop we have no coordinates for is listed
 * without a marker rather than placed at a guessed position.
 */
function TripPlacesPanel({
  trip,
  places,
  selectedPlaceId,
  onSelect,
  editable,
}: {
  trip: Trip;
  places: ReturnType<typeof useTripPlaces>;
  selectedPlaceId: number | null;
  onSelect: (placeId: number | null) => void;
  editable: boolean;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage === "en" ? "en" : "zh";
  const [moveError, setMoveError] = useState(false);
  const [destinationId, setDestinationId] = useState(DESTINATION_SAMPLES[0].id);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const legModeKey = `roammin:trip:${trip.id}:leg-modes`;
  const [legModes, setLegModes] = useState<Record<string, TripRouteMode>>(
    () => {
      try {
        const saved = JSON.parse(localStorage.getItem(legModeKey) ?? "{}");
        return Object.fromEntries(
          Object.entries(saved ?? {}).filter(
            (entry): entry is [string, TripRouteMode] =>
              isTripRouteMode(entry[1]),
          ),
        );
      } catch {
        return {};
      }
    },
  );
  const routeCacheRef = useRef(new Map<string, RouteLeg>());
  const [routeResults, setRouteResults] = useState<Record<string, RouteLeg>>(
    {},
  );

  function changeLegMode(legId: string, mode: TripRouteMode) {
    const next = { ...legModes, [legId]: mode };
    setLegModes(next);
    try {
      localStorage.setItem(legModeKey, JSON.stringify(next));
    } catch {
      // Keep the selection for this view if storage is unavailable.
    }
  }

  const { days, failed, busy } = places;
  const canEditMap = editable && !busy && !failed;
  const occupiedDestinationIds = useMemo(
    () =>
      new Set(
        days.flatMap((day) => day.places.map((place) => place.destinationId)),
      ),
    [days],
  );
  const tripDays =
    trip.startDate && trip.endDate
      ? Math.floor(
          (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000,
        ) + 1
      : 1;
  const dayCount = Math.min(
    365,
    Math.max(1, tripDays, ...days.map((day) => day.dayIndex + 2)),
  );
  const targetDays = Array.from({ length: dayCount }, (_, index) => index);

  async function moveToDay(placeId: number, dayIndex: number) {
    if (busy || !editable) return;
    const currentDay = days.find((day) =>
      day.places.some((place) => place.id === placeId),
    );
    if (!currentDay || currentDay.dayIndex === dayIndex) return;
    setMoveError(false);
    const position =
      days.find((day) => day.dayIndex === dayIndex)?.places.length ?? 0;
    if (!(await places.moveTo(placeId, dayIndex, position))) setMoveError(true);
  }

  async function moveToPosition(
    placeId: number,
    dayIndex: number,
    requestedPosition: number,
  ) {
    if (busy || !editable) return;
    const currentDay = days.find((day) =>
      day.places.some((place) => place.id === placeId),
    );
    if (!currentDay) return;
    const currentPosition = [...currentDay.places]
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
      .findIndex((place) => place.id === placeId);
    const position =
      currentDay.dayIndex === dayIndex && currentPosition < requestedPosition
        ? requestedPosition - 1
        : requestedPosition;
    if (currentDay.dayIndex === dayIndex && currentPosition === position)
      return;
    setMoveError(false);
    if (!(await places.moveTo(placeId, dayIndex, position))) setMoveError(true);
  }

  async function addOnMap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !editable || occupiedDestinationIds.has(destinationId)) return;
    setMoveError(false);
    if (!(await places.add(destinationId, addDayIndex))) setMoveError(true);
  }

  async function addCandidateOnMap(candidateId: string) {
    if (busy || !editable) return;
    setMoveError(false);
    if (!(await places.add(candidateId, addDayIndex))) setMoveError(true);
  }

  async function removeOnMap() {
    if (busy || !editable || selectedPlaceId === null) return;
    setMoveError(false);
    if (await places.remove(selectedPlaceId)) onSelect(null);
    else setMoveError(true);
  }

  const mapControls =
    editable && !failed ? (
      <form
        className="trip-map-controls"
        onSubmit={(event) => void addOnMap(event)}
      >
        <label>
          {t("tripMapPickPlace")}
          <select
            value={destinationId}
            disabled={busy}
            onChange={(event) => setDestinationId(event.target.value)}
          >
            {DESTINATION_SAMPLES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name[language]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("tripMapPickDay")}
          <select
            value={addDayIndex}
            disabled={busy}
            onChange={(event) => setAddDayIndex(Number(event.target.value))}
          >
            {targetDays.map((dayIndex) => (
              <option key={dayIndex} value={dayIndex}>
                {t("tripDayLabel", { n: dayIndex + 1 })}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={busy || occupiedDestinationIds.has(destinationId)}
        >
          {t("tripMapAdd")}
        </button>
        <button
          type="button"
          disabled={busy || selectedPlaceId === null}
          onClick={() => void removeOnMap()}
        >
          {t("tripMapRemove")}
        </button>
        {canEditMap &&
          occupiedDestinationIds.size < DESTINATION_SAMPLES.length && (
            <span className="trip-map-candidate-hint">
              {t("tripMapCandidateHint")}
            </span>
          )}
      </form>
    ) : null;

  const dayTargets =
    editable && !failed ? (
      <div
        className="trip-map-day-targets"
        role="group"
        aria-label={t("tripMapMoveDay")}
      >
        {targetDays.map((dayIndex) => (
          <button
            key={dayIndex}
            type="button"
            data-trip-map-day={dayIndex}
            disabled={busy || selectedPlaceId === null}
            onClick={() =>
              selectedPlaceId !== null &&
              void moveToDay(selectedPlaceId, dayIndex)
            }
            aria-label={t("tripMapMoveToDay", { n: dayIndex + 1 })}
          >
            {t("tripDayLabel", { n: dayIndex + 1 })}
          </button>
        ))}
      </div>
    ) : null;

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
        let km: number | null = null;
        for (let index = 1; index < rows.length; index += 1) {
          const from = rows[index - 1].coords;
          const to = rows[index].coords;
          if (from && to) km = (km ?? 0) + distanceKm(from, to);
        }
        return { dayIndex: day.dayIndex, rows, km };
      })
      .filter((day) => day.rows.length > 0)
      .sort((a, b) => a.dayIndex - b.dayIndex);
  }, [days, language]);

  const routingLegs = useMemo<RoutingLeg[]>(() => {
    const legs: RoutingLeg[] = [];
    for (const day of routeDays) {
      for (let index = 1; index < day.rows.length; index += 1) {
        const from = day.rows[index - 1];
        const to = day.rows[index];
        if (!from.coords || !to.coords) continue;
        const leg = createTripRouteLeg(
          day.dayIndex,
          { placeId: from.placeId, coords: from.coords },
          { placeId: to.placeId, coords: to.coords },
          legModes,
        );
        const mode = routingModeByLegMode[leg.mode];
        legs.push({
          cacheKey: `${trip.id}:${leg.id}:${mode}:${from.coords.lat}:${from.coords.lng}:${to.coords.lat}:${to.coords.lng}`,
          legId: leg.id,
          dayIndex: day.dayIndex,
          mode,
          uiMode: leg.mode,
          stops: [from.coords, to.coords],
        });
      }
    }
    return legs;
  }, [legModes, routeDays, trip.id]);

  useEffect(() => {
    const controller = new AbortController();
    for (const leg of routingLegs) {
      if (leg.mode === "transit" || routeCacheRef.current.has(leg.cacheKey))
        continue;
      void requestRouteLeg(
        { dayIndex: leg.dayIndex, mode: leg.mode, stops: leg.stops },
        controller.signal,
      )
        .then((result) => {
          if (controller.signal.aborted) return;
          routeCacheRef.current.set(leg.cacheKey, result);
          setRouteResults((previous) => ({
            ...previous,
            [leg.cacheKey]: result,
          }));
        })
        .catch(() => {
          // Estimates and the curved preview remain available on failure.
        });
    }
    return () => controller.abort();
  }, [routingLegs]);

  const mapRoutes = useMemo<TripMapRoute[]>(
    () =>
      routingLegs.map((leg) => ({
        dayIndex: leg.dayIndex,
        legId: leg.legId,
        mode: leg.uiMode,
        coordinates: routeResults[leg.cacheKey]?.positions ?? [],
      })),
    [routingLegs, routeResults],
  );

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

  const mapCandidates = useMemo<TripMapCandidate[]>(
    () =>
      DESTINATION_SAMPLES.filter(
        (sample) => !occupiedDestinationIds.has(sample.id),
      ).map((sample) => ({
        destinationId: sample.id,
        label: sample.name[language],
        lat: sample.coords.lat,
        lng: sample.coords.lng,
      })),
    [language, occupiedDestinationIds],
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
              candidates={canEditMap ? mapCandidates : []}
              selectedPlaceId={null}
              onSelect={() => undefined}
              onAddCandidate={(destinationId) =>
                void addCandidateOnMap(destinationId)
              }
              editable={editable}
              label={t("tripMapLabel")}
              enterFullscreenLabel={t("tripMapEnterFullscreen")}
              exitFullscreenLabel={t("tripMapExitFullscreen")}
            />
          </Suspense>
          {dayTargets}
          {mapControls}
          {moveError && (
            <p className="trip-map-error" role="alert">
              {t("tripMapMoveFailed")}
            </p>
          )}
          <div className="trip-places-overlay">
            <MapPin size={28} weight="duotone" aria-hidden="true" />
            <p>
              {failed ? t("tripPlacesLoadFailed") : t("tripPlacesPlaceholder")}
            </p>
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
              routes={mapRoutes}
              candidates={canEditMap ? mapCandidates : []}
              selectedPlaceId={selectedPlaceId}
              onSelect={onSelect}
              onAddCandidate={(destinationId) =>
                void addCandidateOnMap(destinationId)
              }
              editable={editable}
              onDropDay={(placeId, dayIndex) =>
                void moveToDay(placeId, dayIndex)
              }
              onDropPosition={(placeId, dayIndex, position) =>
                void moveToPosition(placeId, dayIndex, position)
              }
              label={t("tripMapLabel")}
              enterFullscreenLabel={t("tripMapEnterFullscreen")}
              exitFullscreenLabel={t("tripMapExitFullscreen")}
            />
          </Suspense>
          {dayTargets}
          {mapControls}
          {moveError && (
            <p className="trip-map-error" role="alert">
              {t("tripMapMoveFailed")}
            </p>
          )}
        </div>
      ) : (
        <div className="trip-places-placeholder">
          <MapPin size={32} weight="duotone" aria-hidden="true" />
          <p>{t("tripPlacesNoCoords")}</p>
        </div>
      )}
      <div className="trip-route-panel">
        <p className="trip-route-heading">{t("tripRouteHeading")}</p>
        {routeDays.some((day) =>
          day.rows.some(
            (row, index) => row.coords && day.rows[index + 1]?.coords,
          ),
        ) && <TripRouteModeLegend />}
        <ul className="trip-route">
          {routeDays.map((day) => (
            <li key={day.dayIndex} className="trip-route-day">
              <p className="trip-route-day-head">
                <span
                  className="trip-route-swatch"
                  style={
                    {
                      "--pin-color": tripDayColor(day.dayIndex),
                    } as CSSProperties
                  }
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
                {day.rows.map((row, index) => {
                  const next = day.rows[index + 1];
                  const leg =
                    row.coords && next?.coords
                      ? createTripRouteLeg(
                          day.dayIndex,
                          { placeId: row.placeId, coords: row.coords },
                          { placeId: next.placeId, coords: next.coords },
                          legModes,
                        )
                      : null;
                  return (
                    <Fragment key={row.placeId}>
                      <li>
                        <button
                          type="button"
                          data-trip-map-day={day.dayIndex}
                          data-trip-map-position={row.order - 1}
                          className={`trip-route-row${row.placeId === selectedPlaceId ? " is-selected" : ""}`}
                          aria-pressed={row.placeId === selectedPlaceId}
                          onClick={() => onSelect(row.placeId)}
                        >
                          <span
                            className="trip-route-number"
                            style={
                              {
                                "--pin-color": tripDayColor(day.dayIndex),
                              } as CSSProperties
                            }
                          >
                            {row.order}
                          </span>
                          <span className="trip-route-text">
                            <strong>{row.name}</strong>
                            {row.district ? (
                              <small>{row.district}</small>
                            ) : null}
                          </span>
                          {row.coords ? null : (
                            <span className="trip-route-flag">
                              {t("tripPlaceNoCoords")}
                            </span>
                          )}
                        </button>
                      </li>
                      {leg && next && (
                        <TripRouteLeg
                          leg={leg}
                          resolved={
                            routeResults[
                              routingLegs.find((item) => item.legId === leg.id)
                                ?.cacheKey ?? ""
                            ]
                          }
                          from={row.name}
                          to={next.name}
                          color={tripDayColor(day.dayIndex)}
                          onModeChange={(mode) => changeLegMode(leg.id, mode)}
                        />
                      )}
                    </Fragment>
                  );
                })}
                {editable && !failed ? (
                  <li
                    className="trip-route-drop-zone"
                    data-trip-map-day={day.dayIndex}
                    data-trip-map-position={day.rows.length}
                    aria-hidden="true"
                  />
                ) : null}
              </ul>
            </li>
          ))}
        </ul>
        <p className="trip-map-hint">{t("tripMapHint")}</p>
      </div>
    </div>
  );
}
