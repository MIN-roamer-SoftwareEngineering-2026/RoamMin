import {
  Fragment,
  lazy,
  Suspense,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { FloppyDisk, MapTrifold, Sparkle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { aiApi, aiErrorKey } from "../../api/ai";
import { socialApi } from "../../api/social";
import { formatDistance } from "../../data/distance";
import { seedTripPlaces } from "../../hooks/useTripPlaces";
import { legModeLabels, useTripRoute } from "../../hooks/useTripRoute";
import type { RoutePlan, TripPlaceDay } from "../../types";
import { tripDayColor } from "../trip-map-palette";
import { tripRouteLegId } from "../trip-route-legs";
import "../../trips.css";

const TripMap = lazy(() =>
  import("../TripMap").then((module) => ({ default: module.TripMap })),
);

// The preview is not a saved trip: it routes under trip id 0 and gives each
// stop a negative place id so it can never collide with a real one.
const PREVIEW_TRIP_ID = 0;

function previewDays(plan: RoutePlan | null): TripPlaceDay[] {
  if (!plan) return [];
  return plan.dailyPlan.map((day, dayIndex) => ({
    dayIndex,
    places: day.stops.map((stop, sortOrder) => ({
      id: -(dayIndex * 10 + sortOrder + 1),
      destinationId: stop.destinationId,
      dayIndex,
      sortOrder,
    })),
  }));
}

export function RoutePlanner() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const language = i18n.language === "en" ? "en" : "zh";
  const [days, setDays] = useState("2");
  const [preferences, setPreferences] = useState("");
  const [requirements, setRequirements] = useState("");
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);
  const submitting = useRef(false);

  const planDays = useMemo(() => previewDays(plan), [plan]);
  const { routeDays, legSummaries, mapRoutes, mapDays, dayTotals } =
    useTripRoute(PREVIEW_TRIP_ID, planDays);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const interests = preferences
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (interests.length > 6 || interests.some((item) => item.length > 80)) {
      setError("aiPreferencesHint");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    setFailed(false);
    try {
      const result = await aiApi.planTrip({
        days: Number(days),
        preferences: interests,
        requirements: requirements.trim() || undefined,
        language,
      });
      setPlan(result);
      setSelectedPlaceId(null);
    } catch (reason) {
      setError(aiErrorKey(reason));
      setFailed(true);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function save() {
    if (!plan || saving) return;
    setSaving(true);
    setError("");
    let tripId: number | null = null;
    try {
      const trip = await socialApi.createTrip({
        title: t("aiRouteTripTitle", { days: plan.days }),
        destination: t("aiRouteDestination"),
        startDate: null,
        endDate: null,
      });
      tripId = trip.id;
      await seedTripPlaces(
        trip.id,
        plan.dailyPlan.map((day) => day.stops.map((stop) => stop.destinationId)),
      );
      navigate(`/trips/${trip.id}`);
    } catch {
      // A trip that was created but only partly filled is still worth opening.
      if (tripId !== null) navigate(`/trips/${tripId}`);
      else setError("aiRouteSaveFailed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ai-itinerary">
      <section className="ai-card ai-input-card" aria-labelledby="ai-route-details">
        <h2 id="ai-route-details">{t("aiRouteDetails")}</h2>
        <p className="ai-route-scope">{t("aiRouteScope")}</p>
        <form onSubmit={generate} className="ai-form">
          <fieldset disabled={busy || saving} className="ai-fields">
            <label>
              {t("aiDays")}
              <input
                type="number"
                required
                min={1}
                max={5}
                step={1}
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </label>
            <label>
              {t("aiPreferences")}
              <input
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder={t("aiPreferencesPlaceholder")}
                aria-describedby="ai-route-interests-hint"
                maxLength={500}
              />
              <small id="ai-route-interests-hint">{t("aiPreferencesHint")}</small>
            </label>
            <label>
              {t("aiRequirements")}
              <textarea
                rows={3}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder={t("aiRouteRequirementsPlaceholder")}
                maxLength={600}
              />
            </label>
          </fieldset>
          {error && (
            <p className="ai-error" role="alert">
              {t(error)}
            </p>
          )}
          <button
            type="submit"
            className="button button-primary ai-action"
            disabled={busy || saving}
          >
            <Sparkle
              className={busy ? "ai-thinking-icon" : undefined}
              size={17}
              aria-hidden="true"
            />
            {t(busy ? "aiRoutePlanning" : failed ? "aiRetry" : "aiRoutePlan")}
          </button>
        </form>
      </section>
      <section
        className="ai-card ai-result-card"
        aria-labelledby="ai-route-heading"
        aria-busy={busy}
      >
        <div className="ai-route-head">
          <h2 id="ai-route-heading">{t("aiRouteDraft")}</h2>
          {plan && !busy ? (
            <button
              type="button"
              className="button button-primary"
              onClick={() => void save()}
              disabled={saving}
            >
              <FloppyDisk size={17} aria-hidden="true" />
              {t(saving ? "aiRouteSaving" : "aiRouteSave")}
            </button>
          ) : null}
        </div>
        {busy ? (
          <div className="ai-thinking">
            <Sparkle className="ai-thinking-icon" size={20} aria-hidden="true" />
            <div>
              <strong>{t("aiRoutePlanning")}</strong>
              <p className="ai-thinking-hint">{t("aiRouteThinking")}</p>
            </div>
          </div>
        ) : !plan ? (
          <div className="ai-empty">
            <MapTrifold size={42} weight="duotone" aria-hidden="true" />
            <p>{t("aiRouteEmpty")}</p>
          </div>
        ) : (
          <div className="ai-route-result">
            <ol className="ai-route-days">
              {routeDays.map((day) => {
                const source = plan.dailyPlan[day.dayIndex];
                const totals = dayTotals(day.dayIndex);
                return (
                  <li
                    key={day.dayIndex}
                    style={{ "--pin-color": tripDayColor(day.dayIndex) } as CSSProperties}
                  >
                    <h3>
                      <span className="ai-route-badge">
                        {t("tripDayShort", { n: day.dayIndex + 1 })}
                      </span>
                      {source?.title}
                      {totals ? (
                        <small>
                          {t("tripDayTotals", {
                            km: formatDistance(totals.km),
                            minutes: totals.minutes,
                          })}
                        </small>
                      ) : null}
                    </h3>
                    <ol className="ai-route-stops">
                      {day.rows.map((row, index) => {
                        const next = day.rows[index + 1];
                        const summary = next
                          ? legSummaries.get(
                              tripRouteLegId(day.dayIndex, row.placeId, next.placeId),
                            )
                          : undefined;
                        return (
                          <Fragment key={row.placeId}>
                            <li>
                              <button
                                type="button"
                                className="ai-route-stop"
                                aria-pressed={row.placeId === selectedPlaceId}
                                onClick={() =>
                                  setSelectedPlaceId(
                                    row.placeId === selectedPlaceId ? null : row.placeId,
                                  )
                                }
                              >
                                <span className="ai-route-number">{row.order}</span>
                                <span>
                                  <strong>{row.name}</strong>
                                  <small>{source?.stops[index]?.reason}</small>
                                </span>
                              </button>
                            </li>
                            {summary ? (
                              <li className="ai-route-leg" aria-hidden="true">
                                {t("tripMapLegCaption", {
                                  mode: summary.resolved?.rides.length
                                    ? summary.resolved.rides.map((ride) => ride.line).join(" → ")
                                    : t(legModeLabels[summary.leg.uiMode]),
                                  km: formatDistance(summary.km),
                                  minutes: summary.minutes,
                                })}
                              </li>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </ol>
                  </li>
                );
              })}
            </ol>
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
                selectedPlaceId={selectedPlaceId}
                onSelect={(placeId) => setSelectedPlaceId(placeId)}
                label={t("tripMapLabel")}
                enterFullscreenLabel={t("tripMapEnterFullscreen")}
                exitFullscreenLabel={t("tripMapExitFullscreen")}
              />
            </Suspense>
            {plan.suggestions.length > 0 && (
              <div className="ai-suggestions">
                <h3>{t("aiSuggestions")}</h3>
                <ul>
                  {plan.suggestions.map((tip, index) => (
                    <li key={index}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="ai-disclosure">{t("aiRouteDisclosure")}</p>
          </div>
        )}
      </section>
      <span className="ai-sr-only" role="status">
        {busy ? t("aiRoutePlanning") : plan && !error ? t("aiRouteReady") : ""}
      </span>
    </div>
  );
}
