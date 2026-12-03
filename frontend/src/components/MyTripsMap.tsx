import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Flag, MapPin } from "@phosphor-icons/react";
import * as L from "leaflet";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLeafletTripMap } from "../hooks/useLeafletTripMap";
import { useMapLongPress } from "../hooks/useMapLongPress";
import type { Trip } from "../types";
import { MapPointMenu } from "./MapPointMenu";

export default function MyTripsMap({
  trips,
  createdId,
}: {
  trips: Trip[];
  createdId: string | null;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { holderRef, mapRef } = useLeafletTripMap(true);
  const [picking, setPicking] = useState(false);
  const pickingRef = useRef(false);
  const [menuPoint, setMenuPoint] = useState<L.LatLng | null>(null);
  const [startPoint, setStartPoint] = useState<L.LatLng | null>(null);

  const changePicking = useCallback((active: boolean) => {
    pickingRef.current = active;
    setPicking(active);
  }, []);

  const closeMenu = useCallback(() => setMenuPoint(null), []);
  const handleLongPress = useCallback(
    (point: L.LatLng) => {
      changePicking(false);
      setMenuPoint(point);
    },
    [changePicking],
  );
  useMapLongPress(mapRef, handleLongPress);

  const openCreateForm = useCallback(
    (point: L.LatLng, asStart = false) => {
      const { lat, lng } = point.wrap();
      const params = new URLSearchParams({
        mapLat: lat.toFixed(6),
        mapLng: lng.toFixed(6),
      });
      if (asStart) params.set("mapStart", "1");
      navigate(`/trips/new?${params}`);
    },
    [navigate],
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !picking) return;
    function handlePick(event: L.LeafletMouseEvent) {
      openCreateForm(event.latlng);
    }
    map.on("click", handlePick);
    return () => {
      map.off("click", handlePick);
    };
  }, [mapRef, openCreateForm, picking]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layer = L.layerGroup().addTo(map);
    const bounds = L.latLngBounds([]);
    let createdLocation: L.LatLng | undefined;

    for (const trip of trips) {
      if (trip.latitude == null || trip.longitude == null) continue;
      const point = L.latLng(trip.latitude, trip.longitude);
      const marker = L.marker(point, {
        icon: L.divIcon({
          className: "my-trips-map-pin",
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
        title: trip.title,
      });
      const text = document.createElement("span");
      text.textContent = trip.title;
      marker.bindTooltip(text, { direction: "top", offset: [0, -10] });
      marker.on("click", () => {
        if (pickingRef.current) openCreateForm(point);
        else navigate(`/trips/${trip.id}`);
      });
      marker.addTo(layer);
      bounds.extend(point);
      if (String(trip.id) === createdId) createdLocation = point;
    }

    if (createdLocation) map.setView(createdLocation, 14);
    else if (bounds.isValid())
      map.fitBounds(bounds, { maxZoom: 14, padding: [40, 40] });
    return () => {
      layer.remove();
    };
  }, [createdId, mapRef, navigate, openCreateForm, trips]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !startPoint) return;
    const marker = L.marker(startPoint, {
      icon: L.divIcon({
        className: "my-trips-map-pin my-trips-start-pin",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
      interactive: false,
      keyboard: false,
    })
      .bindTooltip(t("tripMapStartPoint"), {
        permanent: true,
        direction: "top",
        offset: [0, -10],
        className: "trip-map-tooltip",
      })
      .addTo(map);
    return () => {
      marker.remove();
    };
  }, [mapRef, startPoint, t]);

  return (
    <>
      <div
        className={`trip-map my-trips-map${picking ? " is-picking" : ""}`}
        ref={holderRef}
        role="region"
        aria-label={t("myTripsMapLabel")}
      />
      {menuPoint && mapRef.current && (
        <MapPointMenu
          map={mapRef.current}
          point={menuPoint}
          onCreate={() => openCreateForm(menuPoint)}
          onSetStart={() => {
            setStartPoint(menuPoint);
            closeMenu();
          }}
          onClose={closeMenu}
        />
      )}
      {picking && (
        <Crosshair
          className="my-trips-map-crosshair"
          size={32}
          aria-hidden="true"
        />
      )}
      <div className="my-trips-map-controls" hidden={Boolean(menuPoint)}>
        {picking ? (
          <div className="my-trips-map-picker">
            <p role="status">{t("tripMapPickHint")}</p>
            <div>
              <button
                className="button button-primary"
                type="button"
                onClick={() => {
                  const map = mapRef.current;
                  if (map) openCreateForm(map.getCenter());
                }}
              >
                {t("tripMapUseCenter")}
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => changePicking(false)}
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        ) : startPoint ? (
          <div className="my-trips-map-picker">
            <p role="status">{t("tripMapStartSelected")}</p>
            <div>
              <button
                className="button button-primary"
                type="button"
                onClick={() => openCreateForm(startPoint, true)}
              >
                <Flag size={16} aria-hidden="true" />
                {t("tripMapCreateFromStart")}
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setStartPoint(null)}
              >
                {t("tripMapClearStart")}
              </button>
            </div>
          </div>
        ) : (
          <button
            className="button button-primary"
            type="button"
            onClick={() => changePicking(true)}
          >
            <MapPin size={17} aria-hidden="true" />
            {t("tripMapCreate")}
          </button>
        )}
      </div>
    </>
  );
}
