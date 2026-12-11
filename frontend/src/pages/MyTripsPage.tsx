import { useEffect, useState } from "react";
import { Plus } from "@phosphor-icons/react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { socialApi } from "../api/social";
import { TripShowcase } from "../components/TripShowcase";
import { useAuthStore } from "../store/authStore";
import type { Trip } from "../types";
import "../trips.css";


export function MyTripsPage() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const [params] = useSearchParams();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void socialApi.myTrips()
      .then((result) => {
        if (!active) return;
        setTrips(result);
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : t("loadFailed"));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, user?.id]);
  const createdId = params.get("created");
  return (
    <main className="page-shell trip-page">
      <header className="trip-page-heading">
        <div>
          <p className="trip-eyebrow">{t("personalSpace")}</p>
          <h1>{t("myTrips")}</h1>
        </div>
        <Link className="button button-primary" to="/trips/new">
          <Plus size={17} />
          {t("createTrip")}
        </Link>
      </header>
      {createdId && (
        <p className="trip-success" role="status">
          {i18n.language.startsWith("en") ? "Trip created" : "行程已创建"} · ID {createdId}
        </p>
      )}
      {error && (
        <p className="trip-form-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="trip-state">{t("loading")}</p>
      ) : error ? null : trips.length === 0 ? (
        <section className="trip-empty-state">
          <h2>{t("emptyTrips")}</h2>
          <Link className="button button-primary" to="/trips/new">
            <Plus size={17} />
            {t("createTrip")}
          </Link>
        </section>
      ) : (
        <section className="trip-showcase-list" aria-label={t("myTrips")}>
          {trips.map((trip) => (
            <TripShowcase key={trip.id} trip={trip} />
          ))}
        </section>
      )}
    </main>
  );
}
