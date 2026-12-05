import { useFieldCopy } from "../field-guide/copy";
import { useLayoutEffect, useRef, useState } from "react";

interface Props {
  image: string;
  credit: HTMLElement | null;
  reduced: boolean;
}

// Distances are CSS pixels. A tap adds one short burst before the usual walk resumes.
const walkSpeed = 14;
const tapSpeed = 88;
const tapDistance = 60;

export function CompanionRail({ image, credit, reduced }: Props) {
  const copy = useFieldCopy();
  const track = useRef<HTMLDivElement>(null);
  const pet = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const position = useRef<number | null>(null);
  const direction = useRef(1);

  useLayoutEffect(() => {
    const rail = track.current!;
    const button = pet.current!;
    const picture = rail.closest("figure");
    let limit = 0;
    let remaining = 0;
    let frame = 0;
    let lastTime = 0;

    function paint() {
      button.style.transform = `translateX(${position.current}px)`;
      button.style.setProperty(
        "--step-lean",
        direction.current > 0 ? "2deg" : "-2deg",
      );
    }

    function measure() {
      const railBox = rail.getBoundingClientRect();
      let end = railBox.right;
      if (credit) end = Math.min(end, credit.getBoundingClientRect().left - 8);
      limit = Math.max(0, end - railBox.left - button.offsetWidth);
      position.current = Math.min(position.current ?? limit * 0.48, limit);
      paint();
      schedule();
    }

    function schedule() {
      if (
        frame ||
        reduced ||
        document.hidden ||
        !limit ||
        (paused && !remaining)
      )
        return;
      button.dataset.walking = "true";
      frame = requestAnimationFrame(tick);
    }

    function tick(time: number) {
      frame = 0;
      const seconds = lastTime ? Math.min((time - lastTime) / 1000, 0.06) : 0;
      lastTime = time;
      const step = remaining
        ? Math.min(remaining, tapSpeed * seconds)
        : walkSpeed * seconds;
      const x = Math.max(
        0,
        Math.min(limit, position.current! + direction.current * step),
      );
      remaining = Math.max(0, remaining - step);
      position.current = x;
      if (
        (x === 0 && direction.current < 0) ||
        (x === limit && direction.current > 0)
      ) {
        direction.current *= -1;
        remaining = 0;
      }
      paint();
      schedule();
      if (!frame) {
        button.dataset.walking = "false";
        lastTime = 0;
      }
    }

    function nudge(sign: number) {
      direction.current = sign;
      const room = sign > 0 ? limit - position.current! : position.current!;
      remaining = Math.max(0, Math.min(tapDistance, room));
      if (reduced) {
        position.current! += sign * remaining;
        remaining = 0;
        paint();
      } else {
        schedule();
      }
    }

    function onPageClick(event: MouseEvent) {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !event.detail ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      if (
        target.closest("dialog, [aria-modal='true'], [contenteditable='true']")
      )
        return;
      if (
        !target.closest(".rg-edge") &&
        target.closest(
          "a, button, input, select, textarea, label, form, [role='button']",
        )
      )
        return;
      const box =
        picture && picture.contains(target)
          ? picture.getBoundingClientRect()
          : null;
      const middle = box
        ? box.left + box.width / 2
        : document.documentElement.clientWidth / 2;
      nudge(event.clientX < middle ? -1 : 1);
    }

    function onKey(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.stopPropagation();
      nudge(event.key === "ArrowLeft" ? -1 : 1);
    }

    function visibility() {
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
      button.dataset.walking = "false";
      if (!document.hidden) schedule();
    }

    function reducedStep() {
      if (reduced) {
        if (position.current === limit) direction.current = -1;
        if (position.current === 0) direction.current = 1;
        nudge(direction.current);
      }
    }

    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    if (picture) observer.observe(picture);
    observer.observe(button);
    if (credit) observer.observe(credit);
    document.addEventListener("click", onPageClick);
    document.addEventListener("visibilitychange", visibility);
    button.addEventListener("keydown", onKey);
    button.addEventListener("click", reducedStep);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      button.dataset.walking = "false";
      document.removeEventListener("click", onPageClick);
      document.removeEventListener("visibilitychange", visibility);
      button.removeEventListener("keydown", onKey);
      button.removeEventListener("click", reducedStep);
    };
  }, [credit, paused, reduced]);

  const action = reduced
    ? copy("移动小旅伴")
    : paused
      ? copy("继续旅伴漫步")
      : copy("暂停旅伴漫步");
  return (
    <div className="travel-companion-rail" ref={track}>
      <button
        ref={pet}
        type="button"
        className="travel-companion travel-companion--walking"
        aria-label={action}
        aria-keyshortcuts="ArrowLeft ArrowRight"
        title={action + copy(" · 也可用左右方向键移动")}
        onClick={() => {
          if (!reduced) setPaused((wasPaused) => !wasPaused);
        }}
      >
        <img src={image} alt="" draggable={false} />
      </button>
    </div>
  );
}
