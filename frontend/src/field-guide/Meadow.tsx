import { lazy, Suspense } from "react";
import { VisitStamp, visitedDate } from "./VisitStamp";
import { useFieldCopy } from "./copy";
import {
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { useTripDestinations } from "../hooks/useTripDestinations";
import { currentLanguage } from "../components/DestinationCard";
import type { Trip } from "../types";
import { landmarks, illustration } from "./landmarks";
import wildlife from "./wildlife.json";
import { MeadowFence } from "./MeadowFence";
import { planWalk, type Box } from "./meadowPaths";
import { useMotion } from "./useMotion";

const FootprintMap = lazy(() => import("./FootprintMap").then(module => ({ default:module.FootprintMap })));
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

export function Meadow({ trips, user }: { trips: Trip[]; user: number }) {
  const copy = useFieldCopy();
  const [mapView, showMap] = useState(false);
  const [, refreshStamp] = useState(0);
  const [page, setPage] = useState(0);
  const { pins, unplaced, failed, loading, retry } = useTripDestinations(trips);
  const places = useMemo(() => pins.map(pin => pin.place), [pins]);
  const lang = currentLanguage();
  const pages = Math.max(1, Math.ceil(places.length / 4));
  const current = Math.min(page, pages - 1);
  const group = places.slice(current * 4, current * 4 + 4);

  return (
    <section className="fg-meadow-card" aria-labelledby="personal-garden-heading">
      <header>
        <div>
          <h2 id="personal-garden-heading">{copy("旅行花园")}</h2>
          {places.length > 0 && <p>{copy("行程目的地和停靠点都会出现在这里。到过以后，可以在「到访印记」里点亮小花。")}</p>}
          {loading && !places.length && <p role="status">{copy("正在读取行程地点…")}</p>}
          {!loading && !failed && !trips.length && (
            <p>{copy("创建或加入一个行程，第一处目的地就会出现在这里。")}</p>
          )}
          {failed && (
            <p role="status">
              {copy("部分行程地点暂时无法读取。")}{" "}
              <button type="button" className="fg-text" onClick={retry}>
                {copy("重试")}
              </button>
            </p>
          )}
        </div>
        {places.length > 0 && <button type="button" className="fg-text" onClick={() => showMap(!mapView)}>{copy(mapView ? "插画花园" : "福州足迹图")}</button>}
      </header>
      {mapView && places.length > 0 ? <Suspense fallback={<p>{copy("正在读取行程地点…")}</p>}><FootprintMap places={places}/></Suspense> : <div className="fg-meadow">
        {group.map((place, slot) => {
          const id = place.id;
          const name = landmarks[id] ? copy(landmarks[id].name) : place.name[lang];
          const visited = Boolean(visitedDate(user, id));
          const label = name + " · " + copy(visited ? "已到访" : "计划中");
          return (
            <Link key={id} className={"fg-plot pos-" + slot + " count-1"}
              aria-label={label} title={label} to={"/destinations/" + encodeURIComponent(id)}>
              <MeadowFence side="back" />
              {landmarks[id] && <img alt="" className="building b0" src={illustration(id, "tile")} />}
              <MeadowFence side="front" />
              {visited && <span className="fg-bloom" aria-hidden="true">✿</span>}
              <span className="fg-garden-label">{name}</span>
            </Link>
          );
        })}
        <Wildlife plots={group.length} />
      </div>}
      {unplaced.length > 0 && <div className="fg-garden-unplaced">
        <p>{copy("这些行程还没有匹配到景点。打开行程，添加停靠点后就能看到对应地标。")}</p>
        <ul>{unplaced.map(trip => <li key={trip.id}>
          <Link to={"/trips/" + trip.id}>{trip.title} · {trip.destination}</Link>
        </li>)}</ul>
      </div>}
      {places.length > 0 && <details className="fg-note">
        <summary>{copy("到访印记")}</summary>
        {places.map(place => <VisitStamp key={place.id} user={user} id={place.id}
          label={place.name[lang] + " · " + copy(visitedDate(user, place.id) ? "已到访" : "计划中")}
          onChange={() => refreshStamp(n => n + 1)} />)}
      </details>}
      {!mapView && pages > 1 && (
        <div className="fg-pager">
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            {copy("上一片")}
          </button>
          <span aria-live="polite">{current + 1} / {pages}</span>
          <button type="button" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
            {copy("下一片")}
          </button>
        </div>
      )}
    </section>
  );
}
