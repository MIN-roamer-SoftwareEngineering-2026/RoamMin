import { useFieldCopy } from "./copy";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link } from "react-router-dom";
import { socialApi } from "../api/social";
import { DESTINATION_SAMPLES } from "../data/destinations";
import type { Trip } from "../types";
import { landmarks, illustration } from "./landmarks";
import wildlife from "./wildlife.json";
import { MeadowFence } from "./MeadowFence";
import { planWalk, type Box } from "./meadowPaths";
import { useMotion } from "./useMotion";

const ducks = wildlife.find((animal) => animal.kind === "duck")!;
const animals = [
  ...wildlife,
  ...[29, 25].map((size, i) => ({
    ...ducks,
    size,
    route: ducks.route.map(([x, y]) => [x + 1.6 * (i + 1), y + 1.3 * (i + 1)]),
  })),
];
function Wildlife({ plots }: { plots: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  useLayoutEffect(() => {
    const layer = ref.current;
    const meadow = layer?.parentElement;
    if (!layer || !meadow) return;
    const entities = Array.from(layer.children) as HTMLElement[];
    const readScene = () => {
      const field = layer.getBoundingClientRect();
      const bounds: Box[] = Array.from(
        meadow.querySelectorAll(".fg-plot"),
        (plot) => {
          const r = plot.getBoundingClientRect();
          return {
            left: r.left - field.left,
            right: r.right - field.left,
            top: r.top - field.top,
            bottom: r.bottom - field.top,
          };
        },
      );
      return animals.map((a, i) => {
        const element = entities[i],
          sprite = element.firstElementChild as HTMLElement;
        const path = planWalk(
          a.route,
          field.width,
          field.height,
          element.getBoundingClientRect().width,
          bounds,
          a.kind === "rabbit" ? 4 : 0,
        );
        const first = path[0] ?? { x: 0, y: 0 };
        element.hidden = !path.length;
        element.style.left = first.x + "px";
        element.style.top = first.y + "px";
        element.style.zIndex = String(Math.round(first.y));
        sprite.style.backgroundPositionX = "0%";
        sprite.style.transform = "";
        return {
          element,
          sprite,
          path,
          x: first.x,
          y: first.y,
          target: path.length > 1 ? 1 : 0,
          rest: (i % 4) * 0.63,
          phase: i * 0.61,
          face: 1,
          speed: a.speed * Math.min(1, Math.max(0.55, field.width / 900)),
          kind: a.kind,
          pause: a.rest,
        };
      });
    };
    let scene = readScene(),
      raf = 0,
      last = 0;
    const sizeObserver = new ResizeObserver(() => {
      scene = readScene();
      last = 0;
    });
    sizeObserver.observe(layer);
    for (const plot of meadow.querySelectorAll(".fg-plot"))
      sizeObserver.observe(plot);
    function frame(ms: number) {
      if (!last || ms - last >= 70) {
        const dt = last ? Math.min(0.15, (ms - last) / 1000) : 0;
        last = ms;
        for (const s of scene) {
          if (s.path.length < 2) continue;
          const goal = s.path[s.target],
            dx = goal.x - s.x,
            dy = goal.y - s.y;
          const distance = Math.hypot(dx, dy),
            stride = dt * s.speed;
          const resting = s.rest > 0;
          if (resting) s.rest -= dt;
          else if (distance <= stride + 0.2) {
            s.x = goal.x;
            s.y = goal.y;
            s.target = (s.target + 1) % s.path.length;
            s.rest = goal.pause ? s.pause : 0;
          } else {
            s.x += (dx * stride) / distance;
            s.y += (dy * stride) / distance;
            if (Math.abs(dx) > 1) s.face = dx > 0 ? 1 : -1;
          }
          s.phase += dt * (resting ? 0.5 : s.kind === "dog" ? 3 : 2);
          const pose = (resting ? 2 : 0) + (Math.floor(s.phase) % 2);
          s.element.style.left = s.x + "px";
          s.element.style.top = s.y + "px";
          s.element.style.zIndex = String(Math.round(s.y));
          s.sprite.style.backgroundPositionX = (pose * 100) / 3 + "%";
          const hop =
            !resting && s.kind === "rabbit"
              ? -Math.abs(Math.sin(s.phase * Math.PI)) * 4
              : 0;
          s.sprite.style.transform =
            "scaleX(" + s.face + ") translateY(" + hop + "px)";
        }
      }
      raf = requestAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (motion && entry.isIntersecting) raf = requestAnimationFrame(frame);
    });
    observer.observe(layer);
    return () => {
      sizeObserver.disconnect();
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [motion, plots]);
  return (
    <div className="fg-wildlife" ref={ref} aria-hidden="true">
      {animals.map((a, i) => (
        <div
          key={i}
          data-animal={a.kind}
          style={{
            left: a.route[0][0] + "%",
            top: a.route[0][1] + "%",
            width:
              "clamp(" +
              Math.round(a.size * 0.56) +
              "px, " +
              a.size / 10 +
              "vw, " +
              a.size +
              "px)",
          }}
        >
          <i
            style={{ backgroundImage: "url(/field-guide/" + a.kind + ".webp)" }}
          />
        </div>
      ))}
    </div>
  );
}

function matchedDestination(name: string) {
  const n = name.trim().toLowerCase();
  return DESTINATION_SAMPLES.find((p) =>
    [p.id, p.name.zh, p.name.en, landmarks[p.id]?.name].some(
      (s) => s?.toLowerCase() === n,
    ),
  )?.id;
}
function tilePosition(i: number, n: number): CSSProperties {
  if (n <= 3) return {};
  const columns = n === 4 ? 2 : 3,
    rows = Math.ceil(n / columns),
    row = Math.floor(i / columns),
    items = Math.min(columns, n - row * columns);
  const width = Math.min(42, 94 / columns + 4);
  const bottom = 3 + (rows - 1 - row) * (rows === 2 ? 31 : 24);
  return {
    width: width + "%",
    height: Math.min(rows === 2 ? 68 : 52, 100 - bottom) + "%",
    left:
      50 + (((i % columns) - (items - 1) / 2) * 89) / columns - width / 2 + "%",
    bottom: bottom + "%",
    zIndex: row + 1,
  };
}
export function Meadow({ trips }: { trips: Trip[] }) {
  const copy = useFieldCopy();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number | null>(null),
    [tip, setTip] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [routes, setRoutes] = useState<Record<number, string[] | null>>({});
  const pages = Math.max(1, Math.ceil(trips.length / 4));
  const current = Math.min(page, pages - 1);
  const group = trips.slice(current * 4, current * 4 + 4);
  const tipSlot = group.findIndex((t) => t.id === tip);
  const shown = group.find((t) => t.id === selected) || group[0];
  const keys = group.map((t) => t.id).join(",");
  useEffect(() => {
    let active = true;
    setRoutes({});
    if (keys)
      keys
        .split(",")
        .map(Number)
        .forEach((id) => {
          void socialApi
            .tripPlaces(id)
            .then((days) => [
              ...new Set(
                days.flatMap((d) => d.places.map((p) => p.destinationId)),
              ),
            ])
            .catch(() => null)
            .then((stops) => {
              if (active) setRoutes((prev) => ({ ...prev, [id]: stops }));
            });
        });
    return () => {
      active = false;
    };
  }, [keys, attempt]);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(".fg-plot"))
        setTip(null);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function stops(t: Trip) {
    const fromRoute = routes[t.id];
    const primary = matchedDestination(t.destination);
    const ids = fromRoute || [];
    return primary ? [primary, ...ids.filter((id) => id !== primary)] : ids;
  }
  return (
    <section className="fg-meadow-card">
      <header>
        <div>
          <h2>{copy("行程草地")}</h2>
          <p>
            {trips.length
              ? copy("指向地块，看行程名。点选地块，查看沿途地标。")
              : copy("创建或加入行程后，沿途地标就会出现在草地上。")}
          </p>
        </div>
      </header>
      <div className="fg-meadow" aria-label={copy("旅行草地地图")}>
        {group.map((t, slot) => {
          const ids = stops(t).filter((id) => landmarks[id]);
          return (
            <button
              key={t.id}
              className={"fg-plot pos-" + slot + " count-" + ids.length}
              aria-label={copy("查看指定行程地标").replace(
                "{trip}",
                () => t.title,
              )}
              aria-pressed={shown?.id === t.id}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") setTip(t.id);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "touch") setTip(null);
              }}
              onPointerDown={(e) => {
                if (e.pointerType === "touch") setTip(t.id);
              }}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) setTip(t.id);
              }}
              onBlur={() => setTip(null)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setTip(null);
              }}
              onClick={() => setSelected(t.id)}
            >
              <MeadowFence side="back" />
              {ids.map((id, i) => (
                <img
                  alt=""
                  key={id}
                  style={tilePosition(i, ids.length)}
                  className={"building b" + i}
                  src={illustration(id, "tile")}
                />
              ))}
              <MeadowFence side="front" />
            </button>
          );
        })}
        <Wildlife plots={group.length} />
        {tipSlot >= 0 && (
          <span className={"fg-tip pos-" + tipSlot} aria-hidden="true">
            {group[tipSlot].title}
          </span>
        )}
      </div>
      {pages > 1 && (
        <div className="fg-pager">
          <button
            disabled={current === 0}
            onClick={() => {
              setPage(current - 1);
              setTip(null);
            }}
          >
            {copy("上一片")}
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            disabled={current === pages - 1}
            onClick={() => {
              setPage(current + 1);
              setTip(null);
            }}
          >
            {copy("下一片")}
          </button>
        </div>
      )}
      {shown && (
        <div className="fg-plotbook">
          <div>
            <h3>{copy("沿途地标")}</h3>
            <Link to={"/trips/" + shown.id}>{copy("打开行程 →")}</Link>
          </div>
          {stops(shown).length > 0 ? (
            <ul>
              {stops(shown).map((id) => (
                <li key={id}>
                  {landmarks[id] ? (
                    <>
                      <img alt="" src={illustration(id, "tile")} />
                      {copy(landmarks[id].name)}
                    </>
                  ) : (
                    id
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>{copy("加入目的地后，这里会出现相应的地标。")}</p>
          )}
          {routes[shown.id] === null && (
            <p role="status">
              {copy("暂时未能读取沿途停靠点。")}{" "}
              <button
                className="fg-text"
                onClick={() => setAttempt((a) => a + 1)}
              >
                {copy("重试")}
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
