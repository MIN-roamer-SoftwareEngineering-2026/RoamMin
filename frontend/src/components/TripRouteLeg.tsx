import { Bicycle, Car, PersonSimpleWalk, Train } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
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
  drive: "tripRouteDrive",
} as const;

const modeIcons = {
  walk: PersonSimpleWalk,
  bike: Bicycle,
  transit: Train,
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
  from,
  to,
  color,
  onModeChange,
}: {
  leg: ReturnType<typeof createTripRouteLeg>;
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
        {t("tripRouteLegEstimate", {
          km: formatDistance(leg.km),
          minutes: leg.minutes,
        })}
      </span>
    </li>
  );
}
