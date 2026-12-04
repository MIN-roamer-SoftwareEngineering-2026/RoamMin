// Browser regression script for the destination module (Team C).
// Usage: start the front-end dev server first, then run
//   node scripts/verify-destination.cjs
// Optional environment variables:
//   PLAYWRIGHT_MODULE  path to an installed playwright / playwright-core
//   QA_BROWSER         browser executable (defaults to the installed Edge)
//   QA_BASE_URL        defaults to http://127.0.0.1:5173
//   QA_OUTPUT          defaults to artifacts/destination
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
  const output = path.resolve(process.env.QA_OUTPUT || "artifacts/destination");
  fs.mkdirSync(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // With the backend down, /api/v1/destinations returns 500; that is the known fallback path, not a page error.
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("Failed to load resource")) {
      errors.push(message.text());
    }
  });

  // Screenshot helper: walk the page so lazy cover photos decode, then return to
  // the top and let the entrance animation finish before capturing.
  // scrollHeight is re-read every step because lazy images change page height.
  const settle = async () => {
    await page.evaluate(async () => {
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      let y = 0;
      while (y < document.body.scrollHeight) {
        window.scrollTo(0, y);
        await sleep(90);
        y += 600;
      }
      await Promise.all(
        Array.from(document.images)
          .filter((img) => !img.complete)
          .map(
            (img) =>
              new Promise((resolve) => {
                img.onload = img.onerror = resolve;
              }),
          ),
      );
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(800);
  };
  try {
    // 1. List page: every sample rendered
    await page.goto(`${base}/destinations`, { waitUntil: "networkidle" });
    await page.locator(".destination-card").first().waitFor();
    const cards = page.locator(".destination-card");
    // The sample list is expected to grow (issue #36 takes it from 8 to 9), so assert the floor
    // and compare the filtered views against this baseline instead of a hard-coded 8.
    const sampleCount = await cards.count();
    assert.ok(sampleCount >= 8, `list should render at least 8 sample destinations, got ${sampleCount}`);
    assert.equal(
      await page.locator(".destination-source-badge").innerText(),
      "本地样例数据",
      "sample badge should show while the places API is unavailable",
    );
    await page.getByRole("button", { name: "浅色", exact: true }).click();
    await settle();
    await page.screenshot({ path: path.join(output, "destinations-light.png"), fullPage: true });

    // 2. Keyword search
    // Selector stays structural because the accessible name follows the
    // "目的地 → 推荐地点" copy rename (#37 / #60).
    const search = page.locator(".destination-search input");
    await search.fill("鼓山");
    await page.waitForTimeout(120);
    assert.equal(await cards.count(), 1, 'searching "鼓山" should leave 1 result');
    assert.match(await cards.first().innerText(), /鼓山/);
    await settle();
    await page.screenshot({ path: path.join(output, "destinations-search.png"), fullPage: true });

    // 3. Category filter
    await search.fill("");
    await page.getByRole("button", { name: "人文古厝", exact: true }).click();
    await page.waitForTimeout(120);
    const heritageCount = await cards.count();
    assert.ok(
      heritageCount >= 3 && heritageCount < sampleCount,
      `heritage category should hold a subset of the samples, got ${heritageCount} of ${sampleCount}`,
    );
    const heritageLabels = await page.locator(".destination-cover-category").allInnerTexts();
    assert.ok(
      heritageLabels.every((label) => label.includes("人文古厝")),
      `every card in the heritage filter should be heritage, got ${heritageLabels.join(" / ")}`,
    );
    assert.match(
      await page.locator(".destination-count").innerText(),
      new RegExp(`当前显示 ${heritageCount} 个`),
      "the counter should match the number of filtered cards",
    );

    // 4. Empty state
    await search.fill("不存在的关键字");
    await page.locator(".destination-empty").waitFor();
    assert.match(await page.locator(".destination-empty").innerText(), /没有匹配的推荐地点/);
    await search.fill("");
    await page.getByRole("button", { name: "全部", exact: true }).click();

    // 5. Detail page
    await page.locator('a[href="/destinations/sanfang-qixiang"]').click();
    await page.waitForURL("**/destinations/sanfang-qixiang");
    // Pages load as their own chunk, so the detail content can arrive one frame
    // after the URL changes; wait for the facts list instead of reading it cold.
    await page.locator(".destination-facts dt").first().waitFor({ timeout: 15000 });
    // #60 removed the coordinate row, so pin the fact labels instead of a total count.
    const factLabels = await page.locator(".destination-facts dt").allInnerTexts();
    for (const label of ["地址", "开放时间", "门票", "建议时长", "最佳季节"]) {
      assert.ok(
        factLabels.some((text) => text.includes(label)),
        `detail page should show a ${label} fact, got ${factLabels.join(" / ")}`,
      );
    }
    assert.ok(
      factLabels.length >= 5,
      `detail page should show at least 5 facts, got ${factLabels.length}`,
    );
    assert.equal(await page.locator(".destination-highlights li").count(), 3);
    await settle();
    await page.screenshot({ path: path.join(output, "destination-detail.png"), fullPage: true });

    // 5b. Nearby recommendations: 3 cards, each carrying a straight-line distance
    const nearbyCards = page.locator(".destination-nearby .destination-card");
    assert.equal(await nearbyCards.count(), 3, "nearby section should suggest 3 destinations");
    assert.match(
      await nearbyCards.first().locator(".destination-cover-distance").innerText(),
      /公里/,
      "nearby cards should show their straight-line distance",
    );
    const distances = await nearbyCards
      .locator(".destination-cover-distance")
      .allInnerTexts();
    const parsed = distances.map((text) => Number(text.replace(/[^\d.]/g, "")));
    assert.ok(
      parsed.every((value, index) => index === 0 || value >= parsed[index - 1]),
      `nearby list should be sorted from close to far, got ${distances.join(" / ")}`,
    );
    await settle();
    await page.screenshot({ path: path.join(output, "destination-nearby.png"), fullPage: true });

    // 5c. Signed-out visitors are sent to the login page instead of the create-trip form
    assert.equal(
      await page.locator(".destination-detail-actions a.button-primary").getAttribute("href"),
      "/login",
      "the plan-a-trip button should point at /login while signed out",
    );

    // 6. Dark theme
    await page.getByRole("button", { name: "深色", exact: true }).click();
    await page.waitForTimeout(700);
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await settle();
    await page.screenshot({ path: path.join(output, "destination-detail-dark.png"), fullPage: true });
    await page.getByRole("button", { name: "浅色", exact: true }).click();

    // 7. English UI
    await page.goto(`${base}/destinations`, { waitUntil: "networkidle" });
    await page.locator(".language-switch button", { hasText: "EN" }).click();
    await page.waitForTimeout(700);
    // The English title is product copy and was rewritten once already (#67), so
    // assert the language rather than the wording: no CJK in title or card names.
    const enHeading = await page.locator(".destination-heading h1").innerText();
    assert.doesNotMatch(
      enHeading,
      /[\u4e00-\u9fff]/,
      `English UI should not show a Chinese page title, got ${enHeading}`,
    );
    const enCardTitle = await page.locator(".destination-card-body h3").first().innerText();
    assert.doesNotMatch(
      enCardTitle,
      /[\u4e00-\u9fff]/,
      `English UI should not show a Chinese card title, got ${enCardTitle}`,
    );
    await settle();
    await page.screenshot({ path: path.join(output, "destinations-en.png"), fullPage: true });
    await page.locator(".language-switch button", { hasText: "中" }).click();

    // 8. Mobile viewport: no horizontal scroll
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/destinations`, { waitUntil: "networkidle" });
    await page.locator(".destination-card").first().waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(overflow <= 1, `no horizontal overflow expected on mobile, actual ${overflow}px`);
    await settle();
    await page.screenshot({ path: path.join(output, "destinations-mobile.png"), fullPage: true });

    assert.deepEqual(errors, [], "no uncaught errors expected on the page");
    console.log(`destination module ok -> ${output}`);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
