import * as L from "leaflet";
import geography from "../data/map/fuzhou-coast.json";
import plates from "../data/map/atlas-plates.json";
import names from "../data/map/atlas-labels.json";

export function installAtlas(map: L.Map, stops: L.LatLngTuple[], en: boolean) {
  const underlay = map.createPane("overviewBase");
  underlay.style.zIndex = "175";
  underlay.style.pointerEvents = "none";
  const art = map.createPane("overviewArt");
  art.style.zIndex = "185";
  art.style.pointerEvents = "none";
  const labelPane = map.createPane("overviewLabels");
  labelPane.style.zIndex = "410";
  labelPane.style.pointerEvents = "none";
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution(
    '<a href="/trip-atlas/credits.html" target="_blank" rel="noopener">© OpenStreetMap · Mapzen</a>',
  );
  L.geoJSON(geography as GeoJSON.GeoJsonObject, {
    pane: "overviewBase",
    interactive: false,
    style: (feature) => ({
      className: "rm23-geo-" + feature?.properties?.kind,
      weight: 1,
      fillOpacity: 1,
    }),
  }).addTo(map);
  const imagery = plates.map((p, index) => {
    const bounds = L.latLngBounds(p.bounds as L.LatLngTuple[]);
    return {
      ...p,
      bounds,
      layer: L.imageOverlay("", bounds, {
        pane: "overviewArt",
        zIndex: index + 1,
        interactive: false,
      }),
    };
  });
  const labels = L.layerGroup().addTo(map);
  let streets = false;
  let attached = true;
  function paint() {
    if (!attached) return;
    const frame = map.getBounds();
    const zoom = map.getZoom();
    const mode =
      document.documentElement.dataset.theme === "dark" ? "night" : "day";
    for (const plate of imagery) {
      if (zoom >= plate.minZoom && frame.intersects(plate.bounds)) {
        const url = "/trip-atlas/" + plate.id + "-" + mode + ".webp";
        if (plate.layer.getElement()?.getAttribute("src") !== url)
          plate.layer.setUrl(url);
        if (!map.hasLayer(plate.layer)) plate.layer.addTo(map);
      } else if (map.hasLayer(plate.layer)) plate.layer.remove();
    }
    labels.clearLayers();
    if (streets) return;
    const occupied = stops.map((stop) => {
      const p = map.latLngToContainerPoint(stop);
      return L.bounds(p.subtract([50, 55]), p.add([50, 7]));
    });
    const used = new Set<string>();
    for (const name of names) {
      if (name.p > (zoom >= 12 ? 5 : zoom >= 10 ? 3 : 1)) continue;
      const point = L.latLng(name.lat, name.lng);
      const text = en ? name.en : name.zh;
      if (!frame.contains(point) || used.has(text)) continue;
      const px = map.latLngToContainerPoint(point);
      const w = Math.max(
        26,
        Array.from(text).reduce(
          (sum, c) => sum + (c.charCodeAt(0) > 255 ? 12 : 7),
          0,
        ),
      );
      const size = map.getSize();
      if (
        px.x < w / 2 + 6 ||
        px.x > size.x - w / 2 - 6 ||
        px.y < 18 ||
        px.y > size.y - 20
      )
        continue;
      const box = L.bounds(
        px.subtract([w / 2 + 17, 17]),
        px.add([w / 2 + 17, 17]),
      );
      if (occupied.some((old) => old.intersects(box))) continue;
      const node = document.createElement("span");
      node.textContent = text;
      L.marker(point, {
        interactive: false,
        keyboard: false,
        pane: "overviewLabels",
        icon: L.divIcon({
          className: "rm23-map-name rank-" + name.p,
          html: node,
          iconSize: [w + 4, 18],
          iconAnchor: [w / 2 + 2, 9],
        }),
      }).addTo(labels);
      occupied.push(box);
      used.add(text);
    }
  }
  const theme = new MutationObserver(paint);
  theme.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  map.on("moveend resize", paint);
  paint();
  return {
    streetMode(on: boolean) {
      streets = on;
      paint();
    },
    destroy() {
      attached = false;
      theme.disconnect();
      map.off("moveend resize", paint);
    },
  };
}
