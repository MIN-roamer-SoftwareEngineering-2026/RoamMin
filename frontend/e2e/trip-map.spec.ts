import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Browser,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { env } from "./env";

type Account = {
  username: string;
  email: string;
  password: string;
  token: string;
  userId: number;
};

type AuthPayload = {
  token: string;
  user: { id: number; username: string };
};

type ApiPayload<T> = {
  code: number;
  message: string;
  data: T;
};

type Trip = {
  id: number;
  title: string;
};

type TripPlace = {
  id: number;
  destinationId: string;
  dayIndex: number;
  sortOrder: number;
};

const ONE_DAY = [
  "sanfang-qixiang",
  "yantaishan",
  "gushan",
  "shangxiahang",
];

const TWO_DAY = [
  { destinationId: "sanfang-qixiang", dayIndex: 0, sortOrder: 0 },
  { destinationId: "gushan", dayIndex: 0, sortOrder: 1 },
  { destinationId: "yantaishan", dayIndex: 0, sortOrder: 2 },
  { destinationId: "west-lake-park", dayIndex: 1, sortOrder: 0 },
  { destinationId: "mawei-shipyard", dayIndex: 1, sortOrder: 1 },
];

let owner!: Account;
let outsider!: Account;
let oneDayTrip!: Trip;
let twoDayTrip!: Trip;
let emptyTrip!: Trip;

function headers(account: Account) {
  return { Authorization: `Bearer ${account.token}` };
}

async function requireOk(response: APIResponse, action: string) {
  if (!response.ok()) {
    const detail = await response.text();
    throw new Error(`${action} failed with HTTP ${response.status()}: ${detail}`);
  }
  return response;
}

async function register(
  request: APIRequestContext,
  prefix: string,
): Promise<Account> {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const username = `${prefix}${suffix}`;
  const email = `${username}@example.com`;
  const password = "MapE2E!2026";

  const response = await requireOk(
    await request.post(`${env.apiBase}/auth/register`, {
      data: { username, email, password },
    }),
    `Register ${prefix} account`,
  );
  const payload = (await response.json()) as ApiPayload<AuthPayload>;
  expect(payload.code, `Registration response for ${username}`).toBe(0);
  expect(payload.data.token, `JWT for ${username}`).toBeTruthy();
  return {
    username,
    email,
    password,
    token: payload.data.token,
    userId: payload.data.user.id,
  };
}

async function createTrip(
  request: APIRequestContext,
  account: Account,
  title: string,
) {
  const response = await requireOk(
    await request.post(`${env.apiBase}/trips`, {
      headers: headers(account),
      data: {
        title,
        destination: "福州",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
      },
    }),
    `Create trip "${title}"`,
  );
  const payload = (await response.json()) as ApiPayload<Trip>;
  expect(payload.code, `Create trip response for "${title}"`).toBe(0);
  return payload.data;
}

async function addPlace(
  request: APIRequestContext,
  account: Account,
  tripId: number,
  place: { destinationId: string; dayIndex: number; sortOrder: number },
) {
  const response = await requireOk(
    await request.post(`${env.apiBase}/trips/${tripId}/places`, {
      headers: headers(account),
      data: place,
    }),
    `Add ${place.destinationId} to trip ${tripId}`,
  );
  const payload = (await response.json()) as ApiPayload<TripPlace>;
  expect(payload.code, `Create place response for ${place.destinationId}`).toBe(
    0,
  );
  return payload.data;
}

async function openAs(browser: Browser, account: Account) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "zh-CN",
  });
  await context.addInitScript(
    ([token]) => {
      localStorage.setItem("min-roamer.language", "zh");
      sessionStorage.setItem("min-roamer.token", token);
    },
    [account.token] as const,
  );
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  return { context, page };
}

async function waitForMap(page: Page) {
  await expect(
    page.locator(".trip-map.leaflet-container"),
    "the trip detail page should create a Leaflet map",
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.locator(".trip-map-marker").first(),
    "the map should contain at least one marker",
  ).toBeVisible({ timeout: 20_000 });
  try {
    await page
      .locator(".leaflet-tile-loaded")
      .first()
      .waitFor({ state: "visible", timeout: 30_000 });
  } catch {
    throw new Error(
      "Leaflet rendered, but no map tile loaded. Check network access to the OpenStreetMap tile server.",
    );
  }
}

async function attachScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
) {
  const file = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  await testInfo.attach(name, { path: file, contentType: "image/png" });
}

async function dragStopToDay(page: Page, title: string, dayIndex: number) {
  const source = page.locator(`.trip-map-marker[title="${title}"]`);
  const target = page.locator(
    `.trip-map-day-targets button[data-trip-map-day="${dayIndex}"]`,
  );
  await expect(source).toBeVisible();
  await source.click();
  await expect(target).toBeEnabled();
  await expect(target).toBeVisible();

  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();
  expect(sourceBox).not.toBeNull();
  expect(targetBox).not.toBeNull();

  const startX = sourceBox!.x + sourceBox!.width / 2;
  const startY = sourceBox!.y + sourceBox!.height / 2;
  const endX = targetBox!.x + targetBox!.width / 2;
  const endY = targetBox!.y + targetBox!.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 20, startY + 12, { steps: 8 });
  await page.waitForTimeout(250);
  await page.mouse.move(endX, endY, { steps: 30 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

test.describe.serial("trip map planning", () => {
  test.beforeAll(async ({ request }) => {
    owner = await register(request, "mapowner");
    outsider = await register(request, "mapoutsider");
    const stamp = Date.now();

    oneDayTrip = await createTrip(request, owner, `地图一日路线 ${stamp}`);
    for (const [index, destinationId] of ONE_DAY.entries()) {
      await addPlace(request, owner, oneDayTrip.id, {
        destinationId,
        dayIndex: 0,
        sortOrder: index,
      });
    }

    twoDayTrip = await createTrip(request, owner, `地图两日路线 ${stamp}`);
    for (const place of TWO_DAY) {
      await addPlace(request, owner, twoDayTrip.id, place);
    }

    emptyTrip = await createTrip(request, owner, `地图空行程 ${stamp}`);
  });

  test("renders day routes, survives reload and supports theme and mobile layout", async ({
    browser,
  }, testInfo) => {
    const { context, page } = await openAs(browser, owner);
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    try {
      await page.goto(`${env.baseURL}/trips/${oneDayTrip.id}`, {
        waitUntil: "domcontentloaded",
      });
      await waitForMap(page);
      await expect(page.locator(".trip-map-marker")).toHaveCount(ONE_DAY.length);
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(1);
      await expect(page.locator(".trip-map-pin")).toHaveText([
        "1",
        "2",
        "3",
        "4",
      ]);
      await expect(page.locator(".trip-route-day")).toHaveCount(1);
      await expect(page.locator(".trip-route-row")).toHaveCount(ONE_DAY.length);
      await attachScreenshot(page, testInfo, "01-one-day-route");

      await page.locator(".trip-map-marker").nth(2).click();
      const thirdRow = page.locator(".trip-route-row").nth(2);
      await expect(thirdRow).toHaveAttribute("aria-pressed", "true");
      await expect(thirdRow).toContainText("鼓山");

      const firstRow = page.locator(".trip-route-row").first();
      await firstRow.click();
      await expect(firstRow).toHaveAttribute("aria-pressed", "true");
      await expect(thirdRow).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(".trip-map-marker.is-selected")).toHaveCount(1);

      await page.goto(`${env.baseURL}/trips/${twoDayTrip.id}`, {
        waitUntil: "domcontentloaded",
      });
      await waitForMap(page);
      await expect(page.locator(".trip-map-marker")).toHaveCount(TWO_DAY.length);
      await expect(page.locator(".trip-map-pin")).toHaveText([
        "1",
        "2",
        "3",
        "1",
        "2",
      ]);
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(2);
      const strokes = await page
        .locator(".leaflet-overlay-pane path")
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute("stroke")),
        );
      expect(strokes[0]).not.toBe(strokes[1]);
      await expect(page.locator(".trip-route-day")).toHaveCount(2);
      const orderBeforeReload = await page
        .locator(".trip-route-row")
        .allInnerTexts();
      await attachScreenshot(page, testInfo, "02-two-day-routes");

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForMap(page);
      const orderAfterReload = await page
        .locator(".trip-route-row")
        .allInnerTexts();
      expect(orderAfterReload, "route order must survive a reload").toEqual(
        orderBeforeReload,
      );
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(2);

      const pathGeometryBeforeMove = await page
        .locator(".leaflet-overlay-pane path")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("d")));
      const movedMarker = page.locator(
        '.trip-map-marker[title="鼓山"] .trip-map-pin',
      );
      const dayTwoMarker = page.locator(
        '.trip-map-marker[title="福州西湖公园"] .trip-map-pin',
      );
      const oldPinColor = await movedMarker.evaluate((node) =>
        node.style.getPropertyValue("--pin-color"),
      );
      const dayTwoColor = await dayTwoMarker.evaluate((node) =>
        node.style.getPropertyValue("--pin-color"),
      );
      expect(oldPinColor).not.toBe(dayTwoColor);

      await dragStopToDay(page, "鼓山", 1);
      const routeDays = page.locator(".trip-route-day");
      await expect(routeDays.nth(0)).toContainText("2 站");
      await expect(routeDays.nth(1)).toContainText("3 站");
      await expect(
        page.locator('.trip-map-marker[title="鼓山"] .trip-map-pin'),
      ).toHaveText("3");
      await expect
        .poll(() =>
          page
            .locator(".leaflet-overlay-pane path")
            .evaluateAll((nodes) =>
              nodes.map((node) => node.getAttribute("d")),
            ),
        )
        .not.toEqual(pathGeometryBeforeMove);
      await expect
        .poll(() =>
          page
            .locator('.trip-map-marker[title="鼓山"] .trip-map-pin')
            .evaluate((node) => node.style.getPropertyValue("--pin-color")),
        )
        .toBe(dayTwoColor);
      const orderAfterDrag = await page
        .locator(".trip-route-row")
        .allInnerTexts();
      await attachScreenshot(page, testInfo, "03-two-day-after-drag");

      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForMap(page);
      expect(
        await page.locator(".trip-route-row").allInnerTexts(),
        "cross-day order must survive a reload",
      ).toEqual(orderAfterDrag);
      await expect(page.locator(".trip-route-day").nth(0)).toContainText(
        "2 站",
      );
      await expect(page.locator(".trip-route-day").nth(1)).toContainText(
        "3 站",
      );
      await expect(
        page.locator('.trip-map-marker[title="鼓山"] .trip-map-pin'),
      ).toHaveText("3");

      await page.getByRole("button", { name: "浅色", exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(2);
      await attachScreenshot(page, testInfo, "04-two-day-light");

      await page.setViewportSize({ width: 390, height: 900 });
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
        )
        .toBeLessThanOrEqual(1);
      const mapWidth = await page
        .locator(".trip-map")
        .evaluate((node) => node.getBoundingClientRect().width);
      expect(mapWidth).toBeLessThan(390);
      await attachScreenshot(page, testInfo, "05-two-day-mobile");
      expect(pageErrors, "map pages should not raise uncaught errors").toEqual(
        [],
      );
    } finally {
      await context.close();
    }
  });

  test("shows an actionable placeholder for an empty plan", async ({
    browser,
  }, testInfo) => {
    const { context, page } = await openAs(browser, owner);
    try {
      await page.goto(`${env.baseURL}/trips/${emptyTrip.id}`, {
        waitUntil: "domcontentloaded",
      });
      const overlay = page.locator(".trip-places-overlay");
      await expect(overlay).toBeVisible();
      await expect(overlay).toContainText(
        "还没有地点：点地图上的 ＋，或用下方「添加地点」加入第一站。",
      );
      await expect(page.locator(".trip-map.leaflet-container")).toBeVisible();
      await expect(page.locator(".trip-map-marker")).toHaveCount(0);
      await expect(page.locator(".leaflet-overlay-pane path")).toHaveCount(0);
      await attachScreenshot(page, testInfo, "06-empty-placeholder");
    } finally {
      await context.close();
    }
  });

  test("rejects non-members from reading or changing the plan", async ({
    browser,
    request,
  }, testInfo) => {
    const placesUrl = `${env.apiBase}/trips/${twoDayTrip.id}/places`;
    const outsiderHeaders = headers(outsider);

    const read = await request.get(placesUrl, { headers: outsiderHeaders });
    expect(read.status(), "a non-member cannot read trip places").toBe(403);

    const write = await request.post(placesUrl, {
      headers: outsiderHeaders,
      data: {
        destinationId: "fudao",
        dayIndex: 0,
        sortOrder: 0,
      },
    });
    expect(write.status(), "a non-member cannot add a trip place").toBe(403);

    const { context, page } = await openAs(browser, outsider);
    try {
      await page.goto(`${env.baseURL}/trips/${twoDayTrip.id}`, {
        waitUntil: "domcontentloaded",
      });
      await expect(page.getByRole("alert")).toContainText(
        "该行程不存在，或你没有访问权限。",
      );
      await expect(page.locator(".trip-map")).toHaveCount(0);
      await attachScreenshot(page, testInfo, "07-non-member-denied");
    } finally {
      await context.close();
    }
  });
});
