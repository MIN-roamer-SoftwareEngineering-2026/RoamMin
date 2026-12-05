export type Point = { x: number; y: number };
export type Box = { left: number; top: number; right: number; bottom: number };
export type Waypoint = Point & { pause: boolean };

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function contains(r: Box, p: Point) {
  return r.left < p.x && p.x < r.right && r.top < p.y && p.y < r.bottom;
}

// The ends of a move can both be clear even when the middle crosses a fence.
function crossesBox(a: Point, b: Point, box: Box) {
  let enter = 0,
    exit = 1;
  for (const [start, end, low, high] of [
    [a.x, b.x, box.left, box.right],
    [a.y, b.y, box.top, box.bottom],
  ]) {
    const delta = end - start;
    if (delta === 0) {
      if (start <= low || start >= high) return false;
      continue;
    }
    const t0 = (low - start) / delta,
      t1 = (high - start) / delta;
    enter = Math.max(enter, Math.min(t0, t1));
    exit = Math.min(exit, Math.max(t0, t1));
    if (exit <= enter) return false;
  }
  return true;
}

/** Make a closed walk around the visible plots, including space for the whole sprite. */
export function planWalk(
  route: number[][],
  width: number,
  height: number,
  size: number,
  plots: Box[],
  hop: number,
): Waypoint[] {
  const half = size / 2 + 3;
  const above = size * 0.7 + hop + 3,
    below = size * 0.3 + 3;
  const limit = (p: Point) => ({
    x: clamp(p.x, half, width - half),
    y: clamp(p.y, above, height - below),
  });
  const targets = route.map(([x, y]) =>
    limit({ x: (width * x) / 100, y: (height * y) / 100 }),
  );
  if (!plots.length) return targets.map((p) => ({ ...p, pause: true }));
  const blocked = plots.map((r) => ({
    left: r.left - half,
    right: r.right + half,
    top: r.top - below,
    bottom: r.bottom + above,
  }));
  const nodes: Point[] = [];
  function add(raw: Point) {
    const p = limit(raw);
    if (
      !blocked.some((r) => contains(r, p)) &&
      !nodes.some((n) => distance(n, p) < 0.01)
    )
      nodes.push(p);
  }
  for (const r of [
    ...blocked,
    { left: 0, right: width, top: 0, bottom: height },
  ]) {
    for (const x of [r.left, r.right]) {
      for (const y of [r.top, r.bottom]) add({ x, y });
      for (const t of targets) add({ x, y: clamp(t.y, r.top, r.bottom) });
    }
    for (const y of [r.top, r.bottom]) {
      for (const t of targets) add({ x: clamp(t.x, r.left, r.right), y });
    }
  }
  targets.forEach(add);
  if (!nodes.length) return [];

  const edges = nodes.map(() => [] as { to: number; cost: number }[]);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (blocked.some((r) => crossesBox(nodes[i], nodes[j], r))) continue;
      const cost = distance(nodes[i], nodes[j]);
      edges[i].push({ to: j, cost });
      edges[j].push({ to: i, cost });
    }
  }
  const start = nodes.reduce(
    (best, p, i) =>
      distance(p, targets[0]) < distance(nodes[best], targets[0]) ? i : best,
    0,
  );
  const walk: Waypoint[] = [{ ...nodes[start], pause: true }];
  let at = start;
  function walkToward(target: Point, preferAnother = false) {
    const costs = nodes.map(() => Infinity),
      previous = nodes.map(() => -1);
    const visited = new Set<number>();
    costs[at] = 0;
    for (;;) {
      let next = -1;
      for (let i = 0; i < nodes.length; i++) {
        if (
          !visited.has(i) &&
          Number.isFinite(costs[i]) &&
          (next < 0 || costs[i] < costs[next])
        )
          next = i;
      }
      if (next < 0) break;
      visited.add(next);
      for (const { to, cost } of edges[next]) {
        if (costs[next] + cost < costs[to]) {
          costs[to] = costs[next] + cost;
          previous[to] = next;
        }
      }
    }
    let best = at,
      nearest = Infinity;
    for (const i of visited) {
      if (preferAnother && distance(nodes[i], nodes[at]) < size * 0.65)
        continue;
      const d = distance(nodes[i], target);
      if (d < nearest) {
        best = i;
        nearest = d;
      }
    }
    const path: number[] = [];
    for (let i = best; i !== at; i = previous[i]) path.push(i);
    for (const i of path.reverse())
      walk.push({ ...nodes[i], pause: i === best });
    at = best;
  }
  targets.slice(1).forEach((t) => walkToward(t));
  if (walk.length === 1) walkToward(targets[0], true);
  walkToward(nodes[start]);
  if (walk.length > 1) walk.pop(); // The animation loops back to the first point.
  return walk;
}
