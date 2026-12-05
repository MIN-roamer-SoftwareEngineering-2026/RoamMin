import { useFieldCopy } from "../field-guide/copy";
import { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { TravelCompanion, TravelCompanionSetting } from "./TravelCompanion";
import photos from "../field-guide/gallery.json";
import { useMotion } from "../field-guide/useMotion";
import { Weather } from "../field-guide/Weather";

export function RegisterGallery({
  editing,
  initialPlace,
  withCompanion = false,
}: {
  editing: boolean;
  initialPlace?: string;
  withCompanion?: boolean;
}) {
  const copy = useFieldCopy();
  const start = Math.max(
    0,
    photos.findIndex((photo) => photo.name === (initialPlace || "三坊七巷")),
  );
  const [wanted, setWanted] = useState(start);
  const [view, setView] = useState({ current: start, previous: start });
  const [letters, setLetters] = useState(() => photos.map(() => 0));
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const touch = useRef<[number, number] | null>(null);
  const motion = useMotion();
  const running = motion && !editing && !hover && !focus;
  const currentIndex = view.current;
  const photo = photos[currentIndex];
  const letter = letters[currentIndex];
  const move = (step: number) =>
    setWanted((i) => (i + step + photos.length) % photos.length);

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = photos[wanted].image;
    void image
      .decode()
      .then(() => {
        if (active) {
          setView((old) =>
            old.current === wanted
              ? old
              : { current: wanted, previous: old.current },
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [wanted]);
  useEffect(() => {
    if (!running) return;
    const slide = window.setTimeout(() => move(1), 10000);
    return () => clearTimeout(slide);
  }, [running, wanted]);
  useEffect(() => {
    if (!motion || editing) return;
    const timer = window.setInterval(
      () =>
        setLetters((values) =>
          values.map((n, i) =>
            i === currentIndex ? (n + 1) % photo.letters.length : n,
          ),
        ),
      3900,
    );
    return () => clearInterval(timer);
  }, [currentIndex, photo, motion, editing]);
  return (
    <aside className="fg-gallery" aria-label={copy("福州景点相册")}>
      {withCompanion && (
        <div className="fg-rail">
          <TravelCompanion pose="walking" credit={null} reduced={!motion} />
        </div>
      )}
      <figure
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") setHover(true);
        }}
        onPointerLeave={() => setHover(false)}
        onFocusCapture={() => setFocus(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
        }}
        onTouchStart={(e) => {
          const p = e.touches[0];
          touch.current = [p.clientX, p.clientY];
        }}
        onTouchEnd={(e) => {
          if (touch.current) {
            const x = e.changedTouches[0].clientX - touch.current[0],
              y = e.changedTouches[0].clientY - touch.current[1];
            if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y))
              move(x < 0 ? 1 : -1);
          }
          touch.current = null;
        }}
        onTouchCancel={() => {
          touch.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            move(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      >
        <img className="fg-slide" alt="" src={photos[view.previous].image} />
        <img
          className="fg-slide fg-arrive"
          key={photo.image}
          alt={copy(photo.caption)}
          src={photo.image}
        />
        <div className="fg-plate">
          <small>{copy(photo.name === "平潭岛" ? "福建 / 平潭" : "福建 / 福州")}</small>
          <h2>{copy(photo.name)}</h2>
          <Weather island={photo.name === "平潭岛"} />
        </div>
        <button
          className="fg-edge left"
          aria-label={copy("上一处景点")}
          onClick={() => move(-1)}
        >
          <CaretLeft size={23} />
        </button>
        <button
          className="fg-edge right"
          aria-label={copy("下一处景点")}
          onClick={() => move(1)}
        >
          <CaretRight size={23} />
        </button>
        <figcaption className="fg-letter">
          <span>{copy("景点来信").replace("{place}",copy(photo.name))}</span>
          <p key={photo.name + letter}>
            {copy(photo.letters[letter % photo.letters.length])}
          </p>
        </figcaption>
        <small className="fg-credit">
          <a href={photo.source} target="_blank" rel="noreferrer">
            {photo.author}
          </a>{" "}
          ·{" "}
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
            {photo.license}
          </a>{" "}
          {copy("· 裁切")}
        </small>
      </figure>
      {withCompanion && (
        <span className="fg-pet-toggle">
          <TravelCompanionSetting compact />
        </span>
      )}
    </aside>
  );
}
