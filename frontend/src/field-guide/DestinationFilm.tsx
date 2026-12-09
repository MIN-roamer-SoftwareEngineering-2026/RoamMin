import { useEffect, useRef, useState } from "react";
import { Pause, Play, SpeakerHigh, SpeakerSlash, ArrowSquareOut } from "@phosphor-icons/react";
import "./destination-film.css";

export const films: Record<string, { zh: string; en: string; source: string; credit: string }> = {
  "sanfang-qixiang": {
    zh: "沿南后街，看白墙黛瓦。",
    en: "Follow Nanhou Street past white walls and tiled roofs.",
    credit: "福建省民政厅 · 一片三坊七巷 半部中国近代史",
    source: "https://mzt.fujian.gov.cn/ztzl/fjdmwhzb/202205/t20220519_5914265.htm",
  },
  "pingtan-island": {
    zh: "穿过石厝，走到海边。",
    en: "Walk past stone cottages to the sea.",
    credit: "福建省民政厅 · 有福的地方是我家——平潭",
    source: "https://mzt.fj.gov.cn/gk/wpldq/202604/t20260409_7121044.htm",
  },
  gushan: {
    zh: "循石阶入山，回望榕城。",
    en: "Take the stone steps up for a view of Fuzhou.",
    credit: "福州新闻网 · 快去打卡！鼓山百年青梅花开啦",
    source: "https://news.fznews.com.cn/fzyw/20260112/93W628A6W6.shtml",
  },
  "yantaishan": {
    zh: "沿坡巷拾级，看百年洋楼。",
    en: "Climb the hillside lanes past century-old villas.",
    credit: "福建省住房和城乡建设厅 · 我在福州修古厝之古厝新生 · 烟台山风貌区",
    source: "https://zjt.fujian.gov.cn/gzcy/spjj/fjctcl/202602/t20260202_7088070.htm",
  },
  "west-lake-park": {
    zh: "绕过荷塘，在亭边看湖。",
    en: "Follow the lotus pond to a lakeside pavilion.",
    credit: "新华社 · 福州市鼓楼区政府刊载 · 荔红映古厝 荷风醉西湖",
    source: "https://www.gl.gov.cn/xjwz/rw/spxw/202507/t20250724_5052176.htm",
  },
  "fudao": {
    zh: "沿空中栈道，穿过树冠。",
    en: "Follow the elevated walkway through the treetops.",
    credit: "新华社 · GLOBALink | Exploring urban treetop walkway in China’s Fuzhou",
    source: "https://english.news.cn/20250615/b4bb8544b29e49d0beaf751d96967a3a/c.html",
  },
  "shangxiahang": {
    zh: "走进上杭路，看看侨厝的花窗。",
    en: "Step into Shanghang Road and look for the carved windows.",
    credit: "中国新闻网 · 探访福州百年侨厝采峰别墅",
    source: "https://www.fj.chinanews.com.cn/news/2025/2025-04-02/564004.html",
  },
  "mawei-shipyard": {
    zh: "从江边厂房，走进造船往事。",
    en: "Explore the riverside workshops where ships took shape.",
    credit: "福建卫视新闻 · 福建省工信厅刊载 · 福建船政入选全国工业遗产保护利用典型案例",
    source: "https://gxt.fujian.gov.cn/jdhy/gxsth/s/gxsd/202412/t20241212_6591078.htm",
  },
  "min-river-waterfront": {
    zh: "沿江走，看桥灯落进水里。",
    en: "Walk the waterfront as bridge lights ripple on the river.",
    credit: "中国新华新闻电视网 · 新华网刊载 · 瞰中国｜福建福州：“闽江之心”",
    source: "https://www.xinhuanet.com/local/2022-07/11/c_1128821659.htm",
  },
};

export function DestinationFilm({ id, english }: { id: string; english: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const wantsPlay = useRef(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(true);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && wantsPlay.current) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      sync();
    });
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const changeMotion = () => { wantsPlay.current = !preference.matches; sync(); };
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    preference.addEventListener("change", changeMotion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      preference.removeEventListener("change", changeMotion);
      video.pause();
    };
  }, []);
  const playLabel = playing ? (english ? "Pause film" : "暂停影片") : (english ? "Play film" : "播放影片");
  const soundLabel = muted ? (english ? "Turn sound on" : "开启声音") : (english ? "Mute film" : "静音");
  return <>
    <div className="fg-film-blend">
      <img alt="" src={"/field-films/" + id + "-poster.webp"} />
      <video ref={ref} muted={muted} loop playsInline preload="metadata"
        aria-label={english ? "Destination film" : "目的地短片"}
        className={started && !failed ? "fg-film-visible" : ""}
        src={"/field-films/" + id + ".mp4"}
        onPlaying={() => { setPlaying(true); setStarted(true); }}
        onPause={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false); }} />
    </div>
    <div className="fg-film-tools">
      {!failed && <>
        <button type="button" aria-label={playLabel} title={playLabel} onClick={() => {
          const video = ref.current;
          if (!video) return;
          wantsPlay.current = video.paused;
          if (wantsPlay.current) void video.play().catch(() => setPlaying(false));
          else video.pause();
        }}>{playing ? <Pause /> : <Play />}</button>
        <button type="button" aria-label={soundLabel} title={soundLabel} onClick={() => {
          const video = ref.current;
          if (!video) return;
          video.muted = !video.muted;
          setMuted(video.muted);
          if (!video.muted && video.paused) { wantsPlay.current = true; void video.play().catch(() => setPlaying(false)); }
        }}>{muted ? <SpeakerSlash /> : <SpeakerHigh />}</button>
      </>}
      <a href={films[id].source} target="_blank" rel="noreferrer" aria-label={english ? "Original film (new tab)" : "观看原片（新窗口）"} title={english ? "Original film" : "原片出处"}><ArrowSquareOut /></a>
    </div>
  </>;
}
