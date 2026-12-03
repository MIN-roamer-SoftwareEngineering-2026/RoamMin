// Issue #79 — full-route audit for the Beta build.
//
// Seeds three accounts (owner / member / stranger) plus a trip with two stops,
// an invite, a buddy post and a favorite, then:
//   1. visits every route as every role and records HTTP status, console errors,
//      placeholder copy, horizontal overflow and screenshots;
//   2. clicks every visible, enabled button in a fresh page load and records
//      whether anything visible changed (weak detector — re-check candidates
//      before filing a dead-button bug).
//
// Usage: node audit.mjs [all|routes|clicks]
// Requires: backend on :18080, Vite on :5173, playwright-core + Edge installed.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// playwright-core is not a repo dependency (no root package.json); point
// AUDIT_PW at an installed copy, or install it with `npm i --no-save playwright-core`.
const pw = await import(
  process.env.AUDIT_PW ? pathToFileURL(path.resolve(process.env.AUDIT_PW, 'index.mjs')).href : 'playwright-core'
);
const { chromium } = pw.default ?? pw;

const BASE = process.env.AUDIT_BASE ?? 'http://127.0.0.1:5173';
const API = process.env.AUDIT_API ?? 'http://127.0.0.1:18080/api/v1';
const EDGE = process.env.AUDIT_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = process.env.AUDIT_OUT ?? path.resolve('.audit79');
const PHASE = process.argv[2] ?? 'all';
const PASSWORD = 'Verify@2026';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(url, { method = 'GET', token, body } = {}) {
  const res = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json).slice(0, 160)}`);
  return json.data;
}

async function seed() {
  const stamp = String(Date.now()).slice(-6);
  const account = async (prefix) => {
    const body = { username: `${prefix}_${stamp}`, email: `${prefix}_${stamp}@example.com`, password: PASSWORD, nickname: prefix };
    const data = await call('/auth/register', { method: 'POST', body });
    return { ...body, id: data.user.id, token: data.token };
  };
  const owner = await account('owner');
  const member = await account('member');
  const stranger = await account('stranger');
  const trip = await call('/trips', {
    method: 'POST', token: owner.token,
    body: { title: `福州周末漫游 ${stamp}`, destination: '福州', startDate: '2026-12-12', endDate: '2026-12-13' },
  });
  await call(`/trips/${trip.id}/publish`, { method: 'PUT', token: owner.token });
  for (const [destinationId, dayIndex] of [['sanfang-qixiang', 0], ['yantaishan', 1]]) {
    await call(`/trips/${trip.id}/places`, { method: 'POST', token: owner.token, body: { destinationId, dayIndex, sortOrder: 0 } });
  }
  await call(`/trips/${trip.id}/members`, { method: 'POST', token: owner.token, body: { username: member.username } });
  await call('/buddy', {
    method: 'POST', token: owner.token,
    body: { title: `周末去平潭看海 ${stamp}`, destination: '平潭', travelDate: '2026-12-19', description: '租车环岛，想找同伴分摊油费。' },
  });
  await call(`/trips/${trip.id}/favorite`, { method: 'POST', token: member.token });
  const empty = await call('/trips', {
    method: 'POST', token: owner.token,
    body: { title: '空行程：待规划', destination: '福州', startDate: '2026-12-20', endDate: '2026-12-21' },
  });
  return { stamp, accounts: { owner, member, stranger }, tripId: trip.id, emptyTripId: empty.id };
}

async function login(page, account) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type=email]').fill(account.email);
  await page.locator('input[type=password]').fill(account.password);
  await page.locator('button.button-primary.full-width').click();
  await page.waitForSelector('#tab-trips', { timeout: 25000 });
}

function watch(page, bucket) {
  page.on('console', (m) => m.type() === 'error' && bucket.consoleErrors.push(m.text().slice(0, 240)));
  page.on('pageerror', (e) => bucket.pageErrors.push(String(e).slice(0, 240)));
  page.on('response', (r) => r.status() >= 400 && bucket.http.push(`${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`));
}

async function snapshot(page) {
  return page.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    return {
      url: location.pathname + location.search,
      text: main.innerText.replace(/\s+/g, ' ').trim(),
      dialogs: [...document.querySelectorAll('dialog[open]')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()).join('|'),
      alerts: [...document.querySelectorAll('[role=alert]')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()).join('|'),
      theme: document.documentElement.dataset.theme ?? '',
      lang: document.documentElement.lang,
      overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      buttons: [...document.querySelectorAll('button')].map((b) => ({
        text: (b.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        disabled: b.disabled,
        visible: b.getBoundingClientRect().width > 0 && getComputedStyle(b).visibility !== 'hidden',
      })),
    };
  });
}

async function visit(page, route, bucket) {
  try {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(900);
    return { route, ok: true, ...bucket, ...(await snapshot(page)) };
  } catch (e) {
    return { route, ok: false, error: String(e).slice(0, 240), ...bucket };
  }
}

async function clickEveryButton(page, route, name, findings) {
  const count = await page.evaluate(() => document.querySelectorAll('button').length);
  for (let index = 0; index < count; index += 1) {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await sleep(500);
    const buttons = page.locator('button:visible');
    if (index >= (await buttons.count())) break;
    const target = buttons.nth(index);
    if (await target.isDisabled().catch(() => true)) continue;
    const label = ((await target.innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 50)
      || (await target.getAttribute('aria-label').catch(() => '')) || '(icon)';
    const before = await snapshot(page);
    const net = [];
    const onResponse = (r) => net.push(`${r.status()} ${new URL(r.url()).pathname}`);
    page.on('response', onResponse);
    let clicked = true;
    try { await target.click({ timeout: 5000 }); } catch { clicked = false; }
    await sleep(1000);
    const after = await snapshot(page);
    page.off('response', onResponse);
    const changed = before.url !== after.url || before.text !== after.text || before.dialogs !== after.dialogs
      || before.alerts !== after.alerts || before.theme !== after.theme || before.lang !== after.lang;
    if (!clicked || !changed) {
      await page.screenshot({ path: path.join(OUT, `nochange-${name}-${index}.png`), fullPage: true }).catch(() => {});
      findings.push({ page: name, route, label, clicked, changed, net });
    }
  }
  console.log(`clicks ${name}: ${count} buttons`);
}

fs.mkdirSync(OUT, { recursive: true });
const seedData = await seed();
fs.writeFileSync(path.join(OUT, 'seed.json'), JSON.stringify(seedData, null, 2));
console.log('seeded', seedData.stamp, 'trip', seedData.tripId, 'empty', seedData.emptyTripId);

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const routes = [];
const findings = [];
const desktop = { width: 1440, height: 900 };
const roles = {
  anon: [['/', 'home'], ['/login', 'login'], ['/register', 'register'], ['/destinations', 'destinations'],
    ['/destinations/sanfang-qixiang', 'destination-detail'], ['/nope-page', 'not-found']],
  owner: [['/', 'home'], ['/my', 'my'], ['/trips', 'trips'], ['/trips/new', 'trip-new'],
    [`/trips/${seedData.tripId}`, 'trip-detail'], [`/trips/${seedData.emptyTripId}`, 'trip-detail-empty'],
    ['/destinations', 'destinations'], ['/destinations/sanfang-qixiang', 'destination-detail'],
    ['/people', 'people'], [`/users/${seedData.accounts.member.id}`, 'public-user'], ['/profile', 'profile'],
    ['/ai', 'ai'], ['/nope-page', 'not-found']],
  member: [['/my', 'my'], ['/trips', 'trips'], [`/trips/${seedData.tripId}`, 'trip-detail'],
    [`/users/${seedData.accounts.owner.id}`, 'public-user']],
  stranger: [[`/trips/${seedData.tripId}`, 'trip-detail'], [`/users/${seedData.accounts.owner.id}`, 'public-user']],
};

try {
  if (PHASE !== 'clicks') {
    for (const [role, list] of Object.entries(roles)) {
      const context = await browser.newContext({ viewport: desktop, locale: 'zh-CN' });
      await context.addInitScript(() => localStorage.setItem('min-roamer.language', 'zh'));
      const page = await context.newPage();
      const bucket = { consoleErrors: [], pageErrors: [], http: [] };
      watch(page, bucket);
      if (role !== 'anon') await login(page, seedData.accounts[role]);
      for (const [route, name] of list) {
        bucket.consoleErrors = []; bucket.pageErrors = []; bucket.http = [];
        const entry = await visit(page, route, bucket);
        const shot = `${role}-${name}.png`;
        await page.screenshot({ path: path.join(OUT, shot), fullPage: true }).catch(() => {});
        routes.push({ role, viewport: 'desktop', ...entry, shot });
        console.log(`route ${role}/${name} ${entry.url} http=${entry.http.length} overflow=${entry.overflowX}`);
      }
      await context.close();
    }
    for (const [route, name] of [['/', 'home'], ['/my', 'my'], ['/trips', 'trips'],
      [`/trips/${seedData.tripId}`, 'trip-detail'], ['/destinations', 'destinations'], ['/profile', 'profile']]) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
      await context.addInitScript(() => localStorage.setItem('min-roamer.language', 'zh'));
      const page = await context.newPage();
      const bucket = { consoleErrors: [], pageErrors: [], http: [] };
      watch(page, bucket);
      await login(page, seedData.accounts.owner);
      const entry = await visit(page, route, bucket);
      const shot = `owner-${name}-mobile390.png`;
      await page.screenshot({ path: path.join(OUT, shot), fullPage: true }).catch(() => {});
      routes.push({ role: 'owner', viewport: 'mobile390', ...entry, shot });
      await context.close();
    }
  }

  if (PHASE !== 'routes') {
    const context = await browser.newContext({ viewport: desktop, locale: 'zh-CN' });
    await context.addInitScript(() => localStorage.setItem('min-roamer.language', 'zh'));
    const page = await context.newPage();
    page.on('filechooser', () => {});
    await login(page, seedData.accounts.owner);
    for (const [route, name] of [['/my', 'my'], ['/trips', 'trips'], ['/trips/new', 'trip-new'],
      [`/trips/${seedData.tripId}`, 'trip-detail'], ['/destinations', 'destinations'],
      ['/destinations/sanfang-qixiang', 'destination-detail'], ['/people', 'people'],
      [`/users/${seedData.accounts.member.id}`, 'public-user'], ['/profile', 'profile'], ['/ai', 'ai']]) {
      await clickEveryButton(page, route, name, findings);
    }
    await context.close();
  }
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ routes, findings }, null, 2));
console.log(`\nroutes=${routes.length} suspicious-clicks=${findings.length}`);
for (const f of findings) console.log(`! ${f.page} "${f.label}"`);
