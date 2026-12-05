import { useFieldCopy } from "../field-guide/copy";
import { useRef, useSyncExternalStore } from "react";
import { CompanionRail } from "./CompanionRail";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import buddy from "../assets/companion/travel-buddy.webp";
import "./TravelCompanion.css";

const preference = "min-roamer.show-travel-companion";
let localFallback = true;
let storageFailed = false;

function isVisible() {
  if (storageFailed) return localFallback;
  try {
    return localStorage.getItem(preference) !== "off";
  } catch {
    return localFallback;
  }
}

function subscribe(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === preference || event.key === null) {
      storageFailed = false;
      update();
    }
  }
  window.addEventListener("storage", sync);
  window.addEventListener(preference, update);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(preference, update);
  };
}

export function useCompanionVisible() {
  return useSyncExternalStore(subscribe, isVisible);
}

export function TravelCompanionSetting({
  compact = false,
}: { compact?: boolean } = {}) {
  const copy = useFieldCopy();
  const visible = useSyncExternalStore(subscribe, isVisible);
  return (
    <button
      type="button"
      className={"travel-companion-setting" + (compact ? " compact" : "")}
      aria-label={copy("显示小旅伴")}
      title={visible ? copy("隐藏小旅伴") : copy("显示小旅伴")}
      aria-pressed={visible}
      onClick={() => {
        localFallback = !visible;
        try {
          localStorage.setItem(preference, visible ? "off" : "on");
          storageFailed = false;
        } catch {
          storageFailed = true;
        }
        window.dispatchEvent(new Event(preference));
      }}
    >
      {compact ? (
        visible ? (
          <Eye size={17} />
        ) : (
          <EyeSlash size={17} />
        )
      ) : (
        <>
          <span aria-hidden="true">{visible ? "✓" : "○"}</span> {copy("显示小旅伴")}
        </>
      )}
    </button>
  );
}

type CompanionProps =
  | { pose: "standing" }
  | { pose: "walking"; credit: HTMLElement | null; reduced: boolean };

export function TravelCompanion(props: CompanionProps) {
  const copy = useFieldCopy();
  const visible = useSyncExternalStore(subscribe, isVisible);
  const sprite = useRef<HTMLImageElement>(null);
  if (!visible) return null;
  if (props.pose === "walking") {
    return (
      <CompanionRail
        image={buddy}
        credit={props.credit}
        reduced={props.reduced}
      />
    );
  }

  function greet() {
    const img = sprite.current;
    if (!img || !img.animate || img.getAnimations().length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      img.animate([{ opacity: 0.75 }, { opacity: 1 }], 180);
      return;
    }
    img.animate(
      ["0deg", "-6deg", "4deg", "-2deg", "0deg"].map((angle) => ({
        transform: `rotate(${angle})`,
      })),
      { duration: 620, easing: "ease-in-out" },
    );
  }
  return (
    <button
      type="button"
      className="travel-companion travel-companion--standing"
      aria-label={copy("和小旅伴打招呼")}
      onClick={greet}
    >
      <img ref={sprite} src={buddy} alt="" draggable={false} />
    </button>
  );
}
