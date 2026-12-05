import { useLayoutEffect, useRef } from "react";

type End = readonly [number, number];
const west: End = [17, 151],
  north: End = [205, 94],
  east: End = [501, 141],
  south: End = [291, 224];

function drawEdge(
  ctx: CanvasRenderingContext2D,
  a: End,
  b: End,
  bays: number,
  gate = -1,
) {
  const point = (t: number): End => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const polygon = (fill: string, ...points: End[]) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach((p) => ctx.lineTo(...p));
    ctx.closePath();
    ctx.fill();
  };
  for (let i = 0; i < bays; i++) {
    if (i === gate) continue;
    const [x, y] = point(i / bays),
      [u, v] = point((i + 1) / bays);
    for (const h of [9, 20]) {
      polygon(
        "#78563d",
        [x, y - h],
        [u, v - h],
        [u, v - h + 5],
        [x, y - h + 5],
      );
      polygon(
        "#d7b387",
        [x, y - h - 2],
        [u, v - h - 2],
        [u, v - h],
        [x, y - h],
      );
    }
  }
  for (let i = 0; i <= bays; i++) {
    const [x, y] = point(i / bays),
      h = 27 + (i % 3);
    polygon(
      "#34452736",
      [x - 4, y],
      [x + 5, y - 2],
      [x + 14, y + 3],
      [x + 4, y + 5],
    );
    polygon(
      "#ad8056",
      [x - 4, y - h],
      [x + 1, y - h + 2],
      [x + 1, y + 1],
      [x - 4, y - 1],
    );
    polygon(
      "#684b38",
      [x + 1, y - h + 2],
      [x + 6, y - h],
      [x + 6, y - 1],
      [x + 1, y + 1],
    );
    polygon(
      "#e4c59a",
      [x - 4, y - h],
      [x, y - h - 3],
      [x + 6, y - h],
      [x + 1, y - h + 2],
    );
  }
}

export function MeadowFence({ side }: { side: "back" | "front" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 520, 240);
    if (side === "back") {
      drawEdge(ctx, west, north, 4);
      drawEdge(ctx, north, east, 6);
    } else {
      drawEdge(ctx, west, south, 6, 3);
      drawEdge(ctx, south, east, 4);
    }
  }, [side]);
  return (
    <canvas
      aria-hidden="true"
      ref={canvas}
      className={"fg-fence fg-fence-" + side}
      width={520}
      height={240}
    />
  );
}
