/*
 * Auto-Book for Android: runs the phone screens and the REAL engine in desktop
 * Chromium at phone size, with fake Android bridges and invented data, so the
 * app can be checked without a phone. BoostApp itself is never contacted:
 * every request to it gets an empty answer.
 *
 *   node android-app/tools/ui-harness.js [outDir] [--lang=he] [--dark]
 *
 * Writes screenshots of each screen to outDir and prints console errors.
 */
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const MOCK_PPL = [
  { id: 1, name: "Dana Cohen", image: "https://app.boostapp.co.il/camera/uploads/small/p1.jpg" },
  { id: 2, name: "Avi Levi", image: null },
  { id: 3, name: "Noa Mizrahi", image: "https://app.boostapp.co.il/camera/uploads/small/p2.jpg" },
  { id: 4, name: "Yossi Peretz", image: "https://app.boostapp.co.il/camera/uploads/small/missing.jpg" },
  { id: 5, name: "Maya Friedman", image: null }
];
const ROOT = path.resolve(__dirname, "../..");
const UI = path.join(ROOT, "android-app/app/src/main/assets/ui");
const ENG = path.join(ROOT, "android-app/app/src/main/assets/engine");
const EXT = path.join(ROOT, "boost-autobook");
const args = process.argv.slice(2);
const OUT = path.resolve(args.find(a => !a.startsWith("--")) || "harness-out");
const LANG = (args.find(a => a.startsWith("--lang=")) || "--lang=en").slice(7);
const DARK = args.includes("--dark");
const FRESH = args.includes("--fresh");
const SAMSUNG = args.includes("--samsung"); // non-Pixel phone: Phone setup shows the maker's extra battery step
const BETA = args.includes("--beta"); // testers' beta build (tester rollout, 8 Dec 2026): Fitbit/Calendar hidden, beta What's new
const HIDE_PLANS = args.includes("--noplans");
const SIGNOUT = args.includes("--signout"); // Sign out, sign back in, check the tabs are drawn (build 37), then stop
const HISTNEW = args.includes("--histnew"); // History: saved list at once, slow BoostApp check brings one new lesson (build 39)
let HIST_OPENED = false; // the new lesson "happens" once History is opened
const CANCELLED = args.includes("--cancelled"); // a one-off lesson cancelled after it was booked, 0 lessons left (25 Dec 2026), then stop
const SEASONS = args.includes("--seasons"); // seasonal themes (15 Dec 2026): one screen per theme at a pretend date, then stop
const STORY = args.includes("--story"); // training story (23 Dec 2026): balloon, every page, Stats periods, picture, then stop
const CARD = args.includes("--card"); // participant card (25 Dec 2026): photo, lessons together, nobody shared, you, Back, then stop
const MOTION = args.includes("--motion"); // screen motion (30 Dec 2026): hurried taps, Back mid-way, groups opened and closed; nothing may be left behind, then stop
const UNDERWAY = args.includes("--underway"); // the lesson you are in, after Home stopped listing it (1 Jan 2027), then stop
const NEWS = args.includes("--news"); // What's new cards (23 Dec 2026): after an update, every card, swipe, ×, Back, Show me, Earlier updates, then stop
const VIEW = (([w, h]) => ({ width: +w, height: +h }))(((args.find(a => a.startsWith("--view=")) || "--view=412x915").slice(7)).split("x")); // e.g. --view=400x600, the Chrome popup
const DUMP = args.includes("--dump"); // also save each screen's DOM, for drafts // first run: welcome, then phone setup
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { js: "application/javascript", css: "text/css", html: "text/html", json: "application/json", png: "image/png", svg: "image/svg+xml" };
function file(p) {
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) return null;
  let body = fs.readFileSync(p);
  if (path.basename(p) === "history.html") // same filter as app/build.gradle.kts
    body = Buffer.from(body.toString().replace("<head>", '<head>\n<script src="../ui/platform-ui.js"></script>'));
  return { status: 200, contentType: TYPES[path.extname(p).slice(1)] || "application/octet-stream", body };
}
const requests = [];

// ---- invented data, dated around today -------------------------------------
const TZ = "Asia/Jerusalem";
function studioDate(ms) { return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms); }
const NOW = Date.now(), DAY = 864e5;
const at = (dOff, hm) => { const ds = studioDate(NOW + dOff * DAY); return { ds, ms: new Date(ds + "T" + hm + ":00+02:00").getTime(), wd: new Date(ds + "T12:00:00Z").getUTCDay() }; };
const a = at(0, "19:00"), b = at(2, "11:00"), c = at(4, "08:30");
const target = (o) => Object.assign({ bookedDates: [], classFilter: "", enabled: true, lastBookedActId: null, lastBookedDate: null, lastResult: null, mode: "weekly", recurrence: "weekly", skipDates: [], teacherFilter: "" }, o);
const SEED = {
  bsab_phone_init: 1, bsab_schema: 3, bsab_seen_version: "99.0.0", bsab_tour_done: true,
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

// Invented attendance history: 3 lessons a week for 5 months.
{
  const months = {}, names = [["FLEXIBILITY", "Noa"], ["FUNCTIONAL", "Dana"], ["STRENGTH", "Lior"]];
  for (let i = 3; i < 150; i++) {
    const ds = studioDate(NOW - i * DAY), wd = new Date(ds + "T12:00:00Z").getUTCDay();
    if (![1, 3, 5].includes(wd)) continue;
    const [cn, tch] = names[(i / 2 | 0) % 3], ym = ds.slice(0, 7);
    (months[ym] = months[ym] || { rows: [], fetchedAt: NOW }).rows.push({ date: ds, weekday: wd, time: "19:00", className: cn, teacher: tch, studio: "Demo", status: i % 11 ? "attended" : "lateCancel", statusRaw: "", month: ym });
  }
  SEED.bsab_history = { months, backfillComplete: true, clientId: "demo" };
}
// --story: last month gets weights, effort, heart rate and plans; "today" is the 2nd of this month.
// --card: past lessons with a saved class id (one of them the other coach's group), two more bookings, and who was in each.
const ROSTERS = {}, CARD_ASKED = [];
if (CARD) {
  const plans = {}, past = Object.values(SEED.bsab_history.months).flatMap(m => m.rows).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 13);
  past.forEach((r, i) => { const id = 500 + i; plans[`${r.date} ${r.time} ${r.className}`] = { date: r.date, time: r.time, className: r.className, classId: id, text: "x" };
    ROSTERS[id] = i === 2 ? [1, 2] : [99, ...(i < 8 ? [1] : []), ...(i === 5 ? [4] : [])]; });
  SEED.bsab_lesson_plans = plans;
  Object.assign(SEED.bsab_registrations.items[0], { classId: 700 });
  SEED.bsab_registrations.items.push({ className: "FUNCTIONAL", date: b.ds, time: "11:00", startAt: b.ms, classId: 701 }, { className: "STRENGTH", date: c.ds, time: "08:30", startAt: c.ms, classId: 702 });
  Object.assign(ROSTERS, { 700: [1, 2, 3, 4, 5, 99], 701: [1, 2, 3, 4, 5, 99], 702: [99, 1] });
  MOCK_PPL.push({ id: 99, name: "Demo Member", image: null });
}
const STORY_AT = studioDate(NOW).slice(0, 8) + "02";
if (STORY) {
  const W = require(path.join(EXT, "workoutlog.js"));
  const ym = studioDate(new Date(STORY_AT + "T12:00:00Z").getTime() - 5 * DAY).slice(0, 7), log = {}, health = {}, plans = {};
  const all = Object.values(SEED.bsab_history.months).flatMap(m => m.rows).filter(r => r.status === "attended").sort((x, y) => x.date.localeCompare(y.date));
  const key = (r) => `${r.date} ${r.time} ${r.className}`, it = (name, kg, reps, planned) => ({ ex: W.exKey(name), name, st: "done", kg, reps, planned: planned || reps });
  all.forEach((r, i) => {
    health[key(r)] = { avg: 150 - Math.round(i / 6), max: 164 + (i * 7) % 13, at: NOW, tries: 1, final: true };
    plans[key(r)] = { text: "MONDAY 01.12 · FUNCTIONAL · WEEK 3: STRONG\nA · STRENGTH | 3 straight sets per exercise · rest 1:30\nA1. Back Squat · 5–5–5\nA2. Romanian Deadlift · 8–8–8" + (i % 3 ? "" : "\nA3. Pull-Ups · 5–5–5") };
  });
  all.filter(r => r.date.startsWith(ym)).forEach((r, i) => {
    log[key(r)] = { date: r.date, time: r.time, className: r.className, status: "done", week: 1 + i % 3, phase: "Strong", effort: Math.max(6, 9 - (i >> 2)), items: {
      A1: it("Back Squat", 60 + 2.5 * Math.min(2, i >> 1), [5, 5, 5]), A2: it("Pull-Ups", null, i < 3 ? [4, 3, 2] : [5, 4, 3], [5, 5, 5]),
      B1: it("KB Front-Rack Lunge", i < 4 ? 12 : 16, [6, 6]), B2: it("Dips", null, [5 + Math.min(i, 5), 5]) } };
  });
  Object.assign(SEED, { bsab_workout_log: log, bsab_lesson_health: health, bsab_lesson_plans: plans });
}
if (CANCELLED) {
  SEED.bsab_targets.push(target({ id: "one", mode: "date", date: b.ds, recurrence: "once", enabled: false, classFilter: "YOGA", time: "20:00", bookedDates: [b.ds],
    lastResult: { date: b.ds, kind: "booked", at: NOW - 3600e3 }, info: { className: "YOGA", resolvedDate: b.ds, status: "booked" } }));
  SEED.bsab_subscription.items[0].monthly = { remaining: 0, max: 13 };
}
const now18 = (() => { const time = new Date(NOW - 18 * 60e3).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }), ds = studioDate(NOW - 18 * 60e3);
  return { time, ds, ms: Math.floor((NOW - 18 * 60e3) / 60e3) * 60e3 }; })();
if (UNDERWAY) SEED.bsab_targets.push(target({ id: "now", classFilter: "YOGA", time: now18.time, weekday: new Date(now18.ds + "T12:00:00Z").getUTCDay(), skipDates: [now18.ds],
  lastResult: { date: now18.ds, kind: "limit", at: NOW - 3 * DAY } }));
if (FRESH) { delete SEED.bsab_client; delete SEED.bsab_targets; delete SEED.bsab_registrations; delete SEED.bsab_subscription; }
(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: DARK ? "dark" : "light", locale: LANG === "en" ? "en-GB" : LANG, timezoneId: TZ });
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.host === "fonts.googleapis.com" || u.host === "fonts.gstatic.com") return route.abort();
    if (u.host === "appassets.androidplatform.net") {
      const [, top, ...rest] = u.pathname.split("/");
      const base = top === "ui" ? UI : top === "ext" ? EXT : null;
      const r = base && file(path.join(base, ...rest));
      return r ? route.fulfill(r) : route.fulfill({ status: 404, body: "" });
    }
    if (u.host === "app.boostapp.co.il" && u.pathname.startsWith("/__autobook/")) {
      const [, , top, ...rest] = u.pathname.split("/");
      const base = top === "engine" ? ENG : top === "ext" ? EXT : null;
      const r = base && file(path.join(base, ...rest));
      return r ? route.fulfill(r) : route.fulfill({ status: 404, body: "" });
    }
    // Participant photos (getClassInfo registered_list[].image): two load, one 404s and must fall back to initials.
    if (u.host === "app.boostapp.co.il" && u.pathname.startsWith("/camera/uploads/")) {
      if (u.pathname.includes("missing")) return route.fulfill({ status: 404, body: "" });
      const hue = u.pathname.includes("p1") ? 200 : 20;
      return route.fulfill({ status: 200, contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="hsl(${hue},45%,62%)"/><circle cx="100" cy="78" r="40" fill="hsl(${hue},40%,88%)"/><ellipse cx="100" cy="190" rx="70" ry="62" fill="hsl(${hue},40%,88%)"/></svg>` });
    }
    if (u.host === "api.github.com") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ name: "Auto-Book for Android (test build 3)", body: "", assets: [{ name: "auto-book-android.apk", browser_download_url: "https://example.invalid/a.apk" }] }) });
    requests.push(route.request().method() + " " + u.host + u.pathname);
    // Lesson plans: published classes + their description (invented text).
    const body = route.request().postData() || "";
    let q = {}; try { q = JSON.parse(body); } catch (e) { try { q = Object.fromEntries(new URLSearchParams(body)); } catch (e2) {} }
    if (u.pathname === "/ClassHistory.php") {
      // BoostApp's history page for one month, in its real shape, from the saved
      // rows (plus, with --histnew, a lesson from yesterday that isn't saved yet).
      const ym = u.searchParams.get("NextMonth") || "";
      const rows = ((SEED.bsab_history.months[ym] || {}).rows || []).slice();
      const y1 = studioDate(NOW - DAY);
      if (HISTNEW && HIST_OPENED && y1.startsWith(ym)) rows.push({ date: y1, time: "07:00", className: "SPINNING", teacher: "Avi", status: "attended" });
      const box = r => `<div class="content-boxed"><span class="color-black">x</span><span class="color-black">${r.date.split("-").reverse().join("/")}</span><span class="color-black">${r.time}</span><span class="btn-light">${r.className}</span><span class="color-gray-dark">Demo</span><span class="color-gray-dark">${r.teacher}</span><span class="">${r.status === "attended" ? "הגיע" : "ביטול מאוחר"}</span></div>`;
      if (HISTNEW && HIST_OPENED) await new Promise(r => setTimeout(r, 3000));
      return route.fulfill({ status: 200, contentType: "text/html", body: `<html><body><div id="clientHeaderId" data-id="demo"></div>${rows.map(box).join("")}</body></html>` });
    }
    if (q.action === "getClassesData" && q.start_date === q.end_date && !HIDE_PLANS) {
      const ds = q.start_date, wd = new Date(ds + "T12:00:00Z").getUTCDay();
      const cls = Object.values(SEED.bsab_schedule || {}).filter(x => x.weekday === wd && ds <= studioDate(NOW + 7 * DAY))
        .map((x, i) => ({ id: 9000 + i + wd * 10, startDate: ds, startTime: x.time + ":00", className: x.className, guideName: x.teacher, clientRegister: [5, 16, 15, 9, 2, 12][(i + wd) % 6], maxClient: 16 }));
      // Parallel classes, as at Training Harmony (six coaches at 07:00 on a
      // Saturday): two more groups of the day's first class and one other
      // class at the same hour. Appended, so rule matching still finds the
      // original first. The Studio schedule sheet groups them (12 Dec 2026).
      if (cls.length) {
        const f = cls[0];
        [["Lior", 7], ["Dana", 0]].forEach(([g, r], k) => cls.push(Object.assign({}, f, { id: 9800 + wd * 10 + k, guideName: g, clientRegister: r })));
        cls.push(Object.assign({}, f, { id: 9900 + wd, className: "STRENGTH", guideName: "Omer", clientRegister: 3 }));
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { classes: cls } }) });
    }
    if (CARD && q.action === "getClassInfo" && ROSTERS[q.classId]) {
      CARD_ASKED.push(Number(q.classId));
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { registered_list: ROSTERS[q.classId].map(id => MOCK_PPL.find(p => p.id === id)) } }) });
    }
    if (q.action === "getClassInfo" && !HIDE_PLANS) {
      const today = studioDate(NOW), [y, m, d] = (Number(q.classId) % 2 ? studioDate(NOW - DAY) : today).split("-");
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { name: "Lesson", description: `<p>${["SUNDAY","MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"][new Date(Date.UTC(+y, +m - 1, +d)).getUTCDay()]} ${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")} · FUNCTIONAL · WEEK 4: DELOAD</p><p>Week 4: the deload. Same exercises, lighter.</p><p>A · STRENGTH | 3 straight sets per exercise · rest 1:30</p><p>A1. Barbell Deficit Deadlift · 5–5–5, about 15% under Week 3</p><p><a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s">https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;t=12s</a></p><p>A2. Weighted Ring Dips · 6–8</p><p>B · ACCESSORY | 3 paired rounds · rest 60 seconds</p><p>B1. Dual DB Step-Ups · 8/side</p><p>B2. Tempo Pull-Ups · 4–6, 3-second lowering</p><p>C · CONDITIONING | 4 stations × 2:30 · 12 minutes</p><p>C1. Bike · 2:30, easy pace</p><p>C2. Sit-Ups · 2:30, slow</p><p>FLEXIBILITY | 5 minutes · hold each stretch</p><p>Pectoralis Stretch 45 s · Hamstring Stretch 45 s</p>`, registered: 5, registered_max: 16, registered_list: MOCK_PPL, registered_list_waitings: [] } }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  const errors = [];
  const engine = await ctx.newPage();
  const ui = await ctx.newPage();
  await ctx.exposeBinding("__h_toEngine", (src, id, json) => engine.evaluate(([i, j]) => window.__abDispatch(i, j, "{}"), [id, json]));
  await ctx.exposeBinding("__h_reply", (src, id, json) => ui.evaluate(([i, j]) => window.__abReply && window.__abReply(i, j), [id, json]).catch(() => {}));
  // What MainActivity does with the engine's storage-change notice.
  await ctx.exposeBinding("__h_changed", (src, keys) => ui.evaluate((k) => window.__abEvent && window.__abEvent("changed", JSON.parse(k)), keys).catch(() => {}));
  await engine.addInitScript(({ seed, manifest }) => {
    const store = seed, alarms = {};
    let tid = 0;
    window.AutoBookEngine = {
      storageAll: () => JSON.stringify(store), storageSet: (j) => Object.assign(store, JSON.parse(j)),
      storageRemove: (j) => JSON.parse(j).forEach(k => delete store[k]), storageClear: () => Object.keys(store).forEach(k => delete store[k]),
      storageChanged: (j) => window.__h_changed(j),
      manifest: () => manifest, appBuild: () => 2, appChannel: () => (BETA ? "beta" : "test"), ready: () => { window.__ready = true; },
      reply: (id, json) => window.__h_reply(id, json),
      alarmCreate: (n, when, period) => { alarms[n] = { name: n, scheduledTime: when, periodInMinutes: period || undefined }; },
      alarmsAll: () => JSON.stringify(Object.values(alarms)), alarmClear: (n) => { const had = n in alarms; delete alarms[n]; return had; }, alarmClearAll: () => true,
      // Hidden BoostApp pages: "load" at once; scripts run right here, where
      // every BoostApp request gets the harness's empty answer.
      tabCreate: (url) => { const id = ++tid; setTimeout(() => window.__abTabEvent("updated", id, '{"status":"complete"}'), 50); return JSON.stringify({ id, url, status: "loading" }); },
      tabGet: (id) => JSON.stringify({ id, url: "https://app.boostapp.co.il/Home.php", status: "complete" }),
      tabsAll: () => "[]", tabRemove: () => {}, tabNavigate: () => {},
      tabExec: (tabId, cb, src, argsJson) => {
        Promise.resolve().then(() => (0, eval)("(" + src + ")")(...JSON.parse(argsJson)))
          .then(r => window.__abResolve(cb, JSON.stringify({ result: r === undefined ? null : r })), e => window.__abResolve(cb, JSON.stringify({ result: null, error: String(e) })));
      },
      notify: (id, t, b) => console.log("[notify]", t, b), notifyClear: (id) => { (window.__cleared = window.__cleared || []).push(id); },
      notifyLive: (json) => { (window.__live = window.__live || []).push(JSON.parse(json)); }, notifyLiveClear: () => { window.__liveCleared = (window.__liveCleared || 0) + 1; },
      notifyReview: (id, t, b, key, actions) => { (window.__reviews = window.__reviews || []).push({ id, t, b, key, actions: JSON.parse(actions) }); console.log("[notify review]", t, "|", b); },
      cookieGet: () => "null", oauthRedirect: () => "http://127.0.0.1:53682/", authFlow: () => {},
    };
  }, { seed: SEED, manifest: fs.readFileSync(path.join(EXT, "manifest.json"), "utf8") });
  for (const [n, p] of [["engine", engine], ["ui", ui]]) {
    p.on("pageerror", e => errors.push(n + " pageerror: " + e.message + " " + (e.stack || "").split("\n").slice(1, 3).join(" ")));
    p.on("console", m => { if (m.type() === "error" && !/fonts\.g/.test(JSON.stringify(m.location()))) errors.push(n + " console: " + m.text() + " " + JSON.stringify(m.location())); });
  }
  await engine.goto("https://app.boostapp.co.il/__autobook/engine/engine.html");
  await engine.waitForFunction(() => window.__ready, null, { timeout: 15000 });

  await ui.addInitScript(([FRESH, BETA, SAMSUNG, STORY_AT, NEWS]) => {
    if (NEWS && !localStorage.getItem("ab_seenBuild")) { localStorage.setItem("ab_seenBuild", "83"); localStorage.setItem("ab_seenBeta", "8"); localStorage.setItem("ab_tourDone", "1"); }
    // The month's story balloon would sit where the lesson-log checks look on days 1-7: only --story shows it.
    if (STORY_AT) localStorage.setItem("ab_storyAt", JSON.stringify(STORY_AT)); else localStorage.setItem("ab_storySeen", '"9999-12"');
    if (!FRESH && !localStorage.getItem("ab_setupDone")) { localStorage.setItem("ab_setupDone", "1"); }   // a phone set up before the tour: gets What's new
    window.AutoBookUi = {
      send: (id, json) => window.__h_toEngine(id, json),
      appInfo: () => JSON.stringify({ build: NEWS || 5, version: "0.1.5", channel: BETA ? "beta" : "test", beta: BETA ? (NEWS ? 9 : 1) : 0, device: SAMSUNG ? "samsung SM-S911B" : "Pixel 10a", android: 17, animationsOff: false, fontScale: 1, signedInAt: Date.now() - 864e5 }),
      phoneSetup: () => JSON.stringify({ notifications: true, alarms: false, battery: true }),
      fix() {}, signIn() {}, openUrl(u) { console.log("[openUrl]", u); }, importFile() {}, exportFile() {}, saveFile() {},
      reloadEngineStorage() {}, installUpdate() {}, shareText(t) { console.log("[share]", t.length); }, copyText() {}, takeInvite: () => window.__h_invite ? (window.__h_invite = "", "") || "" : "", canGoBack: () => false, haptic() {}, theme() {}, statusBarLight() {},
      // Send feedback screenshots (build 49): a fake picked image; the Forminit upload is logged.
      pickImages(max) { const svg = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 160"><rect width="90" height="160" fill="#eef"/><rect width="90" height="26" fill="#6ae0a8"/><circle cx="60" cy="80" r="12" fill="none" stroke="#b23a2c" stroke-width="3"/></svg>');
        setTimeout(() => window.__abPicked && window.__abPicked([{ id: "shot-1-0.jpg", thumb: "data:image/svg+xml," + svg }].slice(0, max)), 50); },
      postReport(url, fields, fileField, ids) { window.__h_post = { url, fields: JSON.parse(fields), fileField, ids: JSON.parse(ids) }; setTimeout(() => window.__abPosted && window.__abPosted(true), 50); },
      clearShots() {},
      // Quick log sheet (QuickActivity, build 69)
      close() { window.__h_closed = true; }, openFull(k) { window.__h_full = k; }, night: () => document.documentElement.dataset.h_dark === "1", bottomInset: () => 24, clearNote() {},
    };
    window.__h_forminit = true;   // show screenshots even before the Forminit form ID is filled in
  }, [FRESH, BETA, SAMSUNG, STORY ? STORY_AT : "", NEWS ? 87 : 0]);
  await ui.bringToFront();
  await ui.goto("https://appassets.androidplatform.net/ui/index.html");
  await ui.waitForTimeout(2500);
  const shot = async (name) => { await ui.waitForTimeout(700); await ui.screenshot({ path: path.join(OUT, `${LANG}${DARK ? "-dark" : ""}-${name}.png`) });
    if (DUMP) fs.writeFileSync(path.join(OUT, `${LANG}-${name}.html`), await ui.evaluate(() => document.body.innerHTML)); };
  const click = async (sel) => { const el = ui.locator(sel).first(); if (await el.count()) { await el.click(); return true; } errors.push("missing " + sel); return false; };
  if (CARD) {
    const must = (ok, what) => { console.log(what, ok ? "PASS" : "FAIL"); if (!ok) errors.push("card: " + what); };
    const back = async () => { await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400); };
    const attended = SEED.bsab_history, rows = Object.values(attended.months).flatMap(m => m.rows).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 13);
    const want = rows.filter((r, i) => r.status === "attended" && ROSTERS[500 + i].includes(99) && ROSTERS[500 + i].includes(1)).length;
    const card = () => ui.evaluate(() => { const c = document.querySelector(".pcard"); if (!c) return null; const b = c.getBoundingClientRect(), im = c.querySelector(".pc-pic img");
      return { text: c.innerText, sub: c.querySelector(".pc-sub").textContent, n: (c.querySelector(".pc-n > b") || {}).textContent, sum: [...c.querySelectorAll(".pc-ty > b")].reduce((a, x) => a + Number(x.textContent), 0), rows: [...c.querySelectorAll(".pc-row b")].map(x => x.textContent), img: im && im.naturalWidth ? im.src : "",
        ok: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && c.scrollWidth <= c.clientWidth + 1 && Math.abs((b.left + b.right) / 2 - innerWidth / 2) < 2 && !/[{}]|undefined|null|NaN|pc_/.test(c.innerText) }; });
    for (let i = 0; i < 3 && await ui.locator(".sheet").count(); i++) await back();   // What's new opened by itself
    await click(".ppl >> nth=0"); await ui.waitForTimeout(1200); await shot("card-0-list");
    const open = async (i, name) => { await click(`.names [data-p="${i}"]`); await ui.waitForTimeout(900); await shot("card-" + name); const c = await card(); must(c && c.ok, name + ": fits the screen, no broken words"); return c || { rows: [], text: "" }; };
    let k = await open(0, "1-shared");
    must(Number(k.n) === want && k.sum === (want > 1 ? want : 0), `counts attended lessons with you on the list: ${k.n} of ${want}`);
    must(k.img.includes("/uploads/large/"), "the larger photo replaces the small one");
    must(k.rows.length === 2 && k.rows[1].includes(/FLEXIBILITY/.test(k.sub) ? "FUNCTIONAL" : "STRENGTH"), "last together, and the next booking they are in: " + k.rows.join(" | "));
    await back(); must(!(await card()) && await ui.locator(".names").count() === 1, "Back closes the card, the list stays");
    k = await open(1, "2-none"); must(!k.n && !k.img, "nobody shared: no number, big initials");
    await ui.touchscreen.tap(8, 8); await ui.waitForTimeout(400); must(!(await card()) && await ui.locator(".names").count() === 1, "a tap outside closes only the card");
    k = await open(3, "3-photo-missing"); must(!k.img && k.n === "1", "a missing photo leaves initials");
    await click(".pc-x"); await ui.waitForTimeout(400); must(!(await card()), "× closes");
    k = await open(5, "4-you"); must(!k.n && !k.rows.length, "your own card has no count"); await back();
    must(CARD_ASKED.filter(x => x < 600).length === new Set(CARD_ASKED.filter(x => x < 600)).size, "each finished lesson is read once: " + CARD_ASKED.join(","));
    const st = await engine.evaluate(() => new Promise(r => chrome.storage.local.get("bsab_rosters", r)));
    must(st.bsab_rosters && !/[a-z]/i.test(JSON.stringify(Object.values(st.bsab_rosters))), "only numbers are saved, no names");
    const bad = errors.filter(x => !/missing\.jpg/.test(x));   // the photo that is meant to be missing
    console.log(bad.length ? "errors:\n" + bad.join("\n") : "card: all PASS"); await browser.close(); process.exit(bad.length ? 1 : 0);
  }
  if (MOTION) {
    const must = (ok, what) => { console.log(what, ok ? "PASS" : "FAIL"); if (!ok) errors.push("motion: " + what); };
    const clean = async (what) => { await ui.waitForTimeout(700); const r = await ui.evaluate(() => ({ layers: document.querySelectorAll(".sheet, .scrim, .push").length + stack.length, ghosts: document.querySelectorAll(".mo-ghost, .seg > i, nav > i").length,
      pages: [...document.querySelectorAll(".tabpage")].filter(x => !x.hidden).length, gone: [...document.querySelectorAll(".tabpage:not([hidden]) *")].filter(e => e.style.opacity === "0").length, clipped: [...document.querySelectorAll("*")].filter(e => e.style.overflow === "hidden").length }));
      must(!r.layers && !r.ghosts && r.pages === 1 && !r.gone && !r.clipped, what + " leaves nothing behind " + JSON.stringify(r)); };
    for (let i = 0; i < 3 && await ui.locator(".sheet").count(); i++) { await ui.evaluate(() => __abBack()); await ui.waitForTimeout(400); }
    for (const still of [false, true]) {
      const s = still ? " (animations off)" : ""; await ui.evaluate((x) => document.documentElement.classList.toggle("no-motion", x), still);
      const seq = (list) => ui.evaluate(async (l) => { for (const [q, wait] of l) { if (q === "back") __abBack(); else { const e = document.querySelector(q); if (!e) throw new Error("missing " + q); e.click(); } await new Promise(r => setTimeout(r, wait)); } }, list);
      await click(".card .cbody"); const mid = await ui.evaluate(() => document.querySelectorAll(".mo-ghost").length); must(still ? mid === 0 : mid === 1, "lesson grows out of its card" + s);
      await ui.waitForTimeout(500); must(await ui.evaluate(() => { const b = document.querySelector(".sheet").getBoundingClientRect(); return Math.abs(b.bottom - innerHeight) < 2 && b.width === innerWidth; }), "lesson page ends in place" + s);
      await seq([["back", 0]]); await clean("Back" + s);
      await seq([[".card .cbody", 60], ["back", 50], [".card .cbody", 120], ["back", 90], [".card .cbody", 30], ["back", 200]]); await clean("open and close in a hurry" + s);
      await seq([[".card .ppl", 700], [".sheet .back", 90], ["back", 60]]); await clean("participants, back to the lesson, out" + s);
      await seq([['[data-tab="sub"]', 50], ['[data-tab="history"]', 50], ['[data-tab="settings"]', 50], ['[data-tab="lessons"]', 50], ['[data-tab="settings"]', 300]]); await clean("tab hopping" + s);
      for (const w of [0, 40, 90]) { await seq([['[data-tab="lessons"]', w], ['[data-tab="settings"]', 0]]); await clean(`there and back after ${w} ms` + s); must(await ui.locator("#autoRow").isVisible(), "Settings is showing" + s); }
      const open0 = await ui.evaluate(() => document.querySelector("#setupBody").hidden);
      await seq([["#setupToggle", 60], ["#setupToggle", 60], ["#setupToggle", 500]]); must(await ui.evaluate(() => document.querySelector("#setupBody").hidden) === !open0, "Setup ends the way it was last tapped" + s);
      await seq([["#setupToggle", 400], ['[data-tab="lessons"]', 200], ['[data-v="month"]', 60], ['[data-v="agenda"]', 60], ['[data-v="month"]', 400], [".cell.sel", 900]]);
      if (await ui.locator(".lgrp-t").count()) { await seq([[".lgrp-t", 400]]); must(await ui.evaluate(() => !document.querySelector(".lsub").hidden && document.querySelector(".lsub").offsetHeight > 20), "same-hour group opens" + s); await seq([[".lgrp-t", 400]]); must(await ui.evaluate(() => document.querySelector(".lsub").hidden), "and closes" + s); }
      await seq([["back", 300], ['[data-v="agenda"]', 200]]); await clean("Month and a day" + s);
    }
    const bad = errors.filter(x => !/missing\.jpg/.test(x));   // the photo that is meant to be missing
    console.log(bad.length ? "ERRORS:\n" + bad.join("\n") : "motion: all PASS"); await browser.close(); process.exit(bad.length ? 1 : 0);
  }
  if (NEWS) {
    const must = (ok, what) => { console.log(what, ok ? "PASS" : "FAIL"); if (!ok) errors.push("news: " + what); };
    const has = (sel) => ui.evaluate((q) => !!document.querySelector(q), sel), cnt = () => ui.evaluate(() => (document.querySelector(".wn-cnt") || {}).textContent || "");
    const back = async () => { await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400); };
    const cdp = await ctx.newCDPSession(ui), rtl = LANG === "he" || LANG === "ar";
    // A real finger: down, a few moves, up.
    const swipe = async (dx, dy) => {
      const x = (VIEW.width - dx) / 2, y = (VIEW.height * 1.05 - dy) / 2, ev = (type, k) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx * k, y: y + dy * k }] });
      await ev("touchStart", 0); for (let k = 1; k <= 8; k++) { await ev("touchMove", k / 8); await ui.waitForTimeout(16); } await ev("touchEnd"); await ui.waitForTimeout(700);
    };
    // No text cut off, no holes, nothing wider than the phone.
    const fits = () => ui.evaluate(() => { const x = document.querySelector(".wn-sl.on .wn-tx"), b = document.querySelector(".wnc").getBoundingClientRect();
      return x.scrollHeight <= x.clientHeight + 1 && x.scrollWidth <= x.clientWidth + 1 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight && b.top > 0 && !/[{}]|undefined|null|NaN/.test(x.textContent); });
    const n = BETA ? 2 : 5, toNews = async () => { await click('[data-tab="settings"]'); await click("#newRow"); await ui.waitForTimeout(500); };
    must(await cnt() === "1/" + n, "opens by itself after an update, counter 1/" + n);
    for (let i = 1; i <= n; i++) { await shot("news-" + i); must(await fits() && await cnt() === i + "/" + n, `card ${i} fits`); if (i < n) await swipe(rtl ? 260 : -260, 6); }
    await swipe(rtl ? -260 : 260, 20); must(await cnt() === (n - 1) + "/" + n && await has(".wnc"), "swipe back goes one card back");
    await click('.wn [data-a="next"]'); await ui.waitForTimeout(700); must(await cnt() === n + "/" + n, "Next turns the card");
    await click(".wn-old"); await ui.waitForTimeout(600); must(!await has(".wnc") && await has(".wn-list"), "Earlier updates list"); await shot("news-list");
    await click(".wn-lx"); await ui.waitForTimeout(400); must(!await has(".sheet"), "list closes with ×");
    await ui.reload(); await ui.waitForTimeout(2500); must(!await has(".wnc"), "does not pop up again");
    await toNews(); must(await cnt() === "1/6", "opens from Settings (up to 6, older betas included)"); await click(".wn-x"); await ui.waitForTimeout(400); must(!await has(".sheet") && !await has(".scrim"), "× closes at once");
    await toNews(); await back(); must(!await has(".sheet"), "Back closes");
    await toNews(); await swipe(0, 260); must(!await has(".sheet"), "a pull down closes");
    await toNews(); await ui.touchscreen.tap(200, 8); await ui.waitForTimeout(400); must(!await has(".sheet"), "a tap outside closes");
    // Every "Show me" of every card, other tables' cards too.
    for (const id of await ui.evaluate(() => Object.keys(WN_CARDS))) {
      await ui.evaluate((x) => { openNewsCards([x]); }, id); await ui.waitForTimeout(450); await shot("news-art-" + id); if (!await fits()) errors.push("news: " + id + " does not fit");
      const go = await ui.evaluate((x) => WN_CARDS[x].go || "", id), btn = ui.locator('.wn [data-a="show"]');
      if (!go) { must(!await btn.isVisible(), id + ": no Show me"); await back(); continue; }
      await btn.click(); await ui.waitForTimeout(900);
      const at = await ui.evaluate(() => ({ tab: S.tab, v: S.hview, sheet: !!document.querySelector(".sheet"), wnc: !!document.querySelector(".wnc") }));
      must(!at.wnc && ({ people: at.tab === "lessons" && at.sheet, lessons: at.tab === "lessons", stats: at.tab === "history" && at.v === "stats", workouts: at.tab === "history" && at.v === "workouts", settings: at.tab === "settings", around: at.tab === "settings" })[go], id + ": Show me › " + go);
      if (id === "faces" || id === "bell") await shot("news-go-" + id);
      if (at.sheet) await back();
    }
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (FRESH) {
    await shot("00-intro"); await click('[data-a="next"]'); await ui.waitForTimeout(400);
    await shot("00-welcome");
    // What LoginActivity sends once BoostApp shows the member's header.
    await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "x") return o(id, j); window.__h_reply = o; r(j); }; window.__abDispatch("x", JSON.stringify({ cmd: "signedIn", clientId: "demo", companyNum: "100000", getUrl: "demo", name: "Demo Member" }), "{}"); }));
    await ui.reload(); await ui.waitForTimeout(2000); await shot("00-setup");
    await click(".cont"); await ui.waitForTimeout(2000);
    for (let i = 1; i <= 3; i++) { await shot("00-tour" + i); await click('.tour [data-a="next"]'); await ui.waitForTimeout(400); }
  } else {
    await shot("00b-whats-new");                      // seen build 3, running build 4
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  }
  await shot("01-agenda");
  if (STORY) {
    const has = (sel) => ui.evaluate((q) => !!document.querySelector(q), sel), back = async () => { await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400); };
    const must = (ok, what) => { console.log(what, ok ? "PASS" : "FAIL"); if (!ok) errors.push("story: " + what); };
    must(await has(".rvf-story"), "balloon on My lessons in the first week of a month");
    // Text of a page must not run off the screen or under its buttons.
    const fits = () => ui.evaluate(() => { const c = document.querySelector(".sty-cap"), r = c.getBoundingClientRect(); return c.scrollWidth <= c.clientWidth + 1 && r.bottom < innerHeight * .62 && !/[{}]|undefined|null|NaN/.test(c.textContent); });
    const walk = async (tag) => {
      const n = await ui.locator(".sty-prog i").count(), seen = [];
      for (let i = 0; i < n; i++) {
        await ui.evaluate(() => document.querySelector(".sty").classList.add("hold"));
        await shot(`st-${tag}-${i + 1}`); seen.push(await ui.evaluate(() => document.querySelector(".sty-cap h2").textContent));
        if (!await fits()) errors.push(`story ${tag} page ${i + 1}: text does not fit or has a hole`);
        if (i < n - 1) await ui.locator(".sty-z.next").click();
      }
      console.log(`${tag}:`, seen.join(" | ")); return seen;
    };
    await click("[data-stplay]"); await ui.waitForTimeout(600);
    const month = await walk("month");
    await ui.locator(".sty-z.prev").click(); await ui.waitForTimeout(200);
    must((await ui.evaluate(() => document.querySelector(".sty-cap h2").textContent)) === month[month.length - 2], "tap at the start side goes back a page");
    await back(); must(!await has(".sty") && !await has(".rvf-story"), "Back closes the story; the balloon is gone once played");
    await click('[data-tab="history"]'); await ui.waitForTimeout(800); await click('[data-hv="stats"]'); await ui.waitForTimeout(700); await shot("st-stats-month");
    const tiles = () => ui.evaluate(() => document.querySelector(".sty-tiles").textContent), t1 = await tiles();
    await click('[data-srng="d90"]'); await ui.waitForTimeout(500); await shot("st-stats-d90");
    must(await tiles() !== t1, "tiles follow the period button");
    must(await ui.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll in Stats");
    await click("#hxStory"); await ui.waitForTimeout(600);
    const d90 = await walk("d90"); must(d90.join() !== month.join(), "the 90-day story is not the month's story");
    await ui.evaluate(() => { window.__h_saved = null; window.AutoBookUi.saveFile = (n, ty, b64) => { window.__h_saved = { n, ty, b64 }; }; });
    await click("[data-save]"); await ui.waitForFunction(() => window.__h_saved, null, { timeout: 8000 }).catch(() => {});
    const pic = await ui.evaluate(() => window.__h_saved);
    must(!!pic && pic.ty === "image/png", "picture is handed to the phone's save screen");
    if (pic) fs.writeFileSync(path.join(OUT, `${LANG}-st-picture.png`), Buffer.from(pic.b64, "base64"));
    await click('.sty [data-go="workouts"]'); await ui.waitForTimeout(700);
    must(!await has(".sty") && await ui.evaluate(() => S.hview === "workouts" && S.tab === "history"), "story leads into Workouts"); await shot("st-workouts");
    // Runs by itself, stops while held, and every period button works.
    await click('[data-hv="stats"]'); await ui.waitForTimeout(500);
    for (const b of await ui.evaluate(() => [...document.querySelectorAll("[data-srng]")].map(x => x.dataset.srng))) { await click(`[data-srng="${b}"]`); await ui.waitForTimeout(300); must(await ui.evaluate((x) => STY.range === x && !!document.querySelector("#hxStory"), b), "period " + b); }
    await click("#hxStory"); await ui.waitForTimeout(500);
    const now = () => ui.evaluate(() => document.querySelectorAll(".sty-prog .d").length);
    await click("[data-sp]"); await ui.waitForTimeout(7600); must(await now() === 0, "pause keeps the page");
    await click("[data-sp]"); await ui.waitForTimeout(7600); must(await now() === 1, "pages turn by themselves");
    await back();
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (SEASONS) {
    // Pretend dates (the screens' clock only; the engine keeps today's data).
    const days = [["hanukkah", "2027-12-27T10:00:00+02:00"], ["winter", "2026-12-15T10:00:00+02:00"], ["newyear", "2027-01-02T10:00:00+02:00"],
      ["tubishvat", "2027-01-23T10:00:00+02:00"], ["purim", "2027-03-23T10:00:00+02:00"], ["erev-pesach", "2027-04-21T10:00:00+03:00"],
      ["passover", "2027-04-23T10:00:00+03:00"], ["memorial-day", "2027-05-11T10:00:00+03:00"], ["independence-eve", "2027-05-11T19:00:00+03:00"],
      ["shavuot", "2027-06-11T10:00:00+03:00"], ["summer", "2027-07-19T10:00:00+03:00"], ["october-plain", "2027-10-02T10:00:00+03:00"],
      ["sukkot", "2027-10-18T10:00:00+03:00"], ["first-rain", "2027-10-26T10:00:00+02:00"]];
    const want = { hanukkah: "hanukkah", winter: "winter", newyear: "newyear", tubishvat: "tubishvat", purim: "purim", "erev-pesach": "", passover: "passover",
      "memorial-day": "", "independence-eve": "independence", shavuot: "shavuot", summer: "summer", "october-plain": "", sukkot: "sukkot", "first-rain": "rain" };
    const go = async (tab) => ui.evaluate((tb) => { seasonApply(); showTab(tb); renderCurrentTab(); }, tab);
    for (const [name, iso] of days) {
      await ui.clock.setFixedTime(new Date(iso));
      await go("lessons"); await ui.waitForTimeout(300);
      const got = await ui.evaluate(() => document.documentElement.dataset.season || "");
      if (got !== want[name]) errors.push(`season ${name}: got "${got}", want "${want[name]}"`);
      await shot("s-" + name);
    }
    // The rest at Hanukkah, night 3.
    await ui.clock.setFixedTime(new Date("2027-12-26T18:30:00+02:00"));
    await go("lessons");
    await click('.seg [data-v="month"]'); await shot("s-hanukkah-month");
    await click('.seg [data-v="agenda"]');
    for (const tb of ["sub", "history", "settings"]) { await go(tb); await ui.waitForTimeout(500); await shot("s-hanukkah-" + tb); }
    await click("#ssnRow"); await ui.waitForTimeout(500); await shot("s-settings-page");
    await click('[data-try="purim"]'); await ui.waitForTimeout(350); await ui.screenshot({ path: path.join(OUT, `${LANG}${DARK ? "-dark" : ""}-s-try-purim-burst.png`) });
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await ui.evaluate(() => { localStorage.removeItem("ab_seasonTry"); localStorage.removeItem("ab_ssnSeen"); seasonApply(); showTab("lessons"); seasonFirstDay(); });
    await shot("s-first-day-sheet");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await ui.evaluate(() => seasonBooked("Booked: FUNCTIONAL, Tue 28/12 11:00")); await ui.waitForTimeout(350);
    await ui.screenshot({ path: path.join(OUT, `${LANG}${DARK ? "-dark" : ""}-s-booked-moment.png`) });
    // Plain all year when switched off.
    await ui.evaluate(() => chrome.runtime.sendMessage({ cmd: "updateConfig", config: { seasonal: false } }).then(() => reloadState()).then(() => { seasonApply(); }));
    if (await ui.evaluate(() => !!document.documentElement.dataset.season)) errors.push("seasonal off: theme still shown");
    await ui.evaluate(() => chrome.runtime.sendMessage({ cmd: "updateConfig", config: { seasonal: true } }).then(() => reloadState()));
    // A running preview must stop at once when the switch goes off (Philip, 15 Dec).
    await go("settings"); await ui.waitForTimeout(400); await click("#ssnRow"); await ui.waitForTimeout(400);
    await click('[data-try="newyear"]'); await ui.waitForTimeout(400);
    if (await ui.evaluate(() => document.documentElement.dataset.season) !== "newyear") errors.push("preview: newyear not shown");
    await click("#ssnOn"); await ui.waitForTimeout(500);
    if (await ui.evaluate(() => !!document.documentElement.dataset.season || !!document.querySelector("header.top .ssn-row"))) errors.push("off during preview: theme still shown");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    if (await ui.evaluate(() => !!document.documentElement.dataset.season || !!document.querySelector("header.top .ssn-row"))) errors.push("off during preview: theme back after leaving page");
    await shot("s-off-after-preview");
    await ui.evaluate(() => chrome.runtime.sendMessage({ cmd: "updateConfig", config: { seasonal: true } }));
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (!(await ui.evaluate(() => { const c = document.querySelector(".card.skr .t > span"); return !!c && /line-through/.test(getComputedStyle(c).textDecorationLine); }))) errors.push("Agenda: skipped card not crossed out");
  { // A booking made in the background (snipe alarm) while My lessons is open:
    // the card must flip to Booked without a refresh or a resume.
    const pick = await ui.evaluate(() => { const c = [...document.querySelectorAll(".card .t")].find(e => /will|open|יירשם|פתוח/i.test(e.querySelector(".pill").textContent));
      return c ? c.textContent : null; });
    const r = await engine.evaluate(async () => {
      const ts = await getTargets(); const t = ts.find(x => x.enabled && x.mode === "weekly" && x.recurrence !== "once"); if (!t) return null;
      const plan = await computePlan(); const o = ((plan.byRule || {})[t.id] || []).find(x => x.status !== "booked" && x.date >= studioParts(Date.now()).date);
      if (!o) return null;
      await updateTarget(t.id, { bookedDates: (t.bookedDates || []).concat(o.date), lastResult: { date: o.date, kind: "booked", at: Date.now() } });
      return { time: t.time, date: o.date, name: t.classFilter };
    }).catch(e => "error " + e);
    await ui.waitForTimeout(2500);
    await ui.waitForFunction(() => !S.refreshing, null, { timeout: 60000 }).catch(() => {}); await ui.waitForTimeout(2500);
    const after = r && r.time ? await ui.evaluate((x) => { const L = buildLessons(x.date, x.date)[x.date] || []; const l = L.find(y => y.time === x.time); return l ? l.state : "missing"; }, r) : null;
    console.log("background booking:", JSON.stringify(r), "before:", pick, "-> state after, no refresh:", after);
    if (r && r.time && after !== "booked") errors.push("background booking did not flip the card to Booked (" + after + ")");
    await shot("01b-agenda-after-background-booking");
  }
  if (UNDERWAY) {
    const sync = (items) => engine.evaluate((x) => new Promise(r => bgOnMessage({ cmd: "syncFromPage", payload: { loggedIn: true, eventsReady: true, events: { items: x, empty: false, sure: true }, syncedAt: Date.now() } }, {}, r)), items);
    const state = () => ui.evaluate((d) => { const l = (buildLessons(d, d)[d] || []).find(x => x.className === "YOGA"); return l ? l.state : "gone"; }, now18.ds);
    const before = await state(); await shot("uw-1-before");
    await sync(SEED.bsab_registrations.items.concat({ className: "YOGA", time: now18.time, startAt: now18.ms, bookingActId: 5 }));   // the last list with it
    await sync(SEED.bsab_registrations.items);                                                                                        // Home dropped it
    await ui.waitForTimeout(4000); await shot("uw-2-agenda");
    const after = await state();
    await ui.evaluate(() => showTab("sub")); await ui.waitForTimeout(1500); await shot("uw-3-subscription");
    const skippedRow = await ui.evaluate(() => [...document.querySelectorAll(".ldr.skr")].some(x => /YOGA/.test(x.textContent)));
    console.log("lesson under way:", before, "->", after, "| skipped on Subscription:", skippedRow);
    if (before !== "skipped" || after !== "booked" || skippedRow) errors.push("lesson under way: " + before + " -> " + after);
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (CANCELLED) {
    const yoga = () => ui.evaluate((d) => { const l = (buildLessons(d, d)[d] || []).find(x => x.className === "YOGA"); return l ? l.state : "gone"; }, b.ds);
    const before = await yoga(); await shot("cx-1-before");
    // BoostApp's Home page, read again: only the other lesson is listed.
    await engine.evaluate((items) => new Promise(r => bgOnMessage({ cmd: "syncFromPage", payload: { loggedIn: true, eventsReady: true, events: { items, empty: false, sure: true }, syncedAt: Date.now() } }, {}, r)), SEED.bsab_registrations.items);
    await ui.waitForTimeout(4000); await shot("cx-2-after");
    const after = await yoga();
    console.log("one-off lesson:", before, "->", after);
    if (before !== "booked" || after !== "gone") errors.push("cancelled one-off lesson: " + before + " -> " + after);
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (SIGNOUT) {
    await click('nav.bar [data-tab="settings"]'); await ui.waitForTimeout(600);
    await click("#soBtn2"); await ui.waitForTimeout(400); await click(".sheet .yes"); await ui.waitForTimeout(1200);
    await shot("so-1-welcome");
    await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "y") return o(id, j); window.__h_reply = o; r(j); }; window.__abDispatch("y", JSON.stringify({ cmd: "signedIn", clientId: "demo", companyNum: "100000", getUrl: "demo", name: "Demo Member" }), "{}"); }));
    await ui.evaluate(() => window.__abEvent("resume")); await ui.waitForTimeout(2500);
    await shot("so-2-back-in");
    for (const tab of ["lessons", "sub", "history", "settings"]) {
      await click(`nav.bar [data-tab="${tab}"]`); await ui.waitForTimeout(900);
      const n = await ui.evaluate(() => { const p = [...document.querySelectorAll("#pages .tabpage")].find(e => !e.hidden); return p ? p.innerText.trim().length : -1; });
      if (n <= 0) errors.push(`after signing back in, tab ${tab} is blank`);
    }
    await shot("so-3-settings");
    console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
    await browser.close(); return;
  }
  if (await click(".card .cbody")) { await shot("02-lesson-sheet");
    // YouTube demo link → floating mini-player; then the "can't embed" fallback; drag; close.
    if (await click('.sheet .desc a[href*="youtube"]')) {
      await ui.waitForTimeout(600); await shot("02y-mini-player");
      const src = await ui.evaluate(() => { const f = document.querySelector(".ytmini iframe"); return f && f.src; });
      if (!/youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?.*start=12/.test(src || "")) throw new Error("mini-player src " + src);
      await click(".ytmini [data-y=big]"); await ui.waitForTimeout(400); await shot("02y-mini-big"); await click(".ytmini [data-y=big]");
      await ui.evaluate(() => { const f = document.querySelector(".ytmini iframe"); window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ event: "onError", info: 150 }), origin: "https://www.youtube-nocookie.com", source: f.contentWindow })); });
      await ui.waitForTimeout(300); await shot("02y-mini-blocked");
      if (await ui.evaluate(() => document.querySelector(".ytblock").hidden)) throw new Error("embed fallback not shown");
      await click(".ytmini [data-y=close]"); if (await ui.evaluate(() => !!document.querySelector(".ytmini"))) throw new Error("mini-player did not close");
    } await ui.keyboard.press("Escape"); await ui.evaluate(() => window.__abBack && window.__abBack()); }
  await ui.waitForTimeout(500);
  // Book now on the open lesson (BoostApp answers nothing, so this must fail politely).
  if (!FRESH && await click(".card >> nth=1 >> .more")) { await ui.waitForTimeout(500); await click(".sheet .act"); await ui.waitForTimeout(3000); await shot("02b-book-now"); }
  // Skip a date on a weekly lesson, then undo it.
  if (!FRESH && await click(".card >> nth=2 >> .more")) { await ui.waitForTimeout(500); const sk = ui.locator(".sheet .act", { hasText: /Skip|דילוג|Пропуст|تخط/ }).first();
    if (await sk.count()) { await sk.click(); await ui.waitForTimeout(1500); await shot("02c-skipped"); } else { errors.push("no Skip on the third card (pre-existing)"); await ui.evaluate(() => window.__abBack && window.__abBack()); } }
  await ui.waitForTimeout(500);
  await click('.seg [data-v="month"]'); await shot("03-month");
  // Month pulls to refresh like Agenda (14 Dec 2026); a sideways swipe never does.
  { const pull = (dx, dy) => ui.evaluate(([dx, dy]) => {
      const sc = document.getElementById("lessonsScroll"), g = document.querySelector(".mgrid-wrap") || sc;
      const r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 20;
      const ev = (type, cx, cy) => { const tc = new Touch({ identifier: 1, target: g, clientX: cx, clientY: cy });
        g.dispatchEvent(new TouchEvent(type, { bubbles: true, touches: type === "touchend" ? [] : [tc], changedTouches: [tc] })); };
      ev("touchstart", x, y); for (let i = 1; i <= 10; i++) ev("touchmove", x + dx * i / 10, y + dy * i / 10); ev("touchend", x + dx, y + dy);
      const p = document.querySelector("#lessonsScroll .ptr");
      return { spin: !!document.querySelector("#lessonsScroll .ptr .spin"), h: p ? p.style.height : "", month: document.querySelector(".mhead b").textContent };
    }, [dx, dy]);
    const side = await pull(-140, 30);
    await ui.waitForTimeout(600);
    if (side.spin) errors.push("Month: a sideways swipe started a refresh");
    const back = await pull(140, 30); await ui.waitForTimeout(600);
    const down = await pull(0, 160);
    console.log("month pull-to-refresh:", JSON.stringify(down), down.spin ? "PASS" : "FAIL");
    if (!down.spin) errors.push("Month: pull down did not refresh");
    { const t0 = Date.now(); await ui.waitForFunction(() => !document.querySelector("#refreshBtn[disabled]"), null, { timeout: 120000 }).catch(() => errors.push("Month: refresh never finished")); console.log("month pull refresh took", Math.round((Date.now() - t0) / 1000), "s"); }
    await ui.waitForTimeout(800);
    if (!await ui.evaluate(() => S.view === "month" && !!document.querySelector(".mgrid"))) errors.push("Month: view changed after pull-to-refresh");
  }
  // A skipped date must look like "won't happen" (striped bar, option A 12 Dec 2026), never like a grey lesson.
  { const sk = await ui.evaluate(() => { const i = document.querySelector(".cell .bars i.sk"); return i ? getComputedStyle(i).backgroundImage : ""; });
    if (!/repeating-linear-gradient/.test(sk)) errors.push("Month: skipped date has no striped bar"); }
  { const d = await ui.evaluate(() => { const i = document.querySelector(".cell .bars i.sk"); return i && i.closest(".cell").dataset.d; });
    if (d) { await click(`.cell[data-d="${d}"]`); await shot("03s-month-skipped-day");
      const ok = await ui.evaluate(() => { const r = document.querySelector(".dayl .row.skr b"); return !!r && /line-through/.test(getComputedStyle(r).textDecorationLine); });
      if (!ok) errors.push("Month day list: skipped row not crossed out");
      await click(".cell.today"); } }
  await click(".cell.sel"); await shot("04-day-sheet");
  // Parallel classes: hour headers, same-kind classes folded into one row; tap opens the coaches.
  { const g = await ui.evaluate(() => ({ hh: document.querySelectorAll(".sheet .dsched .hh").length, grp: document.querySelectorAll(".sheet .lgrp").length }));
    console.log("day sheet groups:", JSON.stringify(g), g.hh && g.grp ? "PASS" : "FAIL");
    if (await click(".sheet .lgrp-t")) { await ui.waitForTimeout(300);
      const n = await ui.evaluate(() => document.querySelectorAll(".sheet .lgrp.open .lsub > div").length);
      console.log("group opens coaches:", n, n >= 2 ? "PASS" : "FAIL");
      const side = await ui.evaluate(() => { const nm = document.querySelector(".sheet .lgrp-t .nm"), c = nm.querySelector(".chev"), r = c.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(nm.lastChild); const tr = t.getBoundingClientRect(); return { rtl: document.dir === "rtl", chev: Math.round(r.x), text: Math.round(tr.x), disp: getComputedStyle(nm).display }; });
      console.log("group arrow on the start side:", JSON.stringify(side), (side.rtl ? side.chev > side.text : side.chev < side.text) ? "PASS" : "FAIL"); await shot("04b-day-sheet-group-open"); } }
  await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  await click('.seg [data-v="agenda"]');
  await click("#fab"); await ui.waitForTimeout(800); await shot("05-add");
  // Add lesson: one framed card per day, header pinned while scrolling (tester feedback, 9 Dec 2026).
  if ((await ui.locator(".sheet .adday").count()) < 2) throw new Error("Add lesson: day cards missing");
  await ui.evaluate(() => { const s = document.querySelector(".sheet"), c = s.querySelectorAll(".adday")[1]; s.scrollTop = c.offsetTop + 120; });
  await shot("05a-add-scrolled");
  await ui.evaluate(() => { document.querySelector(".sheet").scrollTop = 0; });
  // Open lessons in Add lesson show a count chip; it opens Participants with a way back (signed 7 Dec 2026).
  if (!FRESH) {
    const chips = await ui.locator(".sheet .addcnt").count();
    if (!chips) throw new Error("Add lesson: no count chips on open lessons");
    await click(".sheet .addcnt >> nth=0"); await ui.waitForTimeout(800); await shot("05b-add-participants");
    if (!(await ui.locator(".sheet .names, .sheet .muted").count())) throw new Error("Add lesson: participants did not open");
    const ph = await ui.evaluate(() => [...document.querySelectorAll(".sheet .names .ini")].map(i => { const im = i.querySelector("img"); return im ? (im.complete && im.naturalWidth ? "photo" : "pending") : "ini"; }).join(","));
    if (ph !== "photo,ini,photo,ini,ini") throw new Error("Participants: photos/initials wrong: " + ph);
    await click(".sheet .back"); await ui.waitForTimeout(800);
    if (!(await ui.locator(".sheet .addcnt").count())) throw new Error("Add lesson: back did not return to the list");
  }
  await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  await click("#slotsBtn"); await shot("06-slots"); await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  // Invite a friend (signed 7 Dec 2026): compose, then the friend's side.
  if (!FRESH) {
    await click("#inviteBtn"); await ui.waitForTimeout(1200); await shot("06i-invite-compose");
    await click('.sheet [data-s="month"]'); await ui.waitForTimeout(800); await shot("06j-invite-month");
    await click('.sheet [data-s="slots"]'); await click('.sheet [data-l="he"]'); await ui.waitForTimeout(800); await shot("06k-invite-slots-he");
    const made = await ui.evaluate(() => send({ cmd: "inviteMake", lessons: [], weekly: [], name: "" }));
    const link = await ui.evaluate(async () => { const c = await send({ cmd: "inviteCandidates" }); const r = await send({ cmd: "inviteMake", lessons: c.lessons.slice(0, 2), name: "Dana" });
      // A friend's lessons: one you don't have yet (SPINNING), one of yours, one that already happened.
      const p = Invite.decode(r.url).p, d0 = c.today, wd0 = new Date(d0 + "T12:00:00Z").getUTCDay();
      const next = (wd) => { for (let i = 1; i < 8; i++) { const d = new Date(d0 + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i); if (d.getUTCDay() === wd) return d.toISOString().slice(0, 10); } };
      const prev = new Date(d0 + "T12:00:00Z"); prev.setUTCDate(prev.getUTCDate() - 2);
      p.l = [[next(wd0), "07:00", null, "SPINNING", null], ...p.l, [prev.toISOString().slice(0, 10), "19:00", null, "FLEXIBILITY", null]];
      p.w = [[wd0, "07:00", null, "SPINNING"]];
      return Invite.encode(p); });
    console.log("invite link length", link.length, made && made.error);
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await ui.evaluate((l) => openInviteReceive(l), link); await ui.waitForTimeout(2000); await shot("06l-invite-receive");
    await click('.sheet [data-a="add"]'); await ui.waitForTimeout(2500); await shot("06m-invite-added");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    const other = await ui.evaluate((l) => { const d = Invite.decode(l).p; d.s = { c: "256826", g: "abc", n: "Training Harmony" }; return Invite.encode(d); }, link);
    await ui.evaluate((l) => openInviteReceive(l), other); await ui.waitForTimeout(1200); await shot("06n-invite-other-studio");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await ui.evaluate(() => openInviteReceive("#v1.brokenbrokenbroken")); await ui.waitForTimeout(800); await shot("06o-invite-broken");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await shot("06p-agenda-with-friend");
  }
  await click('[data-tab="sub"]'); await shot("07-subscription");
  { // Skipped rows: icon in the number column, nothing spilling into the class name (13 Dec 2026).
    const r = await ui.evaluate(() => [...document.querySelectorAll(".ldr.ld-sk")].map(x => { const n = x.querySelector(".ld-n").getBoundingClientRect(), g = x.querySelector(".grow").getBoundingClientRect(), k = x.querySelector(".ld-n").scrollWidth;
      return { icon: !!x.querySelector(".ld-x svg"), fits: k <= Math.ceil(n.width) + 1 && (document.dir === "rtl" ? n.left >= g.right - 1 : n.right <= g.left + 1) }; }));
    console.log("subscription skipped rows:", JSON.stringify(r));
    if (r.some(x => !x.icon || !x.fits)) errors.push("Subscription: skipped row label does not fit"); }
  await click("#ladPast"); await click('[data-cell="2"]'); await ui.waitForTimeout(500); await shot("07b-subscription-used");
  if (HISTNEW) {
    // Saved lessons must be on screen before BoostApp answers (3 s), with the checking line.
    HIST_OPENED = true;
    await click('[data-tab="history"]'); await ui.waitForTimeout(1500);
    const st = () => ui.evaluate(() => { const d = document.getElementById("historyFrame").contentDocument, bar = d.getElementById("syncBar");
      return { rows: d.querySelectorAll(".lh-row").length, bar: bar && !bar.hidden ? bar.textContent : "", loading: !!d.querySelector("#app > .loading"), first: (d.querySelector(".lh-row .c") || {}).textContent || "", newRows: d.querySelectorAll(".lh-row.lh-new").length }; });
    const s1 = await st(); console.log("history before check:", JSON.stringify(s1)); await shot("08n1-history-checking");
    await ui.waitForTimeout(4000);
    const s2 = await st(); console.log("history after check:", JSON.stringify(s2)); await shot("08n2-history-new");
    if (!s1.rows || s1.loading || !s1.bar) errors.push("histnew: saved history not shown at once with the checking line: " + JSON.stringify(s1));
    if (s2.newRows !== 1 || !/SPINNING/.test(s2.first) || !s2.bar) errors.push("histnew: new lesson not on top / no note: " + JSON.stringify(s2));
    // Leave and come back: same frame, no reload.
    await click('[data-tab="lessons"]'); await ui.waitForTimeout(400); await click('[data-tab="history"]'); await ui.waitForTimeout(300);
    const s3 = await st(); console.log("history revisit:", JSON.stringify(s3));
    if (!s3.rows || s3.loading) errors.push("histnew: History reloaded on revisit: " + JSON.stringify(s3));
  }
  await click('[data-tab="history"]'); await ui.waitForTimeout(3000); await shot("08-history");
  { // Muscle map range chips (option A, 7 Dec 2026): Last week, Last 30 days, back to the start.
    const range = await ui.evaluate(() => { const d = document.getElementById("historyFrame").contentDocument;
      return { chips: [...d.querySelectorAll("#mmRange [data-mmr]")].map(b => b.dataset.mmr + (b.classList.contains("on") ? "*" : "")).join(" "), auto: !!d.querySelector("#mmRange .mm-auto") }; });
    console.log("muscle range:", JSON.stringify(range));
    const tapR = async r => { await ui.evaluate(r => document.getElementById("historyFrame").contentDocument.querySelector(`#mmRange [data-mmr="${r}"]`).click(), r); await ui.waitForTimeout(300); };
    await tapR("last"); await shot("08h-history-range-last");
    await tapR("30"); await shot("08i-history-range-30");
    await tapR(range.chips.includes("this*") ? "this" : "last");
  }
  { // Health: the frame is as tall as its page and the app's list scrolls.
    const m = await ui.evaluate(() => { const f = document.getElementById("historyFrame"), d = f.contentDocument, sc = document.getElementById("hxScroll");
      const main = d.getElementById("app"); return { frameH: f.offsetHeight, mainBottom: Math.round(main.getBoundingClientRect().bottom), zoom: d.documentElement.style.zoom, scrollH: sc.scrollHeight, clientH: sc.clientHeight }; });
    console.log("history health:", JSON.stringify(m));
    const tops = [];
    for (let i = 0; i < 10; i++) { await ui.mouse.move(200, 600); await ui.mouse.wheel(0, 700); await ui.waitForTimeout(250); tops.push(await ui.evaluate(() => document.getElementById("hxScroll").scrollTop)); }
    console.log("wheel scrollTop:", tops.join(" "));
    { const y = await ui.evaluate(() => { const f = document.getElementById("historyFrame"), el = f.contentDocument.querySelector(".lh-month"); return el ? f.offsetTop + el.offsetTop * (parseFloat(f.contentDocument.documentElement.style.zoom) || 1) - 80 : null; });
      if (y != null) { await ui.evaluate(y => { document.getElementById("hxScroll").scrollTop = y; }, y); await ui.waitForTimeout(300); await shot("08a-history-health-lessons"); } }
    await shot("08b-history-health-bottom");
    await ui.evaluate(() => { document.getElementById("hxScroll").scrollTop = 0; });
    await click("#hxMore"); await shot("08c-history-menu"); await click("#hxMore");
    await click('[data-hv="stats"]'); await ui.waitForTimeout(600); await shot("08d-history-stats");
    await ui.evaluate(() => { document.getElementById("hxScroll").scrollTop = 1e6; }); await shot("08e-history-stats-bottom");
    await click("#hxStory"); await ui.waitForTimeout(2500); await shot("08f-story");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(300);
    await click('[data-hv="health"]');
  }
  await click('[data-tab="settings"]'); await shot("09-settings");        // Phone setup has a step left: "needs a fix" banner
  const stScroll = (y) => ui.evaluate((y) => { const a = document.querySelector("#autoRow"), sc = a && a.closest(".scroll"); if (sc) sc.scrollTop = y; }, y);
  await stScroll(1e6); await shot("09a-settings-bottom"); await stScroll(0);
  { // Settings regrouped (15 Dec 2026): all set, Setup folded; then unfolded
    await ui.evaluate(() => { window.AutoBookUi.phoneSetup = () => JSON.stringify({ notifications: true, alarms: true, battery: true }); });
    await click('[data-tab="lessons"]'); await click('[data-tab="settings"]'); await shot("09b-settings-all-set");
    await stScroll(700); await shot("09c-settings-middle");
    await click("#setupToggle"); await stScroll(1e6); await shot("09d-settings-setup-open"); await stScroll(0);
  }
  await click("#fbRow"); await shot("10-fitbit");
  await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  if (BETA) { // testers' beta: Health row (no Fitbit), no Calendar row, beta footer, beta What's new
    const st = await ui.evaluate(() => ({ cal: !!document.querySelector("#calRow"), foot: [...document.querySelectorAll(".muted.small")].map(e => e.textContent).join(" | ") }));
    console.log(st.cal ? "✗ beta: Calendar row still shown" : "✓ beta: no Calendar row"); console.log("beta footer:", st.foot.slice(-90));
    await click('[data-tab="lessons"]'); await click('[data-tab="settings"]');
    await click("#newRow"); await ui.waitForTimeout(500); await shot("10g-beta-whats-new");
    await ui.evaluate(() => { const s = document.querySelector(".sheet"); if (s && window.__abBack) window.__abBack(); }); await ui.waitForTimeout(400);
  }
  if (!BETA) { // Calendar placeholders: not connected, then connected (token faked; Google itself is never called).
    await click("#calRow"); await shot("10c-calendar");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(300);
    await engine.evaluate(() => setGcalState({ refreshToken: "demo", accessToken: "demo", expiresAt: Date.now() + 36e5, connectedAt: Date.now(), enabled: true, horizonDays: 14, calendarId: "demo", lastSync: { at: Date.now() - 4 * 60e3, created: 3, updated: 0, deleted: 1, error: null } }));
    await click("#calRow"); await shot("10d-calendar-connected");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(300);
    await engine.evaluate(() => setGcalState({ calendarId: null, lastSync: { at: Date.now() - 60e3, created: 0, updated: 0, deleted: 0, errorCode: "api_off",
      fixUrl: "https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview?project=947625294503",
      error: "Google Calendar 403: Google Calendar API has not been used in project 947625294503 before or it is disabled." } }));
    await click('[data-tab="lessons"]'); await click('[data-tab="settings"]'); await shot("10e-settings-api-off");
    await click("#calRow"); await shot("10f-calendar-api-off");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  }
  { // "Move to phone" file (extension export v2) through the app's Import.
    const file = await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "mv") return o(id, j); window.__h_reply = o; r(j); }; window.__abDispatch("mv", JSON.stringify({ cmd: "exportState", full: true }), "{}"); }));
    const d = JSON.parse(file).data;
    console.log("move file:", "version", d.version, "bytes", file.length, "extra keys", Object.keys(d.extra || {}).join(","));
    if (!(await ui.locator("#impRow").isVisible())) await click("#setupToggle");
    await click("#impRow"); await ui.evaluate((j) => window.__abImported(j), JSON.stringify(d)); await ui.waitForTimeout(1500); await shot("10b-import-summary");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  }
  await click("#faqRow"); await ui.waitForTimeout(400); await click(".faq details summary"); await shot("11-help-faq");
  await click('.push [data-v="form"]'); await ui.locator("#rpWhat").fill("Tuesday 07:00 wasn't booked."); await click('[data-a="peek"]'); await ui.waitForTimeout(800); await shot("12-help-report");
  { // Send feedback (build 49): idea type; with a screenshot the report goes to Forminit.
    await click('.fb-kind [data-k="idea"]'); await ui.waitForTimeout(200);
    const diagOff = await ui.evaluate(() => !document.querySelector('[data-a="diag"]').getAttribute("aria-checked").includes("true"));
    if (!diagOff) errors.push("feedback: diagnostics should be off for ideas");
    const kept = await ui.locator("#rpWhat").inputValue(); if (!kept) errors.push("feedback: text lost when switching type");
    await click('[data-a="shot"]'); await ui.waitForTimeout(300); await shot("12b-help-idea-shot");
    if (!(await ui.locator(".fb-shot").count())) errors.push("feedback: picked screenshot not shown");
    await click('[data-a="send"]'); await ui.waitForTimeout(400);
    const m = await ui.evaluate(() => window.__h_post);
    if (!m || !/forminit\.com\/f\//.test(m.url) || !/idea/.test(m.fields["fi-text-subject"]) || m.fileField !== "fi-file-screenshots[]" || m.ids.length !== 1) errors.push("feedback: Forminit upload wrong " + JSON.stringify(m));
    await shot("12c-help-sent");
  }
  await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  await click('[data-tab="lessons"]');
  { // Booking alarms: every waiting rule with a known open time gets one, 20 s early.
    await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "ps") return o(id, j); window.__h_reply = o; r(j); }; window.__abDispatch("ps", JSON.stringify({ cmd: "phoneSync" }), "{}"); }));
    // A published class that opens in 2 minutes (the mock's classes are already open or unpublished).
    await engine.evaluate(async () => { const t = (await getTargets()).find(x => x.info && x.info.status === "waiting") || (await getTargets())[1];
      await updateTarget(t.id, { info: Object.assign({}, t.info, { found: true, status: "waiting", openAt: Date.now() + 120e3 }) }); });
    await engine.waitForTimeout(1500);
    const armed = await engine.evaluate(async () => {
      const ts = await getTargets(); const al = await chrome.alarms.getAll();
      return ts.map(t => { const a = al.find(x => x.name === "snipe:" + t.id); const i = t.info || {};
        return `${t.classFilter} ${t.time}: ${i.status}${i.openAt ? " opens " + new Date(i.openAt).toISOString().slice(5, 16) : ""} -> ${a ? "alarm " + Math.round((i.openAt - a.scheduledTime) / 1000) + " s early" : "no alarm"}`; }); });
    console.log("booking alarms:\n  " + armed.join("\n  "));
    const fired = await engine.evaluate(() => new Promise(r => { const al = JSON.parse(window.AutoBookEngine.alarmsAll()).find(a => a.name.startsWith("snipe:"));
      if (!al) return r("no snipe alarm to fire"); const t0 = Date.now(); const o = window.__h_reply;
      window.__h_reply = (id, j) => { if (id !== "fz") return o(id, j); window.__h_reply = o; r("snipe " + al.name + " finished in " + Math.round((Date.now() - t0) / 1000) + " s"); };
      window.__abFireAlarm("fz", JSON.stringify(al)); }));
    console.log(fired);
  }
  { // Later the same day (20:30 studio time): lessons that ended leave the Agenda; Month still shows them.
    await ui.evaluate(() => { const real = Date.now.bind(Date), shift = studioMs(todayStr(), "20:30") - real(); if (shift > 0) Date.now = () => real() + shift; S.view = "agenda"; renderTab("lessons"); });
    await shot("13-agenda-evening");
    const left = await ui.evaluate(() => [...document.querySelectorAll(".card .t")].slice(0, 3).map(e => e.textContent));
    console.log("agenda at 20:30:", JSON.stringify(left));
    await click('.seg [data-v="month"]'); await click(".cell.today"); await shot("14-month-evening");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await click('.seg [data-v="agenda"]');
  }
  { // Weekly repeat (signed 14 Dec 2026): a FUNCTIONAL in 10 minutes that repeats last week's lifts.
    const r = await engine.evaluate(async () => {
      const startAt = Date.now() + 10 * 60e3, date = lpStudioDate(startAt);
      const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt);
      const wd = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][new Date(date + "T12:00:00Z").getUTCDay()];
      const text = [wd + " · " + date.slice(8, 10) + "." + date.slice(5, 7) + "." + date.slice(0, 4) + " FUNCTIONAL STRENGTH TRAINING — WEEK 3: STRONG",
        "A · MAIN STRENGTH | Vertical Pull + Multiplanar Lunge", "3 Paired Rounds · Rest 60 seconds after each exercise",
        "A1. 8–7–6 reps Conventional Deadlift, +5% load | RPE 7.5 · RIR 2 ▲ W2: 9–8–7, lighter",
        "A2. 9/side reps Contralateral Single-Leg Romanian Deadlift, one KB size up | RPE 7.5 · RIR 2 ▲ W2: 10/side",
        "B · ACCESSORY | 3 Rounds", "B1. 10 reps Low Ring Row | RPE 7.5 · RIR 2 ▲ W2: 9 reps",
        "B2. 12 reps Weighted Crunch | RPE 7 = W2",
        "C · FINISHER | 8-minute AMRAP", "C1. Burpee Over the DB ↻ W2: Burpees", "C2. V-Ups = W2"].join("\n");
      const plans = await getLessonPlans();
      plans[lpKey(date, time, "FUNCTIONAL")] = { date, time, className: "FUNCTIONAL", text, links: [], final: false, dateMatches: true, headerDate: date, capturedAt: Date.now() };
      const prev = lpStudioDate(startAt - 7 * 864e5), ex = (n) => WorkoutLog.exKey(n);
      await chrome.storage.local.set({ [LP_KEY]: plans, bsab_workout_log: { [prev + " " + time + " FUNCTIONAL"]: { date: prev, time, className: "FUNCTIONAL", startAt: startAt - 7 * 864e5, status: "done", week: 2, phase: "Progress", effort: 6, hurt: null,
        items: { A1: { ex: ex("Conventional Deadlift"), name: "Conventional Deadlift", st: "done", kg: 80, reps: [9, 8, 7], planned: [9, 8, 7] },
                 A2: { ex: ex("Contralateral Single-Leg Romanian Deadlift"), name: "Contralateral Single-Leg Romanian Deadlift", st: "done", kg: 16, reps: [10, 10, 10] },
                 B1: { ex: ex("Low Ring Row"), name: "Low Ring Row", st: "done", reps: [9, 9, 9] } } } } });
      const regs = (await chrome.storage.local.get("bsab_registrations")).bsab_registrations;
      regs.items.push({ className: "FUNCTIONAL", date, time, startAt, bookingActId: 98 });
      await chrome.storage.local.set({ bsab_registrations: regs });
      await new Promise(r => setTimeout(r, 900));
      const al = JSON.parse(window.AutoBookEngine.alarmsAll()).find(a => a.name === "exact:repeat:" + startAt);
      return { al, key: lpKey(date, time, "FUNCTIONAL") };
    });
    console.log("repeat alarm:", r.al ? Math.round((r.al.scheduledTime - Date.now()) / 60e3) + " min from now" : "NONE");
    if (!r.al) errors.push("no weekly repeat alarm armed");
    else await engine.evaluate((al) => new Promise(res => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "rp") return o(id, j); window.__h_reply = o; res(); }; window.__abFireAlarm("rp", JSON.stringify(al)); }), r.al);
    const told = (await engine.evaluate(() => window.__reviews || [])).filter(x => String(x.key).startsWith("plan:"));
    console.log("repeat notification:", JSON.stringify(told.map(x => [x.t, x.b])));
    if (!told.length || !/80 kg → 85 kg ▲/.test(told[0].b) || !/\S+ 16 → \S+ 20 ▲/.test(told[0].b)) errors.push("repeat notification missing or wrong");
    if (told.length && !told[0].actions.some(a => a.id === "liveStart")) errors.push("5-minute reminder does not offer Start live lesson");
    await ui.evaluate(async () => { S.loading = false; renderCurrentTab(); }); await ui.waitForTimeout(1500); await shot("28-repeat-card");
    if (!(await click(".rp-line"))) errors.push("no weekly repeat line on today's card");
    await ui.waitForTimeout(1200); await shot("29-repeat-today-plan");
    await click('.rp-card >> nth=0 >> [data-x="why"]'); await click('.rp-card >> nth=1 >> [data-x="why"]'); await ui.waitForTimeout(300); await shot("30-repeat-why");
    await click(".rp-gymb"); await ui.waitForTimeout(500); await shot("31-repeat-gym");
    await click(".rp-gnext"); await ui.waitForTimeout(300); await shot("32-repeat-gym-2");
    await click(".rp-gx"); await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
  }
  { // After-lesson review: a FUNCTIONAL lesson that started 70 minutes ago, with a December-style plan.
    const REVIEW_HTML = (head) => `<p><b>${head} · FUNCTIONAL · WEEK 4: DELOAD</b></p>
<p><b>A · STRENGTH</b> | 3 straight sets per exercise · rest 1:30</p>
<p><b>A1.</b> <a href="https://www.youtube.com/watch?v=aaaaaaaaaaa">Barbell Deficit Deadlift</a> · 5–5–5, about 15% under Week 3</p>
<p><b>A2.</b> <a href="https://www.youtube.com/shorts/ccccccccccc">Weighted Ring Dips</a> · 6–8</p>
<p><b>B · ACCESSORY</b> | 3 paired rounds · rest 60 seconds</p>
<p><b>B1.</b> <a href="https://www.youtube.com/watch?v=ddddddddddd">Dual DB Step-Ups</a> · 8/side</p>
<p><b>B2.</b> Pull-Ups · AMRAP</p>
<p><b>C · CONDITIONING</b> | 4 stations × 2:30 · 12 minutes</p>
<p><b>C1.</b> <a href="https://www.youtube.com/watch?v=eeeeeeeeeee">Bike</a> · 2:30, easy pace</p><p><b>C2.</b> Sit-Ups · 2:30, slow</p>
<p><b>FLEXIBILITY</b> | 5 minutes · hold each stretch</p>
<p><a href="https://www.youtube.com/watch?v=fffffffffff">Pectoralis Stretch</a> 45 s · Hamstring Stretch 45 s</p>`;
    const key = await engine.evaluate(async (tpl) => {
      const startAt = Date.now() - 70 * 60e3, date = lpStudioDate(startAt);
      const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt);
      const head = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][new Date(date + "T12:00:00Z").getUTCDay()] + " " + date.slice(8, 10) + "." + date.slice(5, 7);
      const html = tpl.replace("${head}", head), text = lpHtmlToText(html);
      const plans = await getLessonPlans();
      plans[lpKey(date, time, "FUNCTIONAL")] = { date, time, className: "FUNCTIONAL", text, links: lpLinks(html), final: true, dateMatches: true, headerDate: date, capturedAt: Date.now() };
      // An earlier FUNCTIONAL, logged: "Last time" and past swaps come from it.
      const prev = lpStudioDate(startAt - 7 * 864e5);
      await chrome.storage.local.set({ [LP_KEY]: plans, bsab_workout_log: { [prev + " " + time + " FUNCTIONAL"]: { date: prev, time, className: "FUNCTIONAL", startAt: startAt - 7 * 864e5, status: "done",
        items: { A1: { ex: WorkoutLog.exKey("Barbell Deficit Deadlift"), name: "Barbell Deficit Deadlift", st: "changed", kg: 80, reps: [5, 5, 5] },
                 B2: { ex: WorkoutLog.exKey("Pull-Ups"), name: "Pull-Ups", st: "done", reps: [9, 7, 6] },
                 A2: { ex: WorkoutLog.exKey("Weighted Ring Dips"), name: "Weighted Ring Dips", st: "skipped", sub: "Bench Dips", reason: "busy" },
                 B3: { ex: WorkoutLog.exKey("Single-Leg KB Romanian Deadlift"), name: "Single-Leg KB Romanian Deadlift", st: "done", kg: 16, reps: [8, 8] } } } } });
      const regs = (await chrome.storage.local.get("bsab_registrations")).bsab_registrations;
      regs.items.push({ className: "FUNCTIONAL", date, time, startAt, bookingActId: 99 });
      await chrome.storage.local.set({ bsab_registrations: regs });
      await new Promise(r => setTimeout(r, 900));
      globalThis.__rvStart = startAt;
      return { key: lpKey(date, time, "FUNCTIONAL"), alarm: "review:" + startAt };
    }, REVIEW_HTML("${head}")).then(r => { globalThis.__rvAlarm = r.alarm; return r.key; });
    const armed = await engine.evaluate(() => JSON.parse(window.AutoBookEngine.alarmsAll()).filter(a => a.name.startsWith("review:")).map(a => Math.round((a.scheduledTime - Date.now()) / 60e3) + " min from now"));
    console.log("review alarm:", armed.join(", ") || "NONE");
    if (!armed.length) errors.push("no review alarm armed");
    await engine.evaluate((name) => new Promise(r => { const al = JSON.parse(window.AutoBookEngine.alarmsAll()).find(a => a.name === name); if (!al) return r();
      const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "rv") return o(id, j); window.__h_reply = o; r(); }; window.__abFireAlarm("rv", JSON.stringify(al)); }), globalThis.__rvAlarm);
    const asked = await engine.evaluate(() => window.__reviews || []);
    console.log("review notification:", JSON.stringify(asked.map(x => [x.t, x.b, x.actions.map(a => a.label).join("/")])));
    if (!asked.filter(x => !String(x.key).startsWith("plan:")).length) {
      console.log("review notification not shown (quiet hours 22-07 Israel time defer it): starting the review by hand");
      await engine.evaluate((k) => new Promise(r => { const [date, time] = k.split(" "); const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "ws") return o(id, j); window.__h_reply = o; r(j); };
        window.__abDispatch("ws", JSON.stringify({ cmd: "workoutStart", date, time, className: "FUNCTIONAL", startAt: Number(globalThis.__rvStart || 0) || null }), "{}"); }), key);
    }
    // The banner must come by itself while the app is open (build 65): no reload, no resume.
    await ui.evaluate(() => showTab("lessons")); await ui.waitForTimeout(1500);
    if (!(await ui.evaluate(() => !!document.querySelector(".rvf")))) errors.push("review banner did not appear while the app was open");
    await shot("15-review-banner");
    await click('[data-review]'); await ui.waitForTimeout(800); await shot("16-review-part-a");
    await click('.rv-card >> nth=0 >> [data-d="1"]'); await click('.rv-card >> nth=0 >> [data-d="1"]');
    await click('.rv-card >> nth=1 >> [data-st="skipped"]'); await ui.waitForTimeout(500); await shot("17-review-skip-sheet");
    await click('.sheet [data-sub]'); await click('.sheet [data-why="busy"]'); await click('.sheet [data-x="save"]'); await ui.waitForTimeout(400); await shot("18-review-part-a-done");
    await click('.rv-foot [data-a="next"]'); await ui.waitForTimeout(400);
    await ui.locator('.rv-card >> nth=1 >> .rv-boxes input >> nth=0').fill("10"); await ui.locator('.rv-card >> nth=1 >> .rv-boxes input >> nth=0').dispatchEvent("change");
    await shot("19-review-part-b");
    await click('.rv-foot [data-a="next"]'); await ui.waitForTimeout(400); await shot("20-review-other");
    await click('.rv-foot [data-a="next"]'); await ui.waitForTimeout(400);
    await click('[data-eff="7"]'); await click('[data-h="yes"]'); await click('[data-area="lower"]'); await ui.locator(".rv-card textarea").fill("Grip gave out on the last set."); await shot("21-review-finish");
    await click('.rv-foot [data-a="next"]'); await ui.waitForTimeout(800); await shot("22-review-saved");
    const saved = await engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => o.bsab_workout_log[k]), key);
    console.log("review saved:", JSON.stringify({ status: saved.status, effort: saved.effort, hurt: saved.hurt, A1: saved.items.A1, A2: saved.items.A2, B2: saved.items.B2, parts: saved.parts }));
    if (saved.status !== "done" || saved.items.A1.kg !== 72.5 || saved.items.A2.st !== "skipped" || saved.items.B2.reps[0] !== 10 || saved.effort !== 7) errors.push("review not saved as expected");
    await click('[data-a2="close"]'); await ui.waitForTimeout(400);
    if (await ui.evaluate(() => !!document.querySelector(".rvf"))) errors.push("review card still shown after saving");
    // History › Workouts: Progress per lift + My workouts (both logs), Edit reopens the review.
    await click('[data-tab="history"]'); await ui.waitForTimeout(800); await click('[data-hv="workouts"]'); await ui.waitForTimeout(1200); await shot("33-history-workouts");
    const wx = await ui.evaluate(() => ({ cards: document.querySelectorAll("#hxWorkouts .wx-card").length, cols: document.querySelectorAll("#hxWorkouts .wx-col").length, chips: [...document.querySelectorAll("#hxWorkouts [data-wxex]")].map(b => b.textContent) }));
    console.log("history workouts:", JSON.stringify(wx));
    if (wx.cards !== 2 || wx.cols < 1) errors.push("History Workouts did not list both logged lessons");
    const kbChip = await ui.evaluate(() => { const b = [...document.querySelectorAll("#hxWorkouts [data-wxex]")].find(x => /KB|Romanian/.test(x.textContent)); if (b) b.click(); return !!b; });
    await ui.waitForTimeout(800); await ui.locator("#hxScroll").evaluate(el => el.scrollTop = 0).catch(() => {}); await shot("34-history-workouts-kb");
    if (!kbChip) errors.push("no kettlebell lift chip in History Workouts");
    await ui.evaluate(() => { const el = document.querySelector("#hxScroll"); if (el) el.scrollTop = el.scrollHeight; }); await ui.waitForTimeout(300); await shot("35-history-workouts-list");
    await click('#hxWorkouts [data-wxedit]'); await ui.waitForTimeout(900); await shot("36-history-workouts-edit");
    if (!(await ui.evaluate(() => !!document.querySelector(".rv-layer, .rv")))) errors.push("Edit in History Workouts did not open the review");
    await ui.evaluate(() => window.__abBack && window.__abBack()); await ui.waitForTimeout(400);
    await click('[data-hv="health"]'); await click('[data-tab="lessons"]'); await ui.waitForTimeout(400);
    // "Later" and "I wasn't there" from the notification buttons.
    const act = (a) => engine.evaluate(([k, a]) => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "wa") return o(id, j); window.__h_reply = o; r(j); };
      window.__abDispatch("wa", JSON.stringify({ cmd: "workoutAction", key: k, action: a }), "{}"); }), [key, a]);
    await engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => { o.bsab_workout_log[k].status = "pending"; return chrome.storage.local.set(o); }), key);
    // The floating card's × : Skip (with confirm) + Undo, then Remind me later hides it.
    const st = () => engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => o.bsab_workout_log[k]), key);
    await ui.evaluate(async () => { await loadReviews(); renderCurrentTab(); }); await ui.waitForTimeout(400); await shot("23-review-card");
    await click('[data-rvx]'); await ui.waitForTimeout(500); await shot("24-review-dismiss-sheet");
    await click('.sheet [data-rva="skip"]'); await ui.waitForTimeout(600); await shot("25-review-skip-confirm");
    await click('.sheet .yes'); await ui.waitForTimeout(700); await shot("26-review-skipped-undo");
    if ((await st()).status !== "skipped") errors.push("skip did not mark the review skipped");
    if (await ui.evaluate(() => !!document.querySelector(".rvf"))) errors.push("review card still shown after skip");
    await click('.rv-undo'); await ui.waitForTimeout(600);
    if ((await st()).status !== "pending") errors.push("undo did not bring the review back");
    if (!(await ui.evaluate(() => !!document.querySelector(".rvf")))) errors.push("review card not back after undo");
    await click('[data-rvx]'); await ui.waitForTimeout(500); await click('.sheet [data-rva="later"]'); await ui.waitForTimeout(700); await shot("27-review-later");
    const lt = await st();
    if (!(lt.laterAt > Date.now()) || await ui.evaluate(() => !!document.querySelector(".rvf"))) errors.push("remind later did not hide the card until the reminder");
    await act("undo");
    console.log("later:", await act("later"), "absent:", await act("absent"));

    // Quick log (signed 15 Dec 2026): one tap from the notification, effort as the next
    // question, then the month count; Undo brings the question back. Then the sheet.
    const fresh = () => engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => { const e = o.bsab_workout_log[k];
      ["items", "parts", "effort", "hurt", "notes", "quick", "quickPrev", "quickSum", "savedAt", "laterAt"].forEach(f => delete e[f]); e.status = "pending"; return chrome.storage.local.set(o); }), key);
    const lastNote = () => engine.evaluate(() => (window.__reviews || []).filter(x => !String(x.key).startsWith("plan:")).slice(-1)[0]);
    await fresh();
    await engine.evaluate(() => { window.__reviews = []; });
    await engine.evaluate((k) => new Promise(r => { const al = { name: "review:" + globalThis.__rvStart, scheduledTime: Date.now() };
      const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "rq") return o(id, j); window.__h_reply = o; r(); }; window.__abFireAlarm("rq", JSON.stringify(al)); }), key);
    let n0 = await lastNote();
    console.log("quick 1:", n0 ? n0.t + " | " + n0.actions.map(a => a.id).join("/") : "(quiet hours: none)");
    if (n0 && n0.actions[0].id !== "asPlanned") errors.push("quick log: first button is not Did it as planned");
    await act("asPlanned");
    let q = await st(), n1 = await lastNote();
    console.log("quick asPlanned:", JSON.stringify({ status: q.status, quick: q.quick, A1: q.items && q.items.A1, B2: q.items && q.items.B2, parts: q.parts, sum: q.quickSum }), "| note:", n1 && n1.t, n1 && n1.actions.map(a => a.label).join("/"));
    if (q.status !== "done" || !q.quick || !q.items || !q.items.A1 || q.items.A1.kg == null) errors.push("quick log: as planned did not save the lifts");
    if (!n1 || !String(n1.actions[0].id).startsWith("effort:")) errors.push("quick log: effort question not shown after as planned");
    await act("effort:7");
    q = await st(); const n2 = await lastNote();
    console.log("quick effort:", q.effort, "| note:", n2 && n2.t, "|", n2 && n2.b, "|", n2 && n2.actions.map(a => a.id).join("/"));
    if (q.effort !== 7 || !n2 || n2.actions[1].id !== "undoQuick") errors.push("quick log: effort not saved or result not shown");
    await act("undoQuick");
    q = await st(); const n3 = await lastNote();
    if (q.status !== "pending" || q.items || !n3 || n3.actions[0].id !== "asPlanned") errors.push("quick log: undo did not bring the question back");
    // The sheet over any app: change A1 one step, pick Solid, save.
    await ui.evaluate((d) => { document.documentElement.dataset.h_dark = d ? "1" : ""; }, DARK);
    await ui.goto("https://appassets.androidplatform.net/ui/quick.html#" + encodeURIComponent(key));
    await ui.evaluate(() => { document.body.style.background = "repeating-linear-gradient(0deg,#dfe7ef 0 40px,#eef2f6 40px 80px)"; });
    await ui.waitForTimeout(1200); await shot("37-quick-sheet");
    const tgt = await ui.evaluate(() => document.querySelector(".big").textContent);
    for (let i = 0; i < 6; i++) await click('.stp[data-d="1"]');   // 67.5 → 82.5: above last week's 80, a new best
    await click('[data-eff="solid"]'); await ui.waitForTimeout(300); await shot("38-quick-sheet-changed");
    if (tgt === (await ui.evaluate(() => document.querySelector(".big").textContent))) errors.push("quick sheet: button did not change to Save changes");
    await click('.big'); await ui.waitForTimeout(1200); await shot("39-quick-saved");
    q = await st();
    console.log("quick sheet saved:", JSON.stringify({ status: q.status, effort: q.effort, A1: q.items && q.items.A1, sum: q.quickSum }));
    if (q.status !== "done" || q.effort !== 7) errors.push("quick sheet did not save");
    // A new best (A1 went up a step) shows on the done screen.
    if (!(q.quickSum && q.quickSum.bests && q.quickSum.bests.length) || !(await ui.evaluate(() => !!document.querySelector(".pill")))) errors.push("quick sheet: new best not shown");
    await click('[data-a="edit"]');
    if (!(await ui.evaluate(() => window.__h_full))) errors.push("quick sheet: Open full review did not hand over");
  }
  { // Live lesson card (signed 15 Dec 2026): a FUNCTIONAL that started 12 minutes ago.
    const LIVE_HTML = `<p><b>\${head} · FUNCTIONAL · WEEK 4: DELOAD</b></p>
<p><b>A · STRENGTH</b> | 3 straight sets per exercise · rest 1:30</p>
<p><b>A1.</b> Barbell Back Squat · 5–5–5, about 15% under Week 3</p><p><b>A2.</b> Dual KB Front-Rack Forward Lunges · 6/side</p>
<p><b>B · ACCESSORY</b> | 3 paired rounds · rest 60 seconds</p><p><b>B1.</b> Dual DB Step-Ups · 8/side</p><p><b>B2.</b> Barbell Pendlay Row · 8</p>
<p><b>C · CONDITIONING</b> | EMOM 12 · 3 stations</p><p><b>C1.</b> Rower · 10 cal</p><p><b>C2.</b> Burpees · 8</p><p><b>C3.</b> Sit-Ups · 12</p>`;
    const L = await engine.evaluate(async (html) => {
      window.__live = []; window.__liveCleared = 0;
      const startAt = Date.now() - 12 * 60e3, date = lpStudioDate(startAt);
      const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt);
      const plans = await getLessonPlans();
      const head = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][new Date(date + "T12:00:00Z").getUTCDay()] + " " + date.slice(8, 10) + "." + date.slice(5, 7);
      html = html.replace("${head}", head);
      plans[lpKey(date, time, "LIVE FUNCTIONAL")] = { date, time, className: "LIVE FUNCTIONAL", text: lpHtmlToText(html), links: [], final: false, dateMatches: true, headerDate: date, capturedAt: Date.now() };
      await chrome.storage.local.set({ [LP_KEY]: plans });
      const regs = (await chrome.storage.local.get("bsab_registrations")).bsab_registrations;
      regs.items.push({ className: "LIVE FUNCTIONAL", date, time, startAt, bookingActId: 97 });
      await chrome.storage.local.set({ bsab_registrations: regs });
      return { key: lpKey(date, time, "LIVE FUNCTIONAL"), startAt };
    }, LIVE_HTML);
    const lact = (action, key) => engine.evaluate(([a, k]) => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "lv") return o(id, j); window.__h_reply = o; r(JSON.parse(j)); };
      window.__abDispatch("lv", JSON.stringify({ cmd: "workoutAction", key: k || "", action: a }), "{}"); }), [action, key]);
    const card = () => engine.evaluate(() => (window.__live || []).slice(-1)[0] || null);
    const lst = () => engine.evaluate(() => chrome.storage.local.get("bsab_live_lesson").then(o => o.bsab_live_lesson));
    const started = await lact("liveStart", "plan:" + L.key);
    let c = await card();
    console.log("live start:", JSON.stringify(started), "|", c && c.title, "|", c && c.text.replace(/\n/g, " / "), "|", c && c.actions.map(a => a.id).join(","), "| segs", c && c.segments.length, "chip", c && c.chip);
    if (!c || c.segments.length < 4 || !c.actions.some(a => a.id === "live:next")) errors.push("live card not shown with parts and Next part");
    await lact("live:next"); await lact("live:next"); c = await card(); let ls = await lst();
    console.log("live next:", c && c.title, "|", c && c.actions.map(a => a.label).join(" / "), "| taps", JSON.stringify(ls.taps));
    if (!c || !c.actions.some(a => a.id === "live:planned:A")) errors.push("live card: part A not offered for logging after Next part");
    const pl = await lact("live:planned:A");
    let e = await engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => o.bsab_workout_log[k]), L.key);
    console.log("live A as planned:", JSON.stringify({ ok: pl.ok, status: e && e.status, parts: e && e.parts, A1: e && e.items && e.items.A1, liveParts: e && e.liveParts }));
    if (!e || e.status !== "partial" || !e.items || !e.items.A1 || e.parts.A !== "done") errors.push("live card: A as planned not saved as a partial log");
    c = await card(); if (c && c.actions.some(a => a.id === "live:planned:A")) errors.push("live card still asks about A after logging it");
    // Change on part A: the sheet shows just A's lifts.
    await ui.evaluate((d) => { document.documentElement.dataset.h_dark = d ? "1" : ""; }, DARK);
    // The quick test left quick.html open: a hash change alone would not reload it.
    await ui.goto("https://appassets.androidplatform.net/ui/quick.html#" + encodeURIComponent(L.key + "|part=A")); await ui.reload();
    await ui.evaluate(() => { document.body.style.background = "repeating-linear-gradient(0deg,#dfe7ef 0 40px,#eef2f6 40px 80px)"; });
    await ui.waitForTimeout(1200); await shot("40-live-part-sheet");
    const rows = await ui.evaluate(() => [...document.querySelectorAll(".lift .nm")].map(x => x.textContent));
    if (!rows.length || rows.some(n => !/Squat|Lunges/.test(n))) errors.push("live part sheet does not show only part A: " + rows.join(", "));
    await click('.stp[data-d="1"]'); await click('.big'); await ui.waitForTimeout(800); await shot("41-live-part-saved");
    e = await engine.evaluate((k) => chrome.storage.local.get("bsab_workout_log").then(o => o.bsab_workout_log[k]), L.key);
    console.log("live A changed:", JSON.stringify({ status: e.status, liveParts: e.liveParts, A: Object.keys(e.items || {}).filter(k => k[0] === "A").map(k => [k, e.items[k].kg, e.items[k].st]) }));
    if (!e.liveParts || e.liveParts.A !== "changed" || !Object.values(e.items).some(it => it.st === "changed")) errors.push("live part sheet did not save part A");
    // Pending lessons with live parts wait for the after-lesson question (no banner mid-lesson).
    const pend = await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "wp") return o(id, j); window.__h_reply = o; r(JSON.parse(j)); }; window.__abDispatch("wp", JSON.stringify({ cmd: "workoutPending" }), "{}"); }));
    if (pend.some(x => x.key === L.key)) errors.push("live lesson shows the Log now banner during the lesson");
    await lact("live:stop"); ls = await lst();
    const parts = await engine.evaluate((k) => chrome.storage.local.get("bsab_lesson_parts").then(o => (o.bsab_lesson_parts || {})[k]), L.key);
    console.log("live stop:", JSON.stringify({ ended: !!ls.ended, cleared: await engine.evaluate(() => window.__liveCleared), healthParts: parts && parts.segs }));
    if (!ls.ended || !parts || parts.guess !== "live") errors.push("live stop: card not ended or real part times not saved for the Health chart");
    // QA demo (adb broadcast): a squeezed lesson from the newest plan, cleaned up when stopped.
    const demo = await engine.evaluate(() => new Promise(r => { const o = window.__h_reply; window.__h_reply = (id, j) => { if (id !== "dm") return o(id, j); window.__h_reply = o; r(JSON.parse(j)); }; window.__abDispatch("dm", JSON.stringify({ cmd: "liveDemo", min: 6 }), "{}"); }));
    ls = await lst(); c = await card();
    console.log("live demo:", JSON.stringify(demo), "|", ls && ls.className, "| parts", ls && ls.parts.map(p => p.key + ":" + Math.round((p.t1 - p.t0) / 1000) + "s").join(" "), "|", c && c.title);
    if (!demo.ok || !ls.demo || ls.parts.length < 3) errors.push("live demo did not start with parts");
    await lact("live:stop");
    const left = await engine.evaluate((k) => chrome.storage.local.get(["bsab_lesson_plans", "bsab_workout_log"]).then(o => !!(o.bsab_lesson_plans || {})[k] || !!(o.bsab_workout_log || {})[k]), ls.key);
    if (left) errors.push("live demo left its plan or log behind");
  }
  const t0 = Date.now();
  await ui.waitForFunction(() => !document.querySelector("#refreshBtn .spin"), null, { timeout: 120000 }).catch(() => errors.push("refresh still spinning after 120 s"));
  console.log("Refresh finished " + Math.round((Date.now() - t0) / 1000) + " s after the last screen.");
  console.log("BoostApp requests (mocked):", [...new Set(requests)].join("\n  "));
  console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "No errors.");
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
