// Route smoke check after the page-level code split (Beta, 2026-12-04).
// Every page now arrives as its own chunk, so this walks all routes and asserts
// that each one renders its content instead of stopping on the loading skeleton,
// and that no page throws along the way.
// Needs the backend on 8080 and the dev server on 5173.
// Usage: node verify-routes.cjs   (QA_OUTPUT sets the screenshot folder)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.QA_BROWSER || (fs.existsSync(EDGE) ? EDGE : undefined),
    headless: true,
  });
  const base = process.env.QA_BASE_URL || "http://localhost:5173";
  const output = path.resolve(process.env.QA_OUTPUT || "artifacts/routes");
  fs.mkdirSync(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(`${page.url()} :: ${error.message}`));

  const stamp = Date.now().toString().slice(-8);
  const account = {
    username: `route${stamp}`,
    email: `route${stamp}@example.com`,
    password: "Passw0rd!23",
  };

  // Waits until the lazy page replaced the skeleton and painted real content.
  const open = async (route, ready) => {
    await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    await page.locator(ready).first().waitFor({ timeout: 20000 });
    const fallback = await page.locator(".route-fallback").count();
    assert.equal(fallback, 0, `${route} should show content, not the loading skeleton`);
  };

  try {
    await open("/", ".home-page, .atlas-home, main");
    await open("/destinations", ".destination-grid");
    await open("/destinations/sanfang-qixiang", ".destination-facts dt");
    await open("/login", "form");
    await open("/register", "form");

    await page.goto(`${base}/register`, { waitUntil: "networkidle" });
    await page.getByLabel("用户名", { exact: true }).fill(account.username);
    await page.getByLabel("邮箱", { exact: true }).fill(account.email);
    await page.getByLabel("密码", { exact: true }).fill(account.password);
    await page.getByLabel("确认密码", { exact: true }).fill(account.password);
    await page.locator("form .button-primary").click();
    await page.waitForURL((url) => !url.pathname.startsWith("/register"), { timeout: 20000 });

    const tripId = await page.evaluate(async () => {
      const token = sessionStorage.getItem("min-roamer.token");
      const response = await fetch("/api/v1/trips", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: "路由冒烟",
          destination: "福州",
          startDate: "2026-12-10",
          endDate: "2026-12-11",
        }),
      });
      const payload = await response.json();
      if (payload.code !== 0) throw new Error(payload.message);
      return payload.data.id;
    });
    const userId = await page.evaluate(async () => {
      const token = sessionStorage.getItem("min-roamer.token");
      const response = await fetch("/api/v1/auth/me", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const payload = await response.json();
      return payload.data.id;
    });

    await open("/my", ".app-content section, .app-content article, .app-content h1");
    await open("/trips", ".trip-card, .trips-empty, main");
    await open("/trips/new", "form");
    await open(`/trips/${tripId}`, ".trip-detail-card, .trip-detail");
    await open("/people", ".app-content section, main");
    await open("/ai", ".ai-shell, .ai-page, main");
    await open("/profile", "form");
    await open(`/users/${userId}`, ".app-content section, main");

    await page.screenshot({ path: path.join(output, "routes-final.png"), fullPage: true });
    assert.deepEqual(errors, [], `no page errors expected, got: ${errors.join(" | ")}`);
    console.log(`routes ok -> ${output}`);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error("routes failed:", error.message);
  process.exit(1);
});
