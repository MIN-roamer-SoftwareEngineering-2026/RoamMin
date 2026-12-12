import { useFieldCopy } from "./copy";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { socialApi } from "../api/social";
import { UserSearch } from "../components/UserSearch";
import type { BuddyFeedPost, BuddyPost } from "../types";
import { useAuthStore } from "../store/authStore";
import { useMotion } from "./useMotion";
import { localSignature } from "./Portrait";
import voices from "./voices.json";

function communityTag(post: BuddyFeedPost, copy: (text: string) => string) {
  const text = `${post.title} ${post.description}`;
  if (/拼车|找|缺|同行|搭子|伴|join|companion|buddy/i.test(text)) {
    return copy("找旅伴");
  }
  if (/咖啡|美食|测评|餐厅|小吃|food|coffee|review/i.test(text)) {
    return copy("美食测评");
  }
  return copy("景点分享");
}

export function Messenger() {
  const copy = useFieldCopy();
  const dock = useRef<HTMLElement>(null);
  const phone = useRef<HTMLDivElement>(null),
    sky = useRef<HTMLDivElement>(null),
    index = useRef(0),
    motion = useMotion();
  useLayoutEffect(() => {
    const footer = document.querySelector<HTMLElement>(".app-footer");
    const page = dock.current?.closest("main");
    const anchor = dock.current;
    const bubbleLayer = sky.current;
    if (!footer || !anchor || !bubbleLayer) return;
    let frame = 0;
    const alignToFooter = () => {
      frame = 0;
      const inset = Math.max(0, window.innerHeight - footer.getBoundingClientRect().top);
      anchor.style.setProperty("--footer-lift", inset + "px");
      bubbleLayer.style.setProperty("--footer-lift", inset + "px");
    };
    function schedule() {
      if (!frame) frame = requestAnimationFrame(alignToFooter);
    }
    alignToFooter();
    const observer = new ResizeObserver(schedule);
    observer.observe(footer);
    if (page) observer.observe(page);
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    const source = phone.current,
      layer = sky.current;
    if (!source || !layer || !motion) return;
    let timer = 0,
      send = 0;
    function pulse() {
      if (!source || !layer) return;
      const r = source.getBoundingClientRect();
      const mobile = innerWidth <= 700;
      if (
        getComputedStyle(source).visibility !== "hidden" &&
        r.top < innerHeight - 30 &&
        r.bottom > 80 &&
        layer.children.length < (mobile ? 2 : 3)
      ) {
        source.classList.add("typing");
        send = window.setTimeout(() => {
          source.classList.remove("typing");
          const rect = source.getBoundingClientRect();
          if (
            getComputedStyle(source).visibility === "hidden" ||
            rect.top > innerHeight - 30 ||
            rect.bottom < 80
          )
            return;
          const i = index.current++ % voices.length;
          const el = document.createElement("span");
          el.className = "fg-bubble tone-" + (i % 3);
          el.textContent = copy(voices[i]);
          layer.append(el);
          const x = Math.max(
            8,
            Math.min(
              innerWidth - el.offsetWidth - 8,
              rect.left + rect.width * 0.49 - el.offsetWidth,
            ),
          );
          const y = Math.max(
            2,
            rect.top + rect.height * 0.67 - el.offsetHeight,
          );
          el.style.left = x + "px";
          el.style.top = y + "px";
          const lift = y + el.offsetHeight * 0.68;
          const animation = el.animate(
            [
              { offset: 0, transform: "scale(.83)", opacity: 0 },
              { offset: 0.07, transform: "translateY(-8px)", opacity: 0.98 },
              {
                offset: 0.7,
                transform: "translateY(" + -0.67 * lift + "px)",
                opacity: 0.84,
              },
              {
                offset: 0.91,
                transform: "translateY(" + -0.91 * lift + "px)",
                opacity: 0.56,
              },
              { transform: "translateY(" + -lift + "px)", opacity: 0 },
            ],
            {
              duration: mobile ? 8600 : 12100,
              easing: "linear",
              fill: "forwards",
            },
          );
          animation.onfinish = () => el.remove();
          animation.oncancel = () => el.remove();
        }, 750);
      }
      timer = window.setTimeout(pulse, mobile ? 4560 : 4250);
    }
    function clear() {
      layer?.replaceChildren();
    }
    timer = window.setTimeout(pulse, 700);
    window.addEventListener("resize", clear);
    return () => {
      clearTimeout(timer);
      clearTimeout(send);
      source.classList.remove("typing");
      window.removeEventListener("resize", clear);
      clear();
    };
  }, [motion, copy]);
  return (
    <>
      <aside ref={dock} className="fg-messenger" aria-hidden="true">
        {!motion && <span className="fg-still">{copy(voices[0])}</span>}
        <div className="fg-phone" ref={phone}>
          <img alt="" src="/field-guide/phone.webp" />
          <i />
        </div>
      </aside>
      {createPortal(
        <div aria-hidden="true" ref={sky} className="fg-sky" />,
        document.body,
      )}
    </>
  );
}
const outingTemplates = [
  {
    type: "街巷互拍",
    title: "南后街散步，想找人轮流拍照",
    place: "三坊七巷",
    description: "各挑一条喜欢的小巷，轮流给对方拍一张。",
  },
  {
    type: "慢走一段",
    title: "鼓山约一段慢走，到亭子就歇",
    place: "鼓山",
    description: "想边走边聊，路线和碰面时间可以商量。",
  },
  {
    type: "一起看海",
    title: "去平潭看海，一起等个落日",
    place: "平潭岛",
    description: "沿海边慢慢走，到了再挑一处喜欢的海岸。",
  },
];
const SLOGAN = "不是同路，是同频。";
/**
 * The page's one picture: four travellers who agreed on a pace before they
 * agreed on a route. Decorative — the copy carries the meaning, so the image
 * stays out of the accessibility tree.
 */
function BuddiesHero() {
  const copy = useFieldCopy();
  return (
    <header className="fg-buddies-hero">
      <img src="/field-guide/buddies-hero.webp" alt="" decoding="async" />
      <div className="fg-buddies-hero-copy">
        <p className="fg-buddies-hero-kicker">{copy("查找旅伴")}</p>
        <h1>{copy(SLOGAN)}</h1>
        <p className="fg-buddies-hero-lead">
          {copy("路线可以商量，节奏不必迁就。先把频率对上，再决定往哪走。")}
        </p>
        <ul className="fg-buddies-hero-tags">
          {outingTemplates.map((idea) => (
            <li key={idea.type}>{copy(idea.type)}</li>
          ))}
        </ul>
      </div>
    </header>
  );
}
export function BuddyBoard({ showPet }: { showPet: boolean }) {
  const copy = useFieldCopy();
  const ideas = outingTemplates.map((idea) => ({
    type: copy(idea.type),
    title: copy(idea.title),
    place: copy(idea.place),
    description: copy(idea.description),
  }));
  const user = useAuthStore((s) => s.user)!;
  const [tab, setTab] = useState<"posts" | "search">("posts"),
    [choice, setChoice] = useState(0),
    [form, setForm] = useState(false);
  const [mine, setMine] = useState<BuddyPost[] | null>(null),
    [reload, setReload] = useState(0),
    [err, setErr] = useState(""),
    [postError, setPostError] = useState("");
  const [community, setCommunity] = useState<BuddyFeedPost[] | null>(null),
    [communityError, setCommunityError] = useState(""),
    [selectedPost, setSelectedPost] = useState<BuddyFeedPost | null>(null);
  const [draft, setDraft] = useState({ ...ideas[0], date: "" }),
    [busy, setBusy] = useState(false),
    [share, setShare] = useState(false),
    [sent, setSent] = useState(false);
  const submitting = useRef(false),
    signature = localSignature(user.id);
  useEffect(() => {
    let active = true;
    setErr("");
    void socialApi
      .buddyPosts()
      .then((p) => {
        if (active) setMine(p);
      })
      .catch((e) => {
        if (active) setErr(e.message);
      });
    return () => {
      active = false;
    };
  }, [reload, user.id]);

  useEffect(() => {
    let active = true;
    setCommunityError("");
    void socialApi
      .buddyFeed()
      .then((posts) => {
        if (active) setCommunity(posts);
      })
      .catch((e) => {
        if (active) setCommunityError(e.message);
      });
    return () => {
      active = false;
    };
  }, [reload, user.id]);
  useEffect(() => {
    if (!selectedPost) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedPost(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedPost]);
  function start() {
    setDraft({ ...ideas[choice], date: "" });
    setForm(true);
    setSent(false);
    setPostError("");
    setShare(false);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setPostError("");
    try {
      const description =
        draft.description.trim() +
        (share && signature ? "\n—— " + signature : "");
      await socialApi.createBuddyPost({
        title: draft.title.trim(),
        destination: draft.place.trim(),
        description,
        travelDate: draft.date || null,
      });
      setSent(true);
      setForm(false);
      setReload((r) => r + 1);
    } catch (e) {
      setPostError(e instanceof Error ? e.message : copy("发布失败，请重试。"));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="page-shell fg-buddies">
      <BuddiesHero />
      <div className="fg-buddy-layout">
        <div>
          <nav className="fg-tabs" aria-label={copy("查找旅伴")}>
            <button
              aria-pressed={tab === "posts"}
              onClick={() => setTab("posts")}
            >
              {copy("我的邀约")}
            </button>
            <button
              aria-pressed={tab === "search"}
              onClick={() => setTab("search")}
            >
              {copy("搜索旅人")}
            </button>
          </nav>
          {tab === "search" ? (
            <section className="fg-sheet fg-search">
              <h2>{copy("找一位旅人")}</h2>
              <UserSearch />
            </section>
          ) : (
            <>
              <section className="fg-sheet fg-outings">
                <div className="fg-between">
                  <h2>{copy("抽一张同行签")}</h2>
                  <button
                    className="fg-text"
                    onClick={() =>
                      setChoice(
                        (choice + 1 + Math.floor(Math.random() * 2)) % 3,
                      )
                    }
                  >
                    {copy("换个灵感 ↻")}
                  </button>
                </div>
                <div className="fg-swatches">
                  {ideas.map((s, i) => (
                    <button
                      key={s.type}
                      aria-pressed={i === choice}
                      onClick={() => setChoice(i)}
                    >
                      {s.type}
                    </button>
                  ))}
                </div>
                <p>{ideas[choice].description}</p>
                <button
                  className="button button-secondary"
                  disabled={form}
                  onClick={start}
                >
                  {copy("用这张签发起邀约 ↗")}
                </button>
              </section>
              {form && (
                <form className="fg-compose fg-sheet" onSubmit={submit}>
                  <h2>{copy("发起邀约")}</h2>
                  <label>
                    {copy("标题")}
                    <input
                      maxLength={80}
                      required
                      value={draft.title}
                      onChange={(e) =>
                        setDraft({ ...draft, title: e.target.value })
                      }
                    />
                  </label>
                  <div className="fg-pair">
                    <label>
                      {copy("目的地")}
                      <input
                        required
                        maxLength={80}
                        value={draft.place}
                        onChange={(e) =>
                          setDraft({ ...draft, place: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      {copy("出发日期")}
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) =>
                          setDraft({ ...draft, date: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    {copy("想怎么走？")}
                    <textarea
                      required
                      rows={3}
                      maxLength={share ? 915 : 1000}
                      value={draft.description}
                      onChange={(e) =>
                        setDraft({ ...draft, description: e.target.value })
                      }
                    />
                  </label>
                  {signature && (
                    <label className="fg-check">
                      <input
                        type="checkbox"
                        checked={share}
                        onChange={(e) => setShare(e.target.checked)}
                      />
                      {copy("附上签名").replace("{signature}", () => signature)}
                    </label>
                  )}
                  {postError && <p role="alert">{postError}</p>}
                  <div className="fg-actions">
                    <button
                      className="button button-primary"
                      disabled={
                        busy ||
                        !draft.title.trim() ||
                        !draft.place.trim() ||
                        !draft.description.trim() ||
                        (share &&
                          draft.description.trim().length +
                            signature.length +
                            4 >
                            1000)
                      }
                    >
                      {busy ? copy("发布中…") : copy("发布邀约")}
                    </button>
                    <button
                      type="button"
                      className="fg-text"
                      disabled={busy}
                      onClick={() => setForm(false)}
                    >
                      {copy("取消")}
                    </button>
                  </div>
                </form>
              )}
              <section className="fg-invites">
                <h2>{copy("我发出的邀约")}</h2>
                {sent && <p role="status">{copy("邀约已发布。")}</p>}
                {err ? (
                  <p role="alert">
                    {err}{" "}
                    <button
                      className="fg-text"
                      onClick={() => setReload((r) => r + 1)}
                    >
                      {copy("重试")}
                    </button>
                  </p>
                ) : mine === null ? (
                  <p>{copy("正在读取邀约…")}</p>
                ) : mine.length ? (
                  mine.map((p) => (
                    <article key={p.id}>
                      <small>
                        {p.destination}
                        {p.travelDate && " · " + p.travelDate}
                      </small>
                      <h3>{p.title}</h3>
                      <p>{p.description}</p>
                    </article>
                  ))
                ) : (
                  <p>{copy("还没有发出邀约。可以从上面的一张同行签开始。")}</p>
                )}
              </section>
              <section className="fg-community" aria-labelledby="fg-community-title">
                <div className="fg-community-heading">
                  <div>
                    <h2 id="fg-community-title">{copy("社区")}</h2>
                    <p>{copy("来自其他旅人的分享")}</p>
                  </div>
                </div>
                {communityError ? (
                  <p role="alert">
                    {communityError}{" "}
                    <button
                      className="fg-text"
                      type="button"
                      onClick={() => setReload((r) => r + 1)}
                    >
                      {copy("重试")}
                    </button>
                  </p>
                ) : community === null ? (
                  <p>{copy("正在读取社区…")}</p>
                ) : community.filter((post) => post.authorId !== user.id).length ? (
                  <div className="fg-community-list">
                    {community
                      .filter((post) => post.authorId !== user.id)
                      .map((post) => (
                        <button
                          type="button"
                          className="fg-community-card"
                          key={post.id}
                          onClick={() => setSelectedPost(post)}
                        >
                          <header className="fg-community-meta">
                            <span className="fg-community-avatar" aria-hidden="true">
                              {post.avatarUrl ? (
                                <img src={post.avatarUrl} alt="" />
                              ) : (
                                post.authorName.slice(0, 1)
                              )}
                            </span>
                            <div>
                              <strong>{post.authorName}</strong>
                              <small>
                                {post.destination}
                                {post.travelDate && " · " + post.travelDate}
                              </small>
                            </div>
                            <span className="fg-community-tag">
                              {communityTag(post, copy)}
                            </span>
                          </header>
                          <h3>{post.title}</h3>
                          <p>{post.description}</p>
                        </button>
                      ))}
                  </div>
                ) : (
                  <p>{copy("社区还没有帖子。")}</p>
                )}
              </section>
              {selectedPost && (
                <div
                  className="fg-community-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="fg-community-detail-title"
                >
                  <button
                    type="button"
                    className="fg-community-backdrop"
                    aria-label={copy("关闭")}
                    onClick={() => setSelectedPost(null)}
                  />
                  <article className="fg-community-detail">
                    <header className="fg-community-meta">
                      <span className="fg-community-avatar" aria-hidden="true">
                        {selectedPost.avatarUrl ? (
                          <img src={selectedPost.avatarUrl} alt="" />
                        ) : (
                          selectedPost.authorName.slice(0, 1)
                        )}
                      </span>
                      <div>
                        <strong>{selectedPost.authorName}</strong>
                        <small>{selectedPost.destination}</small>
                      </div>
                      <span className="fg-community-tag">
                        {communityTag(selectedPost, copy)}
                      </span>
                    </header>
                    <h2 id="fg-community-detail-title">{selectedPost.title}</h2>
                    <p className="fg-community-detail-meta">
                      {selectedPost.destination}
                      {selectedPost.travelDate && " · " + selectedPost.travelDate}
                    </p>
                    <p className="fg-community-detail-body">
                      {selectedPost.description}
                    </p>
                    <div className="fg-community-detail-actions">
                      <Link
                        className="button button-primary"
                        to={`/users/${selectedPost.authorId}`}
                        onClick={() => setSelectedPost(null)}
                      >
                        {copy("查看主页")}
                      </Link>
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => setSelectedPost(null)}
                      >
                        {copy("关闭")}
                      </button>
                    </div>
                  </article>
                </div>
              )}
            </>
          )}
        </div>
        {showPet && <Messenger />}
      </div>
    </main>
  );
}
