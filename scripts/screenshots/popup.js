/*
 * Extension 2.0: renders the REAL popup (boost-autobook/ui/index.html) inside
 * the unpacked extension, with invented data, for the README, the site and the
 * Chrome Web Store. Nothing is retouched: re-run after a UI change.
 *
 *   node scripts/screenshots/popup.js [outDir] [--lang=he] [--dark]
 *
 * BoostApp is never contacted: every request to it gets an empty answer, so the
 * seeded state below is what the screens show. Same invented members, coaches
 * and lessons as android-app/tools/ui-harness.js (no real person can appear).
 * Writes popup-<view>.png at 400x600 CSS px, 2x.
 */
const fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../..");
const EXT = path.join(ROOT, "boost-autobook");
const args = process.argv.slice(2);
const OUT = path.resolve(args.find(a => !a.startsWith("--")) || path.join(ROOT, "docs/assets"));
const LANG = (args.find(a => a.startsWith("--lang=")) || "--lang=en").slice(7);
const DARK = args.includes("--dark");
const SUFFIX = (LANG === "en" ? "" : "-" + LANG) + (DARK ? "-dark" : "");
fs.mkdirSync(OUT, { recursive: true });

// ---- invented data, dated around today (as in the Android harness) ----------
const TZ = "Asia/Jerusalem";
const studioDate = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
const NOW = Date.now(), DAY = 864e5;
const at = (dOff, hm) => { const ds = studioDate(NOW + dOff * DAY); return { ds, ms: new Date(ds + "T" + hm + ":00+02:00").getTime(), wd: new Date(ds + "T12:00:00Z").getUTCDay() }; };
const a = at(0, "19:00"), b = at(2, "11:00"), c = at(4, "08:30");
const target = (o) => Object.assign({ bookedDates: [], classFilter: "", enabled: true, lastBookedActId: null, lastBookedDate: null, lastResult: null, mode: "weekly", recurrence: "weekly", skipDates: [], teacherFilter: "" }, o);
const SEED = {
  bsab_schema: 3, bsab_seen_version: "99.0.0", bsab_tour_done: true,
  bsab_config: { lang: LANG, theme: DARK ? "dark" : "light", companyNum: "100000", getUrl: "demo", studioConfirmed: true, autoBook: true, pollMinutes: 60 },
  bsab_auth: { loggedIn: true, checkedAt: NOW - 20 * 60e3, reason: "demo" },
  bsab_client: { clientId: "demo", companyNum: "100000", name: "Demo Member", photo: null, syncedAt: NOW - 20 * 60e3 },
  bsab_studio_window: { hours: 72, source: "schedule" },
  bsab_targets: [
    target({ id: "t1", classFilter: "FLEXIBILITY", time: "19:00", weekday: a.wd, bookedDates: [a.ds], lastBookedDate: a.ds,
      info: { className: "FLEXIBILITY", resolvedDate: a.ds, startAt: a.ms, status: "booked", registered: 11, capacity: 16, teacher: "Noa", found: true } }),
    target({ id: "t2", classFilter: "FUNCTIONAL", time: "11:00", weekday: b.wd, skipDates: [studioDate(NOW + 9 * DAY)],
      info: { className: "FUNCTIONAL", resolvedDate: b.ds, startAt: b.ms, openAt: b.ms - 72 * 36e5, status: "open", registered: 9, capacity: 16, teacher: "Dana", found: true } }),
    target({ id: "t3", classFilter: "STRENGTH", time: "08:30", weekday: c.wd,
      info: { className: "STRENGTH", resolvedDate: c.ds, startAt: c.ms, openAt: c.ms - 72 * 36e5, status: "waiting", registered: 3, capacity: 14, teacher: "Lior", found: true } }),
  ],
  bsab_subscription: { items: [{ name: "Monthly 12", monthly: { remaining: 7, max: 12 }, isFrozen: false, endDate: studioDate(NOW + 40 * DAY) }], syncedAt: NOW - 3600e3, source: "page" },
  bsab_registrations: { items: [{ className: "FLEXIBILITY", date: a.ds, time: "19:00", startAt: a.ms, bookingActId: 1234, teacher: "Noa", cancellation: "Can be cancelled until 18:00" }], syncedAt: NOW - 3600e3 },
  bsab_schedule: Object.fromEntries([[a.wd, "19:00", "FLEXIBILITY", "Noa"], [a.wd, "07:00", "SPINNING", "Avi"], [b.wd, "11:00", "FUNCTIONAL", "Dana"], [c.wd, "08:30", "STRENGTH", "Lior"]]
    .map(([weekday, time, className, teacher]) => [weekday + "|" + time + "|" + className, { weekday, time, className, teacher, lastSeen: NOW }])),
};
{ // 3 lessons a week for 5 months
  const months = {}, names = [["FLEXIBILITY", "Noa"], ["FUNCTIONAL", "Dana"], ["STRENGTH", "Lior"]];
  for (let i = 3; i < 150; i++) {
    const ds = studioDate(NOW - i * DAY), wd = new Date(ds + "T12:00:00Z").getUTCDay();
    if (![1, 3, 5].includes(wd)) continue;
    const [cn, tch] = names[(i / 2 | 0) % 3], ym = ds.slice(0, 7);
    (months[ym] = months[ym] || { rows: [], fetchedAt: NOW }).rows.push({ date: ds, weekday: wd, time: "19:00", className: cn, teacher: tch, studio: "Demo", status: i % 11 ? "attended" : "lateCancel", statusRaw: "", month: ym });
  }
  SEED.bsab_history = { months, backfillComplete: true, clientId: "demo" };
}

(async () => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "ab-popup-"));
  const ctx = await chromium.launchPersistentContext(prof, {
    channel: "chromium", headless: true, viewport: { width: 400, height: 600 }, deviceScaleFactor: 2, colorScheme: DARK ? "dark" : "light",
    locale: LANG === "en" ? "en-GB" : LANG, timezoneId: TZ,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  // A session cookie, so the engine's quick check doesn't read as "signed out".
  await ctx.addCookies([{ name: "BoostApp_session", value: "demo", domain: "app.boostapp.co.il", path: "/", secure: true, httpOnly: true, sameSite: "Lax", expires: Math.floor(NOW / 1000) + 86400 }]);
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.host === "app.boostapp.co.il") return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    if (u.host === "api.github.com") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ tag_name: "v2.0.0", assets: [] }) });
    return route.continue();
  });
  let sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  const id = new URL(sw.url()).host;
  await sw.evaluate(async (seed) => { await chrome.storage.local.clear(); await chrome.storage.local.set(seed); }, SEED);
  const errors = [];
  const ui = await ctx.newPage();
  ui.on("pageerror", e => errors.push(e.message));
  await ui.addInitScript(() => { try { localStorage.setItem("ab_setupDone", "1"); } catch (e) {} });
  await ui.goto(`chrome-extension://${id}/ui/index.html`);
  await ui.waitForTimeout(2500);
  // A What's new card may greet a fresh profile: close it.
  for (const sel of ['.sheet [data-a="close"]', ".sheet .close", ".scrim"]) { const el = ui.locator(sel).first(); if (await el.count()) { await el.click().catch(() => {}); await ui.waitForTimeout(400); } }
  // Seeded once more: the first sync may have rewritten auth/targets from the empty answers.
  await sw.evaluate(async (seed) => { await chrome.storage.local.set(seed); }, SEED);
  await ui.reload(); await ui.waitForTimeout(2000);
  const shot = async (name) => { await ui.waitForTimeout(800); await ui.screenshot({ path: path.join(OUT, `popup-${name}${SUFFIX}.png`) }); console.log("wrote popup-" + name + SUFFIX + ".png"); };
  const click = async (sel) => { const el = ui.locator(sel).first(); if (await el.count()) { await el.click(); return true; } errors.push("missing " + sel); return false; };
  await shot("agenda");
  await click('.seg [data-v="month"]'); await shot("month");
  await click('.seg [data-v="agenda"]');
  await click("#fab"); await ui.waitForTimeout(800); await shot("add");
  await ui.keyboard.press("Escape"); await ui.reload(); await ui.waitForTimeout(1500);
  await click('nav.bar [data-tab="sub"]'); await shot("subscription");
  await click('nav.bar [data-tab="history"]'); await ui.waitForTimeout(1500); await shot("history");
  await click('nav.bar [data-tab="settings"]'); await shot("settings");
  console.log(errors.length ? "Errors:\n" + errors.join("\n") : "No errors.");
  await ctx.close();
})();
