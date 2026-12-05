# Beta performance: first load (2026-12-04)

Scope: the front end only. The goal set in the Beta plan was to stop shipping one
520 kB bundle to every visitor and to have numbers to show for it on 12/09.

## What changed

1. **Page-level code split.** Every page except the landing page is a
   `React.lazy` chunk in `src/App.tsx`. The landing page stays in the entry
   because it is the first thing a visitor sees - see the experiment below.
2. **Vendor split.** `vite.config.ts` maps framework, i18n, icons, http and
   leaflet into their own files. They change far less often than pages, so a
   release invalidates the page chunks and the browser reuses the rest.
3. **Skeleton instead of a blank gap.** `RouteFallback` keeps three bars in the
   content area while a chunk is on the wire, so the shell, sidebar and footer
   do not jump when the page arrives.
4. **`vite preview` proxies `/api`.** A production build can be rehearsed on
   4173 without a second origin, which is what 12/12 needs.

## Build output

| Bundle | Before (`ed355f3`) | After |
| --- | --- | --- |
| entry `index.js` | **520.36 kB** (gzip 165.88) | **47.39 kB** (gzip 20.61) |
| `vendor-react` | - | 169.16 kB (55.14) |
| `vendor-icons` | - | 108.40 kB (25.10) |
| `vendor-i18n` | - | 52.66 kB (16.44) |
| `vendor-http` | - | 51.44 kB (19.49) |
| `vendor-leaflet` | inside `TripMap` | 149.57 kB (43.35), still lazy |
| `TripMap.js` | 153.30 kB | 4.02 kB (+ leaflet chunk) |
| pages | - | 2.26 - 17.54 kB each |
| CSS | 127.35 kB (26.00) | 127.35 kB (26.00), unchanged |

The "chunk larger than 500 kB" warning is gone. No page ships another page's
code any more: `/trips/:id` no longer downloads `MyHomePage`, `/people` no longer
downloads the trip editor.

## Measured first load of `/`

Method: `vite preview` on the built files, Chromium 1440×900, three runs,
median reported, `transferSize` from the resource timing entries.

| Condition | FCP | LCP | DOMContentLoaded | Requests | Transferred |
| --- | --- | --- | --- | --- | --- |
| fast 3G (150 ms RTT, 1.6 Mbps) before | 1372 ms | 1372 ms | 1284 ms | 2 | 188 kB |
| fast 3G after | **1240 ms** | **1240 ms** | **1142 ms** | 6 | **157 kB** |
| local, before | 120 ms | 120 ms | 35 ms | 2 | 188 kB |
| local, after | 132 ms | 132 ms | 34 ms | 6 | 157 kB |

On a slow link the split is worth about **10% of LCP and 16% of bytes**; on a
warm local disk it is a wash, because more requests cost more than the saved
bytes. The real gain is caching: after the first visit only the 47 kB entry and
the current page chunk are re-fetched, and every other route is cheaper than it
was before.

## The experiment we reverted

Lazy-loading the landing page too made things **worse**, not better:

| fast 3G | FCP | LCP |
| --- | --- | --- |
| every page lazy | 1176 ms | **1428 ms** |
| landing page in the entry | 1240 ms | **1240 ms** |

The landing chunk could only start after the entry chunk had parsed, which cost
one extra round trip (about 190 ms here). That is why `HomePage` stays a static
import and only the other twelve pages are split.

## Next levers, not done here

- `@phosphor-icons/react` is 108 kB (25 kB gzip). About forty icons are used,
  each with all six weights. Importing per weight would cut most of it, but it
  touches twenty files owned by other modules, so it belongs in a separate PR.
- `axios` (51 kB) is the only http client; `fetch` would remove it, again a
  cross-module change.
- 127 kB of CSS is imported once in `main.tsx`, so every route pays for every
  page's styles. Moving the per-page files next to their pages would let Vite
  split them with the chunks.
- `echarts` and `@dnd-kit/core` are in `package.json` but nothing imports them.
  Removing them shortens installs; it does not change the bundle.

## How to reproduce

```bash
cd frontend
npm run build                                  # sizes above
npm run preview -- --port 4173                 # proxies /api to 8080
node scripts/verify-routes.cjs                 # all routes render, no skeleton left
node scripts/verify-trip-map.cjs               # map checks unchanged
```

The load numbers come from a throwaway script outside the repo (Playwright plus
CDP `Network.emulateNetworkConditions`); the build sizes and the route smoke test
are the parts that stay.
