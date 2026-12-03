import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Flag, Plus } from "@phosphor-icons/react";
import * as L from "leaflet";
import { useTranslation } from "react-i18next";

export function MapPointMenu({
  map,
  point,
  onCreate,
  onSetStart,
  onClose,
}: {
  map: L.Map;
  point: L.LatLng;
  onCreate: () => void;
  onSetStart: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [content] = useState(() => document.createElement("div"));

  useEffect(() => {
    const popup = L.popup({
      className: "my-trips-point-popup",
      maxWidth: 230,
      autoPanPadding: [12, 12],
    })
      .setLatLng(point)
      .setContent(content)
      .openOn(map);
    popup.on("remove", onClose);
    return () => {
      popup.off("remove", onClose);
      popup.remove();
    };
  }, [content, map, onClose, point]);

  return createPortal(
    <div
      className="my-trips-point-menu"
      role="group"
      aria-label={t("tripMapPointMenu")}
    >
      <p>{t("tripMapPointMenu")}</p>
      <button
        className="button button-primary"
        type="button"
        onClick={onCreate}
      >
        <Plus size={16} aria-hidden="true" />
        {t("createTrip")}
      </button>
      <button
        className="button button-secondary"
        type="button"
        onClick={onSetStart}
      >
        <Flag size={16} aria-hidden="true" />
        {t("tripMapSetStart")}
      </button>
    </div>,
    content,
  );
}
