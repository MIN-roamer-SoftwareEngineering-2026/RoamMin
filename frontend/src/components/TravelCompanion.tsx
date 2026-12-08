import { useFieldCopy } from "../field-guide/copy";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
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
  phase: "dragging" | "falling" | "landing" | "dizzy";
  left: number;
  top: number;
  width: number;
  height: number;
  homeTop: number;
  tilt: number;
  stretch: number;
  spin: number;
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
  const floating = useRef<HTMLImageElement>(null);
  const session = useRef<DragSession | null>(null);
  const frame = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const [drag, setDrag] = useState<DragVisual | null>(null);
  const [rest, setRest] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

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
    const img = sprite.current ?? floating.current;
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

  function finishDrag(spot?: {
    left: number;
    top: number;
    width: number;
    height: number;
  }) {
    session.current = null;
    setDrag(null);
    if (spot) setRest(spot);
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  }

  function startFall(current: DragSession) {
    const floor = window.innerHeight - current.height - 8;
    const maxX = Math.max(8, window.innerWidth - current.width - 8);
    let left = clampX(current.left, current.width);
    let top = current.top;
    let vx = Math.max(-1800, Math.min(1800, current.vx));
    let vy = Math.min(Math.max(current.vy, MIN_LAUNCH), 2400);
    let spin = Math.max(-18, Math.min(18, vx * 0.02));
    let last = performance.now();
    const startedAt = last;
    let settled = false;
    setDrag((prev) =>
      prev ? { ...prev, phase: "falling", spin } : prev,
    );
    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
      last = now;
      vy += GRAVITY * dt;
      vy *= AIR_DRAG;
      left += vx * dt;
      top += vy * dt;
      spin = Math.max(-22, Math.min(22, spin * 0.985 + vx * 0.0015));
      if (left <= 8) {
        left = 8;
        vx = Math.abs(vx) * 0.55;
      }
      if (left >= maxX) {
        left = maxX;
        vx = -Math.abs(vx) * 0.55;
      }
      if (top <= -current.height) {
        top = -current.height;
        vy = Math.abs(vy) * 0.35;
      }
      if (top >= floor) {
        top = floor;
        if (Math.abs(vy) > 260) {
          vy = -Math.abs(vy) * 0.5;
          vx *= 0.72;
          spin = Math.max(-22, Math.min(22, spin + Math.sign(vx || 1) * 3));
        } else {
          vy = 0;
          vx *= 0.8;
        }
        if (Math.abs(vy) < 18 && Math.abs(vx) < 24) {
          if (!settled) {
            settled = true;
            setDrag((prev) =>
              prev
                ? { ...prev, phase: "dizzy", top: floor, left, spin: 0 }
                : prev,
            );
            window.setTimeout(
              () =>
                finishDrag({
                  left,
                  top: floor,
                  width: current.width,
                  height: current.height,
                }),
              1000,
            );
          }
          return;
        }
      }
      if (now - startedAt > 6000) {
        finishDrag({
          left,
          top,
          width: current.width,
          height: current.height,
        });
        return;
      }
      setDrag((prev) =>
        prev
          ? {
              ...prev,
              phase: top >= floor - 1 ? "landing" : "falling",
              left,
              top,
              spin,
              stretch: Math.min(1.14, 1 + Math.abs(vy) / 9000),
            }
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
      spin: 0,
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
        data-state={drag ? drag.phase : rest ? "parked" : "idle"}
        style={{
          visibility: drag || rest ? "hidden" : "visible",
        }}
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
        />
      </button>
      {createPortal(
        <>
          {rest && (
            <button
              type="button"
              className="travel-companion travel-companion--standing travel-companion--floating"
              aria-label={copy("和小旅伴打招呼")}
              data-state={drag ? drag.phase : "parked"}
              style={{
                left: rest.left,
                top: rest.top,
                width: rest.width,
                height: rest.height,
                opacity: drag ? 0 : 1,
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={() => {
                if (suppressClick.current) return;
                greet();
              }}
            >
              <img ref={floating} src={buddy} alt="" draggable={false} />
            </button>
          )}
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
                      : drag.phase === "dizzy"
                        ? 0
                        : drag.spin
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
        </>,
        document.body,
      )}
    </>
  );
}
