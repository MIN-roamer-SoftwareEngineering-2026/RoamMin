# Issue #79 — Beta feature-completeness audit

Route-and-button audit of the Beta build, run on 2026-12-03 against
`main @ d321fcf` (after #97/#103/#105/#107 were merged). Evidence for #79.

## Environment

| Item | Value |
| --- | --- |
| Frontend | Vite dev server, `http://127.0.0.1:5173` (`frontend/vite.local.config.ts`, proxy → 18080) |
| Backend | Spring Boot jar on `:18080`, in-memory H2 (`jdbc:h2:mem:roammin`) |
| Browser | Microsoft Edge headless via `playwright-core` |
| Accounts | `owner_<stamp>` / `member_<stamp>` / `stranger_<stamp>`, password `Verify@2026` |
| Seed data | one published trip with two stops (day 1 / day 2), one member invite, one buddy post, one favorite, one empty trip |

The H2 database is in memory, so every run re-registers its accounts. `seed.json`
written next to the screenshots records that run's IDs and tokens.

## How to run

```bash
# backend on :18080 with JWT_SECRET, frontend vite on :5173
cd test/audit79
node audit.mjs           # seed + route matrix + button audit
node audit.mjs routes    # route matrix only
node audit.mjs clicks    # button audit only
```

`AUDIT_BASE`, `AUDIT_API`, `AUDIT_EDGE`, `AUDIT_OUT` override the defaults.
Output: `results.json`, `seed.json` and full-page screenshots.

## Coverage

| Role | Routes |
| --- | --- |
| anonymous | `/`, `/login`, `/register`, `/destinations`, `/destinations/:id`, unknown path |
| owner | `/`, `/my`, `/trips`, `/trips/new`, `/trips/:id` (with and without stops), `/destinations`, `/destinations/:id`, `/people`, `/users/:id`, `/profile`, `/ai`, unknown path |
| member | `/my`, `/trips`, `/trips/:id`, `/users/:ownerId` |
| stranger | `/trips/:id`, `/users/:ownerId` |
| owner @390px | `/`, `/my`, `/trips`, `/trips/:id`, `/destinations`, `/profile` |

31 route scenarios; every page also records its visible buttons and links.

## Results

- **No horizontal overflow** at 1440 px or 390 px (max `scrollWidth - innerWidth` = 0).
- **No page error** (`window.onerror`) on any route.
- **Permission behaviour is correct**: a stranger opening someone else's trip gets
  the designed "行程不可访问" state; a member sees the shared trip and its stops.
- **117 buttons clicked**, each in a fresh page load. 14 produced no visible change
  in the first pass; all 14 were re-checked and are **not dead buttons**:
  - already-selected tab / filter / carousel dot ("我的行程", "全部", "行程生成",
    carousel dots) — a no-op by design;
  - language button for the language already active ("中");
  - empty-form submit on `/login`, `/register` and the AI generator — the browser
    blocks submit on `required` fields, so the DOM does not change;
  - "Pause slideshow" — it swaps its own `aria-label`/icon, which the first-pass
    text snapshot did not capture.
- **No dead button found.**

## Known gaps confirmed by this run

| Finding | Evidence | Tracking issue |
| --- | --- | --- |
| Unknown paths are redirected to `/`; there is no 404 page | `shots/01-no-404-unknown-route-redirects-home.jpg` | #78 |
| `/destinations` falls back to local samples: anonymous gets 401, a signed-in user gets 404 from `/api/v1/destinations`; the page says so via the "本地样例数据" badge | `shots/02-destinations-sample-badge.jpg` | #76 |
| A trip without stops shows the map with "行程地点与地图将在这里展示" and offers no way to add a place, although the places API exists | `shots/03-trip-empty-no-add-place.jpg` | #63, #98 |
| Stranger permission state (correct behaviour, kept as evidence) | `shots/04-stranger-trip-denied.jpg` | — |
| 390 px trip detail | `shots/05-mobile-trip-detail-390.jpg` | — |
| 390 px `/my` | `shots/06-mobile-my-390.jpg` | — |

Also confirmed: the home page still logs the React `fetchPriority` warning on
every render (#73).

## Notes / limits

- Development builds mount React effects twice, so `/auth/me`, `/trips/mine` and
  friends appear twice in the network log; the production build does not.
- Map tiles are fetched from OpenStreetMap; a run without internet shows an empty
  map canvas, which is an environment limit, not a code defect (28 tile requests
  were issued and none failed on this machine).
- Screenshots were taken in Chinese (`min-roamer.language=zh`) and in the dark
  theme, which is the product default.
