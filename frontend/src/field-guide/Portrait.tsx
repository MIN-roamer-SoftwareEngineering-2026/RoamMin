import { useFieldCopy } from "./copy";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { User, Trip } from "../types";
import { photoIndex } from "./photos";
import gallery from "./gallery.json";
import { avatarImage, initialLook, lookChoices } from "./avatar";
import { authApi } from "../api/auth";
import { useAuthStore } from "../store/authStore";

type Part = keyof typeof initialLook;
type Zone = "hair" | "skin" | "coat" | "gear";
const zones: Record<Zone, Part[]> = {
  hair: ["hair", "ink"],
  skin: ["skin"],
  coat: ["coat"],
  gear: ["gear"],
};
const labels = {
  hair: "发型",
  ink: "发色",
  skin: "肤色",
  coat: "外套",
  gear: "随身物",
};
const mbti = [
  "INTJ",
  "INTP",
  "ENTJ",
  "ENTP",
  "INFJ",
  "INFP",
  "ENFJ",
  "ENFP",
  "ISTJ",
  "ISFJ",
  "ESTJ",
  "ESFJ",
  "ISTP",
  "ISFP",
  "ESTP",
  "ESFP",
];
const blank = { look: initialLook, city: "", mbti: "", signature: "" };
function load(id: number): typeof blank {
  try {
    const v = JSON.parse(
      localStorage.getItem("min-roamer.travel-card." + id) || "null",
    );
    if (!v || typeof v !== "object") return blank;
    const look = { ...initialLook };
    (Object.keys(look) as Part[]).forEach((k) => {
      const n = v.look?.[k];
      if (Number.isInteger(n) && lookChoices[k][n]) look[k] = n;
    });
    return {
      look,
      city: typeof v.city === "string" ? v.city : "",
      mbti: mbti.includes(v.mbti) ? v.mbti : "",
      signature: typeof v.signature === "string" ? v.signature : "",
    };
  } catch {
    return blank;
  }
}
export function localSignature(id: number) {
  return load(id).signature;
}
export function Portrait({ user }: { user: User }) {
  const copy = useFieldCopy();
  const [card, setCard] = useState(() => load(user.id)),
    [draft, setDraft] = useState(card);
  const [zone, setZone] = useState<Zone | null>(null),
    [editing, setEditing] = useState(false);
  const [nick, setNick] = useState(user.nickname || user.username),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const setUser = useAuthStore((s) => s.setUser);
  function open(part: Zone) {
    if (editing) return;
    if (!zone) setDraft(card);
    setZone(part);
    setStatus("");
  }
  function cancel() {
    setZone(null);
    setEditing(false);
    setDraft(card);
    setStatus("");
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      if (editing && nick.trim() !== (user.nickname || user.username)) {
        const fresh = await authApi.me();
        const updated = await authApi.updateProfile({
          nickname: nick.trim(),
          bio: fresh.bio || "",
          avatarUrl: fresh.avatarUrl || "",
          language: fresh.language,
        });
        setUser(updated);
      }
      localStorage.setItem(
        "min-roamer.travel-card." + user.id,
        JSON.stringify(draft),
      );
      setCard(draft);
      setZone(null);
      setEditing(false);
      setStatus(copy("已保存"));
    } catch (e) {
      setStatus(e instanceof Error ? e.message : copy("保存失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="fg-portrait fg-sheet"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) cancel();
      }}
    >
      <div className="fg-portrait-stage">
        <img
          src={avatarImage(zone ? draft.look : card.look)}
          alt={copy("我的旅行分身")}
        />
        {(Object.keys(zones) as Zone[]).map((k) => (
          <button
            key={k}
            className={"fg-part part-" + k}
            aria-label={copy("自定义部位").replace(
              "{part}",
              copy(labels[k]).toLowerCase(),
            )}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") open(k);
            }}
            onFocus={() => open(k)}
            onClick={() => open(k)}
            disabled={editing}
          >
            <span>{copy(labels[k])}</span>
          </button>
        ))}
      </div>
      <div className="fg-portrait-body">
        <h2>{copy("我的旅行分身")}</h2>
        {zone ? (
          <form onSubmit={save}>
            {zones[zone].map((k) => (
              <fieldset key={k}>
                <legend>{copy(labels[k])}</legend>
                <div className="fg-swatches">
                  {lookChoices[k].map((s, i) => (
                    <button
                      type="button"
                      aria-pressed={draft.look[k] === i}
                      key={copy(s)}
                      onClick={() =>
                        setDraft((v) => ({ ...v, look: { ...v.look, [k]: i } }))
                      }
                    >
                      {copy(s)}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="fg-actions">
              <button className="button button-primary" disabled={busy}>
                {copy("保存分身")}
              </button>
              <button type="button" className="fg-text" onClick={cancel}>
                {copy("取消")}
              </button>
            </div>
          </form>
        ) : editing ? (
          <form className="fg-id-form" onSubmit={save}>
            <label>
              {copy("昵称")}
              <input
                value={nick}
                maxLength={40}
                required
                onChange={(e) => setNick(e.target.value)}
              />
            </label>
            <label>
              {copy("来自哪里")}
              <input
                value={draft.city}
                maxLength={40}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              />
            </label>
            <label>
              MBTI
              <select
                value={draft.mbti}
                onChange={(e) => setDraft({ ...draft, mbti: e.target.value })}
              >
                <option value="">{copy("暂不填写")}</option>
                {mbti.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              {copy("个性签名")}
              <textarea
                maxLength={80}
                rows={2}
                value={draft.signature}
                onChange={(e) =>
                  setDraft({ ...draft, signature: e.target.value })
                }
              />
            </label>
            <small>
              {copy(
                "昵称随账号同步。分身外观、家乡、MBTI 和签名保存在当前浏览器。",
              )}
            </small>
            <div className="fg-actions">
              <button
                className="button button-primary"
                disabled={busy || !nick.trim()}
              >
                {copy("保存资料")}
              </button>
              <button
                type="button"
                className="fg-text"
                disabled={busy}
                onClick={cancel}
              >
                {copy("取消")}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="fg-id-heading">
              <div>
                <small>{copy("昵称")}</small>
                <h3>{user.nickname || user.username}</h3>
              </div>
              <button
                className="fg-text"
                onClick={() => {
                  setEditing(true);
                  setDraft(card);
                  setNick(user.nickname || user.username);
                  setStatus("");
                }}
              >
                {copy("编辑资料")}
              </button>
            </div>
            <dl>
              <div>
                <dt>{copy("来自哪里")}</dt>
                <dd>{card.city || copy("未填写")}</dd>
              </div>
              <div>
                <dt>MBTI</dt>
                <dd>{card.mbti || copy("未填写")}</dd>
              </div>
            </dl>
            <small>{copy("个性签名")}</small>
            <p>{card.signature || copy("还没有留下签名。")}</p>
          </>
        )}
        {status && <span role="status">{status}</span>}
      </div>
    </section>
  );
}
export function TravelDesk({ trips }: { trips: Trip[] }) {
  const copy = useFieldCopy();
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  const date = today.toISOString().slice(0, 10);
  const next = trips
    .filter((t) => t.startDate && (t.endDate || t.startDate) >= date)
    .sort((a, b) => a.startDate!.localeCompare(b.startDate!))[0];
  return next ? (
    <section className="fg-ticket">
      <span>{copy("下一趟行程")}</span>
      <h2>{next.title}</h2>
      <p>
        {next.destination} · {next.startDate}
        {next.endDate && " — " + next.endDate}
      </p>
      <Link to={"/trips/" + next.id}>{copy("继续安排 →")}</Link>
    </section>
  ) : (
    <section className="fg-ideas">
      <h2>{copy("如果明天有半天空闲，你想去哪里？")}</h2>
      <div>
        {[
          ["pingtan-island", copy("去海边吹风")],
          ["gushan", copy("进山走走")],
          ["sanfang-qixiang", copy("在老街闲逛")],
        ].map(([id, label]) => (
          <Link key={id} to={"/destinations/" + id}>
            <img alt="" src={gallery[photoIndex[id]].image} />
            <span>{label} ↗</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
