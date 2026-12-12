import {
  Bicycle,
  Bus,
  Car,
  PersonSimpleWalk,
  Subway,
} from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { RouteLeg } from "../api/routing";
import { formatDistance } from "../data/distance";
import {
  isTripRouteMode,
  tripRouteModes,
  type createTripRouteLeg,
  type TripRouteMode,
} from "./trip-route-legs";

const modeLabels = {
  walk: "tripRouteWalk",
  bike: "tripRouteBike",
  transit: "tripRouteTransit",
  subway: "tripRouteSubway",
  drive: "tripRouteDrive",
} as const;

const modeIcons = {
  walk: PersonSimpleWalk,
  bike: Bicycle,
  transit: Bus,
  subway: Subway,
  drive: Car,
};

export function TripRouteModeLegend() {
  const { t } = useTranslation();
  return (
    <ul
      className="trip-route-mode-legend"
      aria-label={t("tripRouteModeLegend")}
    >
      {tripRouteModes.map((mode) => {
        const Icon = modeIcons[mode];
        return (
          <li key={mode}>
            <Icon size={17} aria-hidden="true" />
            {t(modeLabels[mode])}
          </li>
        );
      })}
    </ul>
  );
}

export function TripRouteLeg({
  leg,
  resolved,
  from,
  to,
  color,
  onModeChange,
}: {
  leg: ReturnType<typeof createTripRouteLeg>;
  resolved?: RouteLeg;
  from: string;
  to: string;
  color: string;
  onModeChange: (mode: TripRouteMode) => void;
}) {
  const { t } = useTranslation();
  const Icon = modeIcons[leg.mode];

  return (
    <li
      className="trip-route-leg"
      style={{ "--pin-color": color } as CSSProperties}
    >
      <label className="trip-route-leg-picker">
        <Icon size={20} aria-hidden="true" />
        <select
          aria-label={t("tripRouteLegMode", { from, to })}
          value={leg.mode}
          onChange={(event) => {
            const value = event.target.value;
            if (isTripRouteMode(value)) onModeChange(value);
          }}
        >
          {tripRouteModes.map((mode) => (
            <option key={mode} value={mode}>
              {t(modeLabels[mode])}
            </option>
          ))}
        </select>
      </label>
      <span className="trip-route-recommendation">
        {t("tripRouteRecommended", {
          mode: t(modeLabels[leg.recommendedMode]),
        })}
      </span>
      <span className="trip-route-leg-estimate" aria-live="polite">
        {t(
          resolved?.preview
            ? "tripRouteLegRoadPreview"
            : resolved
              ? "tripRouteLegActual"
              : "tripRouteLegEstimate",
          {
            km: formatDistance(
              resolved ? resolved.distanceMeters / 1000 : leg.km,
            ),
            minutes: resolved
              ? Math.ceil(resolved.durationSeconds / 60)
              : leg.minutes,
          },
        )}
      </span>
      {resolved && resolved.rides.length > 0 ? (
        <ol className="trip-route-leg-rides">
          {resolved.rides.map((ride, index) => {
            const RideIcon = ride.kind === "subway" ? Subway : Bus;
            return (
              <li key={`${ride.line}-${index}`}>
                <RideIcon size={15} aria-hidden="true" />
                <strong>{ride.line}</strong>
                {ride.from && ride.to
                  ? t("tripRouteRide", {
                      from: ride.from,
                      to: ride.to,
                      count: ride.stops,
                    })
                  : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </li>
  );
}
