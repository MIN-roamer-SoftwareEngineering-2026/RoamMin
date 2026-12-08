// Check for the trip map (Issue #64, Team C, 12/01).
// Needs the backend on 8080 and the front-end dev server on 5173.
// Usage: node verify-trip-map.cjs   (QA_OUTPUT sets the screenshot folder)
//
// The plan editor (#63) is not merged yet, so the stops are seeded through the
// places API with the session token; the check then exercises what the map and
// the route list actually render.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

const ONE_DAY = ["sanfang-qixiang", "yantaishan", "gushan", "shangxiahang"];
const TWO_DAY = [
  { destinationId: "sanfang-qixiang", dayIndex: 0 },
  { destinationId: "gushan", dayIndex: 0 },
  { destinationId: "yantaishan", dayIndex: 0 },
  { destinationId: "west-lake-park", dayIndex: 1 },
  { destinationId: "mawei-shipyard", dayIndex: 1 },
];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.QA_BROWSER || (fs.existsSync(EDGE) ? EDGE : undefined),
    headless: true,
  });
  const base = process.env.QA_BASE_URL || "http://localhost:5173";
  const output = path.resolve(process.env.QA_OUTPUT || "artifacts/trip-map");
  fs.mkdirSync(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const seedTrip = async (title, places) =>
    page.evaluate(
      async ({ title, places }) => {
        const token = sessionStorage.getItem("min-roamer.token");
        const request = async (method, url, body) => {
          const response = await fetch(`/api/v1${url}`, {
            method,
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
          });
          const payload = await response.json();
          if (payload.code !== 0) throw new Error(`${method} ${url}: ${payload.message}`);
          return payload.data;
        };
        const trip = await request("POST", "/trips", {
          title,
          destination: "福州",
          startDate: "2026-12-10",
          endDate: "2026-12-12",
        });
        let sortOrder = 0;
        let lastDay = null;
        for (const place of places) {
          if (place.dayIndex !== lastDay) {
            sortOrder = 0;
            lastDay = place.dayIndex;
          }
          await request("POST", `/trips/${trip.id}/places`, {
            destinationId: place.destinationId,
            dayIndex: place.dayIndex,
            sortOrder: sortOrder++,
          });
        }
        return trip.id;
      },
      { title, places },
    );

  try {
    const stamp = Date.now().toString().slice(-8);
    const account = { username: `map${stamp}`, email: `map${stamp}@example.com`, password: "Passw0rd!23" };

    await page.goto(base, { waitUntil: "networkidle" });
    const session = await page.evaluate(async (input) => {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const payload = await response.json();
      if (payload.code !== 0) throw new Error(payload.message);
      return payload.data;
    }, account);
    await page.evaluate((token) => sessionStorage.setItem("min-roamer.token", token), session.token);

    const oneDayId = await seedTrip("地图一日路线", ONE_DAY.map((destinationId) => ({ destinationId, dayIndex: 0 })));
    const twoDayId = await seedTrip("地图两日路线", TWO_DAY);
    const emptyId = await seedTrip("地图空行程", []);

    // 1. One day, four stops: one marker per stop, one polyline, numbered 1-4.
    await page.goto(`${base}/trips/${oneDayId}`, { waitUntil: "networkidle" });
    await page.locator(".trip-map.leaflet-container").waitFor({ timeout: 20000 });
    await page.locator(".trip-map-marker").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(600);

    assert.equal(await page.locator(".trip-map-marker").count(), ONE_DAY.length, "one marker per stop");
    assert.equal(
      (await page.locator(".leaflet-overlay-pane path").count()),
      1,
      "a single day should draw a single route",
    );
    assert.deepEqual(
      await page.locator(".trip-map-pin").allInnerTexts(),
      ["1", "2", "3", "4"],
      "markers are numbered by their order inside the day",
    );
    assert.match(
      await page.locator(".trip-detail-places h2").innerText(),
      /4 个地点/,
      "the heading should carry the stop count",
    );
    assert.equal(await page.locator(".trip-route-day").count(), 1, "one day group in the route list");
    assert.equal(await page.locator(".trip-route-row").count(), ONE_DAY.length, "one row per stop");
    await page.screenshot({ path: path.join(output, "01-one-day-route.png"), fullPage: true });

    // 2. Marker click highlights the matching row.
    await page.locator(".trip-map-marker").nth(2).click();
    const thirdRow = page.locator(".trip-route-row").nth(2);
    assert.equal(await thirdRow.getAttribute("aria-pressed"), "true", "the clicked marker selects its row");
    assert.ok(
      (await thirdRow.getAttribute("class")).includes("is-selected"),
      "the selected row gets the highlight class",
    );
    assert.match(await thirdRow.innerText(), /鼓山/, "the highlight lands on the matching stop");

    // 3. Row click drives the map: the marker picks up the selected state.
    const firstRow = page.locator(".trip-route-row").first();
    await firstRow.click();
    await page.waitForTimeout(200);
    assert.equal(await firstRow.getAttribute("aria-pressed"), "true", "the clicked row becomes selected");
    assert.equal(
      await thirdRow.getAttribute("aria-pressed"),
      "false",
      "the previous selection is released",
    );
    assert.equal(
      await page.locator(".trip-map-marker.is-selected").count(),
      1,
      "exactly one marker carries the selected state",
    );

    // 4. Two days: two routes, different colours, markers renumbered per day.
    await page.goto(`${base}/trips/${twoDayId}`, { waitUntil: "networkidle" });
    await page.locator(".trip-map-marker").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(600);
    assert.equal(await page.locator(".trip-map-marker").count(), TWO_DAY.length, "one marker per stop");
    assert.deepEqual(
      await page.locator(".trip-map-pin").allInnerTexts(),
      ["1", "2", "3", "1", "2"],
      "numbering restarts on the second day",
    );
    const paths = page.locator(".leaflet-overlay-pane path");
    assert.equal(await paths.count(), 2, "two days should draw two routes");
    const strokes = await paths.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("stroke")),
    );
    assert.notEqual(strokes[0], strokes[1], "each day gets its own colour");
    assert.equal(await page.locator(".trip-route-day").count(), 2, "two day groups in the route list");
    assert.match(
      await page.locator(".trip-route-day-head").first().innerText(),
      /3 站[\s\S]*直线约 \d+(\.\d+)? 公里/,
      "each day reports its stop count and straight-line length",
    );
    assert.equal(
      await page.locator(".trip-route-day-km").count(),
      2,
      "both days with two or more located stops show a distance",
    );
    await page.screenshot({ path: path.join(output, "02-two-day-routes.png"), fullPage: true });

    // 5. The light theme keeps the same routes and does not wash the pins out.
    await page.getByRole("button", { name: "浅色", exact: true }).click();
    await page.waitForTimeout(700);
    assert.equal(
      await page.locator(".leaflet-overlay-pane path").count(),
      2,
      "switching the theme must not drop the routes",
    );
    await page.screenshot({ path: path.join(output, "03-two-day-light.png"), fullPage: true });

    // 6. An empty trip keeps the map on screen (#97) with an explanatory overlay.
    await page.goto(`${base}/trips/${emptyId}`, { waitUntil: "networkidle" });
    await page.locator(".trip-map.leaflet-container").waitFor({ timeout: 20000 });
    await page.locator(".trip-places-overlay").waitFor({ timeout: 20000 });
    assert.equal(await page.locator(".trip-map-marker").count(), 0, "an empty plan draws no markers");
    assert.equal(
      await page.locator(".leaflet-overlay-pane path").count(),
      0,
      "an empty plan draws no route",
    );
    assert.match(
      await page.locator(".trip-places-overlay").innerText(),
      /还没有地点[\s\S]*添加地点/,
      "the overlay explains what is missing",
    );
    assert.equal(
      await page.locator(".trip-route-panel").count(),
      1,
      "the route column keeps its place beside the map",
    );
    await page.screenshot({ path: path.join(output, "04-empty-map-overlay.png"), fullPage: true });

    // 6b. The overlay is readable on both themes, not only on the dark one.
    const overlayContrast = await page.evaluate(() => {
      const overlay = document.querySelector(".trip-places-overlay");
      if (!overlay) return null;
      const style = getComputedStyle(overlay);
      return { background: style.backgroundColor, color: style.color };
    });
    assert.notEqual(overlayContrast, null, "the overlay must exist to be measured");
    assert.doesNotMatch(
      overlayContrast.background,
      /rgba\(9, 15, 22, 0\.55\)/,
      "the light theme must not reuse the dark scrim",
    );
    await page.getByRole("button", { name: "深色", exact: true }).click();
    await page.waitForTimeout(700);
    assert.equal(
      await page.locator(".trip-places-overlay").count(),
      1,
      "the overlay survives a theme switch",
    );
    await page.screenshot({ path: path.join(output, "04b-empty-map-overlay-dark.png"), fullPage: true });
    await page.getByRole("button", { name: "浅色", exact: true }).click();
    await page.waitForTimeout(400);

    // 6c. Empty plans retain both ways of adding the first stop: the visible
    // CTA and the map's interactive + markers. This protects the Issue #63
    // entry point as well as the map-planning affordance.
    assert.equal(
      await page.getByRole("button", { name: "添加地点", exact: true }).count(),
      1,
      "an editable empty plan exposes an add-place CTA",
    );
    assert.equal(
      await page.locator(".trip-map-candidate.leaflet-interactive").count(),
      9,
      "all candidate markers in an empty plan are interactive",
    );
    await page.getByRole("button", { name: "添加地点", exact: true }).click();
    await page.locator(".trip-map-marker").waitFor({ timeout: 20000 });
    assert.equal(
      await page.locator(".trip-map-marker").count(),
      1,
      "the empty-plan CTA adds its selected place to day one",
    );

    // 7. Narrow screens stack the list above the map and never scroll sideways.
    await page.goto(`${base}/trips/${twoDayId}`, { waitUntil: "networkidle" });
    await page.locator(".trip-map-marker").first().waitFor({ timeout: 20000 });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(overflow <= 1, `no horizontal overflow on mobile, got ${overflow}px`);
    const mapWidth = await page.locator(".trip-map").evaluate((node) => node.getBoundingClientRect().width);
    assert.ok(mapWidth < 390, `the map should fit the viewport, got ${mapWidth}px`);
    await page.screenshot({ path: path.join(output, "05-two-day-mobile.png"), fullPage: true });

    assert.deepEqual(errors, [], "no uncaught page errors expected");
    console.log(`trip map ok -> ${output}`);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
