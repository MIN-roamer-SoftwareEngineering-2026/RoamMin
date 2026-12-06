import { useFieldCopy } from "../field-guide/copy";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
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

const GRAVITY = 2600; // px/s²
const AIR_DRAG = 0.995;
const MIN_LAUNCH = 160; // px/s, keeps a short drop visible

type DragVisual = {
  phase: "dragging" | "falling" | "landing";
  left: number;
  top: number;
  width: number;
  height: number;
  homeTop: number;
  tilt: number;
  stretch: number;
};

type DragSession = {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastT: number;
  vx: number;
  vy: number;
  moved: boolean;
  width: number;
  height: number;
  homeTop: number;
  homeLeft: number;
  left: number;
  top: number;
  released: boolean;
};

export function TravelCompanion(props: CompanionProps) {
  const copy = useFieldCopy();
  const visible = useSyncExternalStore(subscribe, isVisible);
  const sprite = useRef<HTMLImageElement>(null);
  const session = useRef<DragSession | null>(null);
  const frame = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<DragVisual | null>(null);

  useEffect(() => {
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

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

  function clampX(left: number, width: number) {
    return Math.min(Math.max(8, left), Math.max(8, window.innerWidth - width - 8));
  }

  function finishDrag() {
    session.current = null;
    setDrag(null);
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }

  function startFall(current: DragSession) {
    const homeTop = current.homeTop;
    if (current.top >= homeTop - 2) {
      finishDrag();
      return;
    }
    let top = current.top;
    let left = current.left;
    let vy = Math.min(Math.max(current.vy, MIN_LAUNCH), 2600);
    let vx = current.vx * 0.25;
    let last = performance.now();
    setDrag((prev) =>
      prev ? { ...prev, phase: "falling", stretch: 1 + vy / 12000 } : prev,
    );
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      vy += GRAVITY * dt;
      vy *= AIR_DRAG;
      top += vy * dt;
      left = clampX(left + vx * dt, current.width);
      vx *= 0.96;
      if (top >= homeTop) {
        const impact = Math.min(1, vy / 1800);
        setDrag((prev) =>
          prev
            ? { ...prev, phase: "landing", top: homeTop, left, stretch: impact }
            : prev,
        );
        window.setTimeout(finishDrag, 260);
        return;
      }
      setDrag((prev) =>
        prev
          ? { ...prev, top, left, stretch: Math.min(1.14, 1 + vy / 9000) }
          : prev,
      );
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.setPointerCapture(event.pointerId);
    session.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
      width: rect.width,
      height: rect.height,
      homeTop: rect.top,
      homeLeft: rect.left,
      left: rect.left,
      top: rect.top,
      released: false,
    };
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = session.current;
    if (!current || current.released) return;
    const now = performance.now();
    const dt = Math.max(1, now - current.lastT);
    current.vx = ((event.clientX - current.lastX) / dt) * 1000;
    current.vy = ((event.clientY - current.lastY) / dt) * 1000;
    current.lastX = event.clientX;
    current.lastY = event.clientY;
    current.lastT = now;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) current.moved = true;
    current.left = clampX(current.homeLeft + dx, current.width);
    current.top = Math.max(-current.height, current.homeTop + dy);
    setDrag({
      phase: "dragging",
      left: current.left,
      top: current.top,
      width: current.width,
      height: current.height,
      homeTop: current.homeTop,
      tilt: Math.max(-14, Math.min(14, dx * 0.06)),
      stretch: 1,
    });
  }

  function onPointerUp() {
    const current = session.current;
    if (!current || current.released) return;
    current.released = true;
    if (!current.moved) {
      session.current = null;
      setDrag(null);
      greet();
      return;
    }
    suppressClick.current = true;
    startFall(current);
  }

  return (
    <>
      <button
        type="button"
        className="travel-companion travel-companion--standing"
        aria-label={copy("和小旅伴打招呼")}
        data-state={drag ? drag.phase : "idle"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => {
          if (suppressClick.current) return;
          greet();
        }}
      >
        <img
          ref={sprite}
          src={buddy}
          alt=""
          draggable={false}
          style={{ visibility: drag ? "hidden" : "visible" }}
        />
      </button>
      {drag && (
        <span
          className={"travel-companion-drag is-" + drag.phase}
          data-testid="companion-drag"
          aria-hidden="true"
          style={{
            width: drag.width,
            height: drag.height,
            transform: [
              `translate3d(${drag.left}px, ${drag.top}px, 0)`,
              `rotate(${
                drag.phase === "dragging"
                  ? drag.tilt
                  : drag.phase === "falling"
                    ? drag.tilt * 1.6
                    : 0
              }deg)`,
              `scale(${drag.phase === "landing" ? 1.12 : 1 / Math.sqrt(drag.stretch)}, ${
                drag.phase === "landing" ? 0.82 : drag.stretch
              })`,
            ].join(" "),
          }}
        >
          <img src={buddy} alt="" draggable={false} />
        </span>
      )}
    </>
  );
}
