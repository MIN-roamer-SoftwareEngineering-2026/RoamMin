import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  MapPin,
  ArrowUpRight,
  CornersOut,
  Mountains,
  MapTrifold,
} from "@phosphor-icons/react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { installAtlas } from "./overview-atlas";
import { useTripDestinations, type Pin } from "../hooks/useTripDestinations";
import { DESTINATION_SAMPLES } from "../data/destinations";
import type { Trip } from "../types";
import "./trip-overview.css";

const initialView: L.LatLngTuple = [25.88, 119.5];
function RegionalMap({ pins, en }: { pins: Pin[]; en: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const atlasRef = useRef<ReturnType<typeof installAtlas> | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const fitView = useRef<() => void>(() => {});
  const [detail, setDetail] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [chosen, select] = useState("");
  const active = pins.find((p) => p.place.id === chosen) ?? pins[0];
  const lang = en ? "en" : "zh";
  useEffect(() => {
    if (!host.current) return;
    const regional = pins.every(
      ({ place }) =>
        place.coords.lat >= 23.5 &&
        place.coords.lat <= 28.2 &&
        place.coords.lng >= 116.8 &&
        place.coords.lng <= 121.5,
    );
    const map = L.map(host.current, {
      scrollWheelZoom: false,
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
      minZoom: regional ? 8 : 2,
      maxBounds: regional
        ? [
            [23.5, 116.8],
            [28.2, 121.5],
          ]
        : undefined,
      maxBoundsViscosity: 1,
      zoomSnap: 0.25,
      maxZoom: 18,
    }).setView(initialView, 9);
    mapRef.current = map;
    L.control
      .zoom({
        position: "bottomright",
        zoomInTitle: en ? "Zoom in" : "放大",
        zoomOutTitle: en ? "Zoom out" : "缩小",
      })
      .addTo(map);
    L.control
      .scale({ position: "bottomleft", imperial: false, maxWidth: 78 })
      .addTo(map);
    const points: L.LatLngTuple[] = [];
    const markerById = new Map<string, L.Marker>();
    markers.current = markerById;
    for (const { place } of pins) {
      const point: L.LatLngTuple = [place.coords.lat, place.coords.lng];
      const name = place.name[en ? "en" : "zh"];
      const label = document.createElement("span");
      label.textContent = name;
      const icon = L.divIcon({
        className: "rm23-pin",
        html: '<span class="rm23-pin-drop"><i></i></span>',
        iconSize: [30, 38],
        iconAnchor: [15, 36],
        tooltipAnchor: [0, -32],
      });
      const marker = L.marker(point, {
        icon,
        title: name,
        alt: name,
        autoPanOnFocus: false,
      }).addTo(map);
      marker.getElement()?.setAttribute("aria-label", name);
      marker.bindTooltip(label, {
        permanent: true,
        direction: "top",
        className: "rm23-place-label",
        offset: [0, -3],
      });
      marker.on("click", () => select(place.id));
      markerById.set(place.id, marker);
      points.push(point);
    }
    function fit() {
      if (!points.length) map.setView(initialView, 9, { animate: false });
      else
        map.fitBounds(L.latLngBounds(points), {
          paddingTopLeft: [32, 66],
          paddingBottomRight: [32, 40],
          maxZoom: 12,
          animate: false,
        });
    }
    fitView.current = fit;
    fit();
    const atlas = installAtlas(map, points, en);
    atlasRef.current = atlas;
    const observer = new ResizeObserver(() => {
      const previous = map.getSize();
      map.invalidateSize({ pan: false });
      if (!previous.equals(map.getSize())) fit();
    });
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      atlas.destroy();
      atlasRef.current = null;
      map.remove();
      mapRef.current = null;
      markerById.clear();
    };
  }, [pins, en]);

  useEffect(() => {
    const map = mapRef.current;
    const atlas = atlasRef.current;
    if (!map || !atlas) return;
    map.setMaxZoom(detail ? 18 : 13);
    if (!detail) return;
    let live = true;
    const street = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    );
    atlas.streetMode(true);
    street.on("tileerror", () => {
      if (!live) return;
      live = false;
      setTileError(true);
      setDetail(false);
    });
    street.addTo(map);
    return () => {
      live = false;
      street.off();
      street.remove();
      atlas.streetMode(false);
    };
  }, [detail, pins, en]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    function labelPins() {
      if (!map) return;
      const occupied: L.Bounds[] = [];
      const entries = Array.from(markers.current.entries());
      entries.sort(
        ([left], [right]) =>
          Number(right === active?.place.id) -
          Number(left === active?.place.id),
      );
      for (const [id, marker] of entries) {
        const isActive = id === active?.place.id;
        marker.setZIndexOffset(isActive ? 500 : 0);
        marker.getElement()?.classList.toggle("is-selected", isActive);
        const point = map.latLngToContainerPoint(marker.getLatLng());
        const halfWidth = Math.max(
          28,
          (marker.options.title?.length ?? 4) * (en ? 3.8 : 6.5) + 10,
        );
        const labelBox = L.bounds(
          point.subtract([halfWidth, 65]),
          point.add([halfWidth, -31]),
        );
        if (!isActive && occupied.some((box) => box.intersects(labelBox))) {
          marker.closeTooltip();
        } else {
          marker.openTooltip();
          occupied.push(labelBox);
        }
      }
    }
    labelPins();
    map.on("moveend", labelPins);
    return () => {
      map.off("moveend", labelPins);
    };
  }, [active, pins, en]);
  function choose(pin: Pin) {
    select(pin.place.id);
    const map = mapRef.current;
    const marker = markers.current.get(pin.place.id);
    if (map && marker) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 12), {
        animate: false,
      });
      marker.openTooltip();
    }
  }
  const known =
    active && DESTINATION_SAMPLES.some((p) => p.id === active.place.id);
  return (
    <>
      <div className={"rm23-spread" + (active ? " has-place" : "")}>
        <div className="rm23-map-wrap">
          <div
            className="rm23-map"
            ref={host}
            aria-label={en ? "Map of trip destinations" : "行程目的地地图"}
          />
          <div className="rm23-tools">
            <div
              className="rm23-switch"
              role="group"
              aria-label={en ? "Map style" : "底图样式"}
            >
              <button
                type="button"
                aria-pressed={!detail}
                onClick={() => {
                  setTileError(false);
                  setDetail(false);
                }}
              >
                <Mountains size={15} />
                {en ? "Terrain" : "地形"}
              </button>
              <button
                type="button"
                aria-pressed={detail}
                onClick={() => {
                  setTileError(false);
                  setDetail(true);
                }}
              >
                <MapTrifold size={15} />
                {en ? "Streets" : "街道"}
              </button>
            </div>
            <button
              type="button"
              className="rm23-fit"
              onClick={() => fitView.current()}
              title={en ? "Show all places" : "显示全部地点"}
              aria-label={en ? "Show all places" : "显示全部地点"}
            >
              <CornersOut size={17} />
            </button>
          </div>
        </div>
        {active && (
          <aside
            className="rm23-card"
            aria-label={en ? "Selected destination" : "当前目的地"}
          >
            {known && (
              <div className="rm23-picture">
                <img
                  src={"/field-guide/" + active.place.id + "-tile.webp"}
                  alt=""
                />
              </div>
            )}
            <div className="rm23-card-text" aria-live="polite">
              <span className="rm23-district">
                <MapPin size={13} weight="fill" />
                {active.place.district[lang]}
              </span>
              <h3>{active.place.name[lang]}</h3>
              <div className="rm23-links">
                {active.trips.map((trip) => (
                  <Link to={"/trips/" + trip.id} key={trip.id}>
                    {trip.title}
                    <ArrowUpRight size={14} />
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
      {pins.length > 1 && (
        <div
          className="rm23-index"
          role="group"
          aria-label={en ? "Select destination" : "选择目的地"}
        >
          {pins.map((pin) => (
            <button
              type="button"
              key={pin.place.id}
              onClick={() => choose(pin)}
              aria-pressed={pin.place.id === active?.place.id}
            >
              <MapPin
                size={15}
                weight={pin.place.id === active?.place.id ? "fill" : "regular"}
              />
              {pin.place.name[lang]}
            </button>
          ))}
        </div>
      )}
      {tileError && (
        <p className="rm23-hint" role="status">
          {en
            ? "Street tiles are unavailable. Showing the offline atlas."
            : "街道底图暂时连不上，已显示离线地形图。"}
        </p>
      )}
    </>
  );
}

export default function TripOverviewMap({ trips }: { trips: Trip[] }) {
  const { i18n } = useTranslation();
  const en = i18n.language.startsWith("en");
  const { pins, unplaced, failed, retry } = useTripDestinations(trips);
  return (
    <section className="rm23-overview" aria-labelledby="rm22-map-title">
      <header>
        <h2 id="rm22-map-title">{en ? "Trip map" : "行程地图"}</h2>
        <span className="rm23-count">
          <MapPin size={14} weight="fill" />
          {en
            ? pins.length + (pins.length === 1 ? " place" : " places")
            : pins.length + " 个地点"}
        </span>
      </header>
      <RegionalMap pins={pins} en={en} />
      {failed && (
        <p className="rm23-hint" role="status">
          {en
            ? "Some stops could not be loaded."
            : "部分行程停靠点暂时无法读取。"}{" "}
          <button type="button" onClick={retry}>
            {en ? "Retry" : "重试"}
          </button>
        </p>
      )}
      {unplaced.length > 0 && (
        <p className="rm23-hint">
          {en
            ? unplaced.length + " trip(s) have no mapped location yet."
            : unplaced.length + " 条行程暂未匹配地点坐标，可在详情里添加停靠点。"}
        </p>
      )}
      {!trips.length && (
        <p className="rm23-hint">
          {en
            ? "Create a trip with a destination or add a stop to place the first pin."
            : "创建有目的地的行程，或在行程里添加停靠点，即可点亮第一枚图钉。"}
        </p>
      )}
    </section>
  );
}
