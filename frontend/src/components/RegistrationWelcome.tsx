import { useFieldCopy } from "../field-guide/copy";
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";

import "./RegistrationWelcome.css";

const motionQuery = "(prefers-reduced-motion: reduce)";
const colors = [
  "#47aa91",
  "#f0b348",
  "#f18474",
  "#62b5cd",
  "#a48bd2",
  "#e79bb1",
  "#83bb72",
];
const paperShapes = {
  chip: [18, 12],
  square: [13, 13],
  dot: [11, 11],
  fold: [17, 15],
  triangle: [15, 14],
  curl: [20, 17],
} as const;
const mix: (keyof typeof paperShapes)[] = [
  "chip",
  "dot",
  "square",
  "fold",
  "chip",
  "triangle",
  "square",
  "curl",
  "dot",
  "chip",
  "square",
  "fold",
];
const ribbonCount = 112;
const ribbons = Array.from({ length: ribbonCount }, (_, index) => {
  const shape = mix[index % mix.length];
  const [width, height] = paperShapes[shape];
  const scale = 0.8 + Math.random() * 0.42;
  const delayMs = (index * 347) % 2101;
  const durationMs = 6600 + ((index * 137) % 1101);
  const direction = index % 2 === 0 ? 1 : -1;
  const style = {
    left:
      ((((index * 53) % ribbonCount) + Math.random()) / ribbonCount) * 100 +
      "%",
    "--width": Math.round(width * scale) + "px",
    "--height": Math.round(height * scale) + "px",
    "--paper": colors[Math.floor(Math.random() * colors.length)],
    "--delay": delayMs + "ms",
    "--duration": durationMs + "ms",
    "--flutter": Math.round(1600 + Math.random() * 1600) + "ms",
    "--phase": -Math.round(Math.random() * 2800) + "ms",
    "--sway": direction * (18 + Math.round(Math.random() * 55)) + "px",
    "--tilt": Math.round(Math.random() * 110 - 55) + "deg",
    "--turn": direction * (100 + Math.round(Math.random() * 160)) + "deg",
  } as CSSProperties;
  return { shape, style, endMs: delayMs + durationMs };
});
// Let the last staggered ribbon clear the viewport before removing the layer.
const showDurationMs = Math.max(...ribbons.map((piece) => piece.endMs)) + 100;

function Celebration({ preview }: { preview: boolean }) {
  const copy = useFieldCopy();
  const [reduce, setReduce] = useState(
    () => window.matchMedia(motionQuery).matches,
  );
  const [finished, setFinished] = useState(false);
  const [requested, setRequested] = useState(false);
  const playing = requested || (!reduce && !finished);

  useEffect(() => {
    const media = window.matchMedia(motionQuery);
    function synchronize() {
      setReduce(media.matches);
      setRequested(false);
    }
    media.addEventListener("change", synchronize);
    return () => media.removeEventListener("change", synchronize);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setFinished(true);
      setRequested(false);
    }, showDurationMs);
    return () => window.clearTimeout(timer);
  }, [playing]);

  if (finished && !reduce && !preview) return null;
  return (
    <>
      <div className="rg-welcome">
        <span className="rg-paper-trim" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span role="status">{preview ? copy("注册彩带预览") : copy("账号创建成功")}</span>
        <button
          type="button"
          className="rg-play-ribbons"
          onClick={() => {
            if (playing) {
              setFinished(true);
              setRequested(false);
            } else {
              setRequested(true);
            }
          }}
        >
          {playing ? copy("收起彩带") : copy("播放彩带")}
        </button>
      </div>
      {playing &&
        createPortal(
          <div
            className={
              requested ? "rg-ribbons rg-ribbons-requested" : "rg-ribbons"
            }
            aria-hidden="true"
          >
            {ribbons.map(({ shape, style }, index) => (
              <i key={index} data-shape={shape} style={style} />
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

export function RegistrationWelcome() {
  const location = useLocation();
  const navigate = useNavigate();

  const [registered] = useState(Boolean(location.state?.registered));
  const preview =
    import.meta.env.DEV &&
    new URLSearchParams(location.search).get("preview") === "confetti";

  useEffect(() => {
    if (!location.state?.registered) return;
    const state = { ...location.state };
    delete state.registered;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash,
      },
      { replace: true, state },
    );
  }, [location, navigate]);

  return registered || preview ? <Celebration preview={preview} /> : null;
}
