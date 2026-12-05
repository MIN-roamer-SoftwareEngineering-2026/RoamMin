import { useFieldCopy } from "./copy";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { socialApi } from "../api/social";
import { unwrap, http } from "../api/http";
import type { Trip, ApiResponse, TripPlace } from "../types";
import { landmarks, illustration } from "./landmarks";

export function PlaceRibbon({ id }: { id: string }) {
  const copy = useFieldCopy();
  const place = landmarks[id];
  if (!place) return null;
  return (
    <nav
      className="fg-ribbon"
      aria-label={copy("景点地标")}
      style={{
        backgroundImage:
          "linear-gradient(90deg,#fffcf0dc,#fffcf085),url(" +
          illustration(id, "scene") +
          ")",
      }}
    >
      <strong>{copy(place.name)}</strong>
      <div>
        {place.motifs.map(([name], i) => (
          <a key={copy(name)} href={"#fg-spot-" + i}>
            <img src={illustration(id, "spot" + i)} alt="" />
            {copy(name)}
          </a>
        ))}
      </div>
    </nav>
  );
}
export function SpotDetails({ id }: { id: string }) {
  const copy = useFieldCopy();
  const place = landmarks[id];
  if (!place) return null;
  return (
    <section className="fg-spots">
      <h2>{copy("沿途看什么")}</h2>
      <img
        className="fg-panorama"
        alt={copy("目的地插画").replace("{place}", copy(place.name))}
        src={illustration(id, "scene")}
        loading="lazy"
      />
      {place.motifs.map(([name, detail], i) => (
        <article id={"fg-spot-" + i} key={copy(name)}>
          <img src={illustration(id, "spot" + i)} alt="" />
          <div>
            <h3>{copy(name)}</h3>
            <p>{copy(detail)}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
export function AddPlace({ id, userId }: { id: string; userId: number }) {
  const copy = useFieldCopy();
  const [open, setOpen] = useState(false),
    [trips, setTrips] = useState<Trip[] | null>(null);
  const [selected, setSelected] = useState(""),
    [day, setDay] = useState(1),
    [busy, setBusy] = useState(false);
  const [error, setError] = useState(""),
    [saved, setSaved] = useState<number | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setTrips(null);
    setError("");
    void socialApi
      .myTrips()
      .then((all) => {
        if (!active) return;
        const mine = all.filter((t) => t.ownerId === userId);
        setTrips(mine);
        setSelected(mine.length ? String(mine[0].id) : "");
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [open, userId]);
  async function add() {
    const tripId = Number(selected);
    if (!tripId || !Number.isInteger(day) || day < 1 || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const days = await socialApi.tripPlaces(tripId);
      const stops = days.find((d) => d.dayIndex === day - 1)?.places || [];
      if (!stops.some((p) => p.destinationId === id)) {
        const sortOrder =
          stops.reduce((max, p) => Math.max(max, p.sortOrder), -1) + 1;
        await unwrap<TripPlace>(
          http.post<ApiResponse<TripPlace>>("/trips/" + tripId + "/places", {
            destinationId: id,
            dayIndex: day - 1,
            sortOrder,
          }),
        );
      }
      setSaved(tripId);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : copy("添加失败，请重试。"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="fg-route-add">
      <button
        className="button button-primary"
        type="button"
        aria-expanded={open}
        disabled={busy}
        onClick={() => {
          setOpen(!open);
          setSaved(null);
        }}
      >
        {open ? copy("收起选择") : copy("加入已有行程")}
      </button>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          {trips === null && !error && <span>{copy("正在读取行程…")}</span>}
          {trips?.length === 0 && (
            <span>
              {copy("还没有自己创建的行程。")}
              <Link to={"/trips/new?from=" + id}>{copy("创建第一段行程")}</Link>
            </span>
          )}
          {!!trips?.length && (
            <>
              <label>
                {copy("行程")}
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  disabled={busy}
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {copy("第几天")}
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={day || ""}
                  onChange={(e) => setDay(Number(e.target.value))}
                  disabled={busy}
                />
              </label>
              <button className="button button-secondary" disabled={busy}>
                {busy ? copy("保存中…") : copy("确认加入")}
              </button>
            </>
          )}
          {error && <span role="alert">{error}</span>}
        </form>
      )}
      {saved && (
        <p role="status">
          {copy("已加入这一天的路线。")}{" "}
          <Link to={"/trips/" + saved}>{copy("查看行程")}</Link> ·{" "}
          <Link to="/trips">{copy("查看草地")}</Link>
        </p>
      )}
    </div>
  );
}
