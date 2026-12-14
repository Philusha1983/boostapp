/*
 * Auto-Book for Android: phone additions to the extension's background code.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Loaded after background.js. Three jobs:
 *  1. Booking at the second registration opens. The extension arms its
 *     "snipe" alarm only 5 minutes ahead, from a 1-minute poll; the phone polls
 *     hourly, so it arms every rule's snipe alarm as soon as the open time is
 *     known (Kotlin turns it into an exact alarm + short foreground service,
 *     the path the session test proved, 2-6 Dec 2026). The booking itself is
 *     the extension's own snipe()/attemptBook, already-booked check included.
 *  2. The phone has no BoostApp tab you visit, so the hourly job also loads
 *     Home in a hidden page (registrations, subscription, sign-in proof) and
 *     refreshes the timetable (which is also what spots studio changes).
 *  3. A few commands only the phone UI needs (day schedule, sign-in result,
 *     sign-out, app update check).
 */
(function () {
  "use strict";
  const H = chrome.runtime._phone;
  const K = window.AutoBookEngine;
  // Update channel (tester rollout, 8 Dec 2026): Philip's test builds read the
  // pre-release "android-app" (every push); testers' beta builds read
  // "android-beta", which only gets the builds Philip promotes.
  const APP_CHANNEL = (() => { try { return K.appChannel ? String(K.appChannel()) : "test"; } catch (e) { return "test"; } })();
  const APK_TAG = APP_CHANNEL === "beta" ? "android-beta" : "android-app";

  // ---- diagnostic log for "Report a problem" ---------------------------------------
  // The last 80 engine log lines, with e-mail addresses, phone numbers and
  // tokens blanked out. Kept in storage so a report after a restart still has them.
  const LOG_KEY = "bsab_phone_log", LOG_MAX = 80;
  let logBuf = [], logTimer = null;
  chrome.storage.local.get(LOG_KEY).then(o => { logBuf = (o[LOG_KEY] || []).concat(logBuf).slice(-LOG_MAX); }).catch(() => {});
  const scrub = (x) => String(x)
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]")
    .replace(/[A-Za-z0-9_\-]{24,}/g, "[token]")
    .replace(/(?<!\d)(?:\+972|0)(?:[\s-]?\d){8,9}(?!\d)/g, "[number]");
  ["log", "warn", "error"].forEach(level => {
    const orig = console[level].bind(console);
    console[level] = (...a) => {
      orig(...a);
      try {
        const line = a.map(v => typeof v === "string" ? v : (v && v.message) || JSON.stringify(v)).join(" ").slice(0, 300);
        const d = new Date();
        logBuf.push(`${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${d.toTimeString().slice(0, 8)} ${level === "log" ? "" : level.toUpperCase() + " "}${scrub(line)}`);
        if (logBuf.length > LOG_MAX) logBuf = logBuf.slice(-LOG_MAX);
        if (!logTimer) logTimer = setTimeout(() => { logTimer = null; chrome.storage.local.set({ [LOG_KEY]: logBuf }).catch(() => {}); }, 10000);
      } catch (e) {}
    };
  });
  H.diagInfo = async () => {
    const cfg = await getConfig();
    const o = await chrome.storage.local.get(["bsab_targets", "bsab_auth", "bsab_phone_sync", "bsab_registrations"]);
    const targets = o.bsab_targets || [];
    return {
      studio: cfg.companyNum || null, lang: cfg.lang, autoBook: cfg.autoBook !== false,
      signedIn: !!(o.bsab_auth && o.bsab_auth.loggedIn),
      weekly: targets.filter(t => t.mode !== "date" && t.enabled !== false).length,
      oneOff: targets.filter(t => t.mode === "date" && t.enabled !== false).length,
      booked: ((o.bsab_registrations && o.bsab_registrations.items) || []).length,
      lastSync: o.bsab_phone_sync || null,
      log: logBuf.slice(-50)
    };
  };

  // ---- 1. booking alarms ---------------------------------------------------------
  // 20 s early: the engine page needs a few seconds to start, then snipe()
  // checks every 1.5 s for 90 s, so it covers the open second and 70 s after.
  const SNIPE_LEAD_MS = 20000;
  let armTimer = null;
  async function armSnipes() {
    try {
      const cfg = await getConfig();
      const targets = await getTargets();
      const now = Date.now();
      const want = new Map();
      if (cfg.autoBook !== false) targets.forEach(t => {
        const i = t.info || {};
        if (t.enabled && i.found && i.status === "waiting" && i.openAt && i.openAt > now - 60e3) want.set("snipe:" + t.id, Math.max(now + 1000, i.openAt - SNIPE_LEAD_MS));
      });
      const have = (await chrome.alarms.getAll()).filter(a => a.name.startsWith("snipe:"));
      for (const a of have) if (!want.has(a.name)) await chrome.alarms.clear(a.name);
      for (const [name, when] of want) {
        const cur = have.find(a => a.name === name);
        if (!cur || Math.abs(cur.scheduledTime - when) > 1000) chrome.alarms.create(name, { when });
      }
    } catch (e) { console.log("[Auto-Book] armSnipes failed:", String(e && e.message || e)); }
  }
  // Any change to the rules (added, skipped, paused, booked, enriched) re-arms them.
  const realSetTargets = setTargets;
  // eslint-disable-next-line no-global-assign
  setTargets = async function (targets) {
    const r = await realSetTargets(targets);
    clearTimeout(armTimer); armTimer = setTimeout(armSnipes, 500);
    return r;
  };
  const realSetConfig = setConfig;               // the Auto-book switch arms or clears them too
  // eslint-disable-next-line no-global-assign
  setConfig = async function (patch) {
    const r = await realSetConfig(patch);
    if (patch && "autoBook" in patch) { clearTimeout(armTimer); armTimer = setTimeout(armSnipes, 300); }
    return r;
  };
  // After a booking alarm the extension's poll would catch up within a minute; here, check once more.
  chrome.alarms.onAlarm.addListener(async (a) => { if (a && a.name.startsWith("snipe:")) setTimeout(armSnipes, 1000); });
  // After the booking loop, update the calendar placeholder before the booking
  // service stops: the extension's 4 s calendar timer may never run once
  // Android freezes the app again. (gcalSync skips itself when it is off.)
  const realSnipe = snipe;
  // eslint-disable-next-line no-global-assign
  snipe = async function (targetId) {
    try { return await realSnipe(targetId); }
    finally { try { await gcalSync(); } catch (e) {} }
  };
  H.bookNow = (msg) => extDeliver(msg);

  // Hand a message to the extension's own onMessage handler (skipping ours).
  function extDeliver(msg) {
    return new Promise((resolve) => {
      let done = false;
      const respond = (v) => { if (!done) { done = true; resolve(v); } };
      for (const l of chrome.runtime.onMessage._ls) { if (l(msg, {}, respond) === true || done) break; }
    });
  }

  // ---- 1b. quiet session restore (14 Dec 2026, option A) ----------------------------
  // The extension's sign-in checks wait 25-30 s in a hidden page for BoostApp to
  // show the signed-in header. On an idle phone that page can be too slow, so
  // the app said "signed out" although tapping Sign in got straight back in
  // (BoostApp's own start page restored the session, no SMS). Now, before the
  // app tells you you're signed out, it does that same step itself, in a hidden
  // page: BoostApp's start page (indexnew.php), up to 45 s. Only when that
  // can't get in either (BoostApp wants the phone number + SMS code) does the
  // "signed out" banner and notification go out, as before.
  // 14 Dec 2026, Philip's log (build 64, 19:50): the check and the quiet restore
  // both said "signed out" while every request failed ("Failed to fetch" at the
  // same second): the phone had no connection for the app (background job in
  // Doze). The extension's in-page check can't tell "no answer" from "signed
  // out". This copy can: offline = no request got any answer from BoostApp.
  function confirmAuthOrOffline(timeoutMs) {
    return (async () => {
      const deadline = Date.now() + timeoutMs;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      let answered = false;
      for (;;) {
        const h = document.getElementById("clientHeaderId");
        if (h && h.dataset.id) return { loggedIn: true, how: "header" };
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 8000);
          let res;
          try { res = await fetch("/ClassHistory.php", { credentials: "include", signal: ctrl.signal }); }
          finally { clearTimeout(t); }
          if (res) answered = true;
          if (res && res.ok && !(res.redirected && !/ClassHistory\.php/i.test(res.url))) return { loggedIn: true, how: "probe" };
        } catch (e) { /* no answer: offline, or BoostApp is down */ }
        if (Date.now() >= deadline) return { loggedIn: false, offline: !answered };
        await sleep(1500);
      }
    })();
  }
  // eslint-disable-next-line no-global-assign
  confirmAuthInPage = confirmAuthOrOffline;

  const RESTORE_URL = SITE + "/indexnew.php";
  const RESTORE_WAIT_MS = 45000, RESTORE_RETRY_MS = 10 * 60e3;
  let restoring = null, lastRestoreFail = 0, heldNote = null;
  const pause = (ms) => new Promise(r => setTimeout(r, ms));
  function quietRestore(why) {
    if (restoring) return restoring;
    if (Date.now() - lastRestoreFail < RESTORE_RETRY_MS) return Promise.resolve(false);
    restoring = (async () => {
      console.log("[Auto-Book] sign-in check failed (" + why + "): restoring the session quietly");
      const t0 = Date.now();
      let tab = null, ok = false, how = "", answered = false;
      try {
        tab = await chrome.tabs.create({ url: RESTORE_URL, active: false });
        await waitForTabComplete(tab.id);
        const deadline = t0 + RESTORE_WAIT_MS;
        // BoostApp's start page may move on to Home by itself, which ends an
        // injected check; then inject again until the time is up.
        while (!ok && Date.now() < deadline) {
          try {
            const r = await execInTabWithTimeout(tab.id, confirmAuthInPage, [Math.max(2000, Math.min(15000, deadline - Date.now()))], 20000);
            if (r && r.loggedIn) { ok = true; how = r.how || ""; }
            else if (r && r.offline === false) answered = true;
          } catch (e) { await pause(1500); }
        }
      } catch (e) {
        console.warn("[Auto-Book] quiet restore could not open BoostApp:", String(e && e.message || e));
      } finally {
        if (tab) { try { await chrome.tabs.remove(tab.id); } catch (e) {} }
      }
      const secs = Math.round((Date.now() - t0) / 1000);
      if (ok) {
        rawSet({ bsab_auth: { loggedIn: true, checkedAt: Date.now(), reason: "restored quietly on the phone" } });
        try { await clearAuthFail(); } catch (e) {}
        console.log("[Auto-Book] quiet restore: signed in again (" + how + ", " + secs + " s), no notification");
      } else if (!answered) {
        // Nothing reached BoostApp: not a sign-out. Keep the current state, say nothing.
        console.warn("[Auto-Book] quiet restore: no connection to BoostApp (" + secs + " s), not treated as signed out");
        return "offline";
      } else {
        lastRestoreFail = Date.now();
        console.warn("[Auto-Book] quiet restore: BoostApp wants a real sign-in (" + secs + " s)");
      }
      return ok;
    })();
    restoring.then(() => { restoring = null; }, () => { restoring = null; });
    return restoring;
  }

  // Every "signed out" verdict goes through storage, from three places in the
  // extension's code: the 25 s check before an action (authGate), Home in a
  // hidden page not showing the header within 30 s (syncFromPage), and the
  // session cookie missing (verifyAuth). While you were signed in, such a write
  // is held back and the quiet restore runs first; the verdict is written (and
  // its notification shown) only if the restore fails. Signing out yourself in
  // Settings is never held.
  const local = chrome.storage.local;
  const rawSet = local.set.bind(local);
  local.set = function (obj, cb) {
    try {
      const a = obj && obj.bsab_auth;
      if (a && a.loggedIn === false && a.reason !== "signed out on the phone") {
        let cur = null;
        local.get("bsab_auth", r => { cur = r && r.bsab_auth; });   // the shim answers at once
        if (cur && cur.loggedIn === true) {
          obj = Object.assign({}, obj);
          delete obj.bsab_auth;
          const since = Date.now();
          quietRestore(a.reason || "?").then(ok => {
            if (ok) { heldNote = null; return; }       // true, or "offline": keep "signed in"
            let now = null;
            local.get("bsab_auth", r => { now = r && r.bsab_auth; });
            // Signed in by hand meanwhile? Then the old verdict is stale.
            if (!(now && now.loggedIn === true && (now.checkedAt || 0) > since)) rawSet({ bsab_auth: Object.assign({}, a, { checkedAt: Date.now() }) });
            if (heldNote) { const n = heldNote; heldNote = null; realNotify(n.title, n.message); }
          });
        }
      }
    } catch (e) {}
    return rawSet(obj, cb);
  };
  // The "Signed out of BoostApp" notification waits for the restore's answer.
  const realNotify = notify;
  // eslint-disable-next-line no-global-assign
  notify = function (title, message) {
    if (restoring && /Signed out of BoostApp/.test(String(title))) { heldNote = { title, message }; return; }
    return realNotify(title, message);
  };
  // Before an action (booking, cancel, history): if the check fails but the
  // quiet restore gets in, load the page again and carry on, instead of
  // failing the action ("auth" stops the booking loop).
  // eslint-disable-next-line no-global-assign
  authGate = async function (tabId, waitMs) {
    const gate = await execInTabWithTimeout(tabId, confirmAuthOrOffline, [waitMs], waitMs + 10000);
    if (!(gate && gate.loggedIn === false)) { await clearAuthFail(); return null; }   // as the extension: only a clear "no" stops
    if (gate.offline) {
      // Not "auth": the booking loop keeps retrying and the state stays signed in.
      console.warn("[Auto-Book] sign-in check: no connection to BoostApp, not treated as signed out");
      return { ok: false, offline: true, reason: "no connection to BoostApp" };
    }
    errRunTab("auth gate: could not confirm sign-in within", waitMs, "ms");
    const denied = { ok: false, authFailed: true, reason: "not signed in (session could not be confirmed)" };
    const r = await quietRestore("check before an action");
    if (r === "offline") return { ok: false, offline: true, reason: "no connection to BoostApp" };
    if (!r) { await recordAuthFail(); return denied; }
    try {
      const t = await chrome.tabs.get(tabId);
      await chrome.tabs.update(tabId, { url: t.url });
      await pause(1500);                       // let the reload start before waiting for it
      await waitForTabComplete(tabId);
      const g2 = await execInTabWithTimeout(tabId, confirmAuthOrOffline, [25000], 35000);
      if (g2 && g2.loggedIn) { await clearAuthFail(); console.log("[Auto-Book] action page signed in after the quiet restore"); return null; }
    } catch (e) {}
    console.warn("[Auto-Book] restored, but the action page still isn't signed in");
    return denied;
  };
  // No session cookie: try the restore before the booking gives up.
  const realHasSessionCookie = hasSessionCookie;
  // eslint-disable-next-line no-global-assign
  hasSessionCookie = async function () {
    if (await realHasSessionCookie()) return true;
    let st = null;
    local.get("bsab_auth", r => { st = r && r.bsab_auth; });
    if (st && st.reason === "signed out on the phone") return false;
    return ((await quietRestore("no session cookie")) === true) || realHasSessionCookie();
  };

  // ---- 2. the hourly phone sync --------------------------------------------------
  let syncing = null;
  async function phoneSync(reason) {
    if (syncing) return syncing;
    syncing = (async () => {
      const cfg = await getConfig();
      const out = { reason, at: Date.now() };
      // Shown as signed out (not by you)? Try the quiet restore first, at most every 10 min.
      try {
        const { bsab_auth: a } = await chrome.storage.local.get("bsab_auth");
        if (a && a.loggedIn === false && a.reason !== "signed out on the phone") out.restored = await quietRestore("still signed out at the " + reason + " sync");
      } catch (e) {}
      try { out.home = await syncHome(); } catch (e) { out.home = String(e); }
      try { await getSchedule(cfg); out.schedule = true; } catch (e) { out.schedule = String(e); }
      try { await pollAll(); } catch (e) {}
      try { await keepScheduledPlans(); } catch (e) {}
      try { out.calendar = await gcalSync(); } catch (e) { out.calendar = String(e); }   // placeholders follow the fresh bookings
      await armSnipes();
      await chrome.storage.local.set({ bsab_phone_sync: out });
      return out;
    })();
    try { return await syncing; } finally { syncing = null; }
  }
  chrome.alarms.onAlarm.addListener(async (a) => {
    if (a && a.name === "poll") await phoneSync("hourly");
    if (a && a.name === UPDATE_CHECK_ALARM) await phoneUpdateCheck(true);
  });

  // ---- 3. phone commands ---------------------------------------------------------
  H.phoneSync = async () => {
    await phoneSync("manual");
    return extDeliver({ cmd: "getState" });
  };

  // Sign-in finished in the app's BoostApp page. The token comes from
  // indexnew.php, BoostApp's studio-agnostic landing, so it is BoostApp's own
  // routing and safe to adopt (the extension's self-heal rule).
  H.signedIn = async (msg) => {
    const now = Date.now();
    const patch = {};
    if (msg.companyNum) patch.companyNum = String(msg.companyNum);
    if (msg.getUrl) { patch.getUrl = String(msg.getUrl); patch.studioConfirmed = true; }
    const prev = await getConfig();
    if (patch.getUrl && prev.getUrl !== patch.getUrl && prev.studioConfirmed) {
      // A different studio: drop that studio's caches, as the extension does.
      await chrome.storage.local.remove(["bsab_schedule", "bsab_registrations", "bsab_subscription", WINDOW_KEY]);
    }
    await setConfig(patch);
    await chrome.storage.local.set({
      bsab_client: { clientId: String(msg.clientId || ""), companyNum: patch.companyNum || prev.companyNum, name: msg.name || null, photo: msg.photo || null, syncedAt: now },
      bsab_auth: { loggedIn: true, checkedAt: now, reason: "signed in on the phone" }
    });
    try { await clearAuthFail(); } catch (e) {}
    phoneSync("signin");
    return { ok: true };
  };

  // Sign-out keeps your slots and settings (they are yours, not the session's),
  // and ends the BoostApp session on this phone (its cookies).
  H.signOut = async () => {
    await chrome.storage.local.remove(["bsab_client", "bsab_registrations", "bsab_subscription", "bsab_history"]);
    await chrome.storage.local.set({ bsab_auth: { loggedIn: false, checkedAt: Date.now(), reason: "signed out on the phone" } });
    // End BoostApp's session too: without this, Sign in reused the old cookie and skipped the SMS code.
    let cleared = null;
    try { cleared = K && K.cookiesClearBoostApp ? K.cookiesClearBoostApp() : null; } catch (e) {}
    return { ok: true, cookiesCleared: cleared };
  };

  // Classes on one date. Up to ~2 weeks out the studio has published them
  // ("published"); further out we show this week's timetable for that
  // weekday ("expected"), the same pattern getSchedule caches.
  H.getDayClasses = async (msg) => {
    const cfg = await getConfig();
    const date = String(msg.date || "");
    const today = ymd(new Date());
    const days = Math.round((new Date(date + "T00:00:00") - new Date(today + "T00:00:00")) / 864e5);
    let classes = [];
    let fetched = false;
    if (days >= -1 && days <= 16) {
      // Same call as fetchClassesForDate, but an answer without a class list
      // (error page, signed out) falls back to the usual timetable instead of
      // claiming the day is empty.
      try {
        const r = await api({ getUrl: cfg.getUrl, action: "getClassesData", start_date: date, end_date: date, sessionRequire: false, eventIds: [] });
        if (r && r.data && Array.isArray(r.data.classes)) { classes = r.data.classes; fetched = true; }
      } catch (e) {}
    }
    if (fetched && (classes.length || days <= 7)) {
      return {
        ok: true, date, source: "published",
        classes: classes.map(c => {
          const t = ClassTypes.of(c);
          return {
            time: String(c.startTime || "").slice(0, 5),
            className: t ? t.name : c.className,
            teacher: c.guideName || null,
            classId: c.id || c.classId || null,
            registered: c.clientRegister != null ? Number(c.clientRegister) : null,
            capacity: c.maxClient != null ? Number(c.maxClient) : null
          };
        }).sort((a, b) => a.time.localeCompare(b.time))
      };
    }
    const wd = new Date(date + "T00:00:00").getDay();
    const { bsab_schedule } = await chrome.storage.local.get("bsab_schedule");
    const slots = Object.values(bsab_schedule || {}).filter(s => s.weekday === wd)
      .map(s => ({ time: s.time, className: s.className, teacher: s.teacher || null }))
      .sort((a, b) => a.time.localeCompare(b.time));
    return { ok: true, date, source: "expected", classes: slots };
  };

  // The app's own updates: the GitHub pre-release of this install's channel carries the APK.
  async function phoneUpdateCheck(notifyIfNew) {
    try {
      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/tags/${APK_TAG}`, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) return { ok: false, status: res.status };
      const rel = await res.json();
      const m = /build (\d+)/i.exec(rel.name || "") || /build (\d+)/i.exec(rel.body || "");
      const apk = (rel.assets || []).find(a => /\.apk$/i.test(a.name || ""));
      const info = {
        ok: true, checkedAt: Date.now(),
        build: m ? Number(m[1]) : null,
        apkUrl: apk ? apk.browser_download_url : null,
        page: rel.html_url, notes: rel.body || "", published: rel.published_at || null
      };
      const prev = (await chrome.storage.local.get("bsab_phone_update")).bsab_phone_update || {};
      await chrome.storage.local.set({ bsab_phone_update: info });
      const mine = Number(K.appBuild());
      if (notifyIfNew && info.build && info.build > mine && prev.build !== info.build) {
        K.notify("update", "Auto-Book update ready", "Build " + info.build + " is out. Open Settings to install it.");
      }
      return info;
    } catch (e) { return { ok: false, error: String(e) }; }
  }
  H.phoneUpdateCheck = async (msg) => {
    const { bsab_phone_update } = await chrome.storage.local.get("bsab_phone_update");
    if (!msg.force && bsab_phone_update && Date.now() - (bsab_phone_update.checkedAt || 0) < 600e3) return bsab_phone_update;
    return phoneUpdateCheck(false);
  };

  // Last hourly sync, for the "Checked n min ago" line.
  // The lesson's plan = the description the studio posts with every lesson
  // that's open to book (getClassInfo). Captured plans (plans.js) win when we
  // have them; otherwise ask BoostApp, cached for 3 hours per lesson.
  // Descriptions posted days ahead can still carry another day's plan
  // (verified Sep 2026), so the plan's own date goes back with the text.
  const PLAN_CACHE = "bsab_phone_plans", PLAN_TTL = 3 * 3600e3;
  H.lessonPlan = async (msg) => {
    const date = String(msg.date || ""), time = String(msg.time || "").slice(0, 5), name = String(msg.className || "");
    const o = await chrome.storage.local.get([LP_KEY, DP_KEY, PLAN_CACHE]);
    const e = lpPick(o[LP_KEY] || {}, date, time, name);
    const type = lpDayType(name), d = type && lpDayPlan(o[DP_KEY] || {}, date, type);
    const known = (e && e.text && e.dateMatches !== false && e.text) || (d && d.text) || null;
    if (known) return { ok: true, published: true, text: known, headerDate: lpHeaderDate(known), source: "captured" };
    const cache = o[PLAN_CACHE] || {}, key = date + " " + time + " " + (type || name);
    const hit = cache[key];
    if (hit && Date.now() - hit.at < PLAN_TTL && !msg.fresh) return hit.r;
    const cfg = await getConfig();
    let classId = msg.classId || null, published = false;
    if (!classId) {
      const r = await api({ getUrl: cfg.getUrl, action: "getClassesData", start_date: date, end_date: date, sessionRequire: false, eventIds: [] });
      if (!(r && r.data && Array.isArray(r.data.classes))) return { ok: false };
      const same = (c) => { const ct = ClassTypes.of(c); return (ct ? ct.name : c.className) === (type || name) || String(c.className || "").trim().toLowerCase() === name.trim().toLowerCase(); };
      const c = r.data.classes.find(c => String(c.startTime || "").slice(0, 5) === time && same(c));
      if (c) classId = c.id || c.classId;
    }
    let res;
    if (!classId) res = { ok: true, published: false, text: null };
    else {
      const r = await api({ sessionRequire: false, action: "getClassInfo", classId: Number(classId), companyNum: Number(cfg.companyNum) });
      if (!(r && r.success)) return { ok: false };
      published = true;
      const text = lpHtmlToText(r.data && r.data.description) || null;
      res = { ok: true, published, text, headerDate: text ? lpHeaderDate(text) : null, source: "studio" };
    }
    if (res.text && (!res.headerDate || res.headerDate === date)) await keepPlan(date, time, name, classId, res);
    Object.keys(cache).forEach(k => { if (Date.now() - cache[k].at > 2 * 864e5) delete cache[k]; });
    cache[key] = { at: Date.now(), r: res };
    await chrome.storage.local.set({ [PLAN_CACHE]: cache });
    return res;
  };
  // Health reads plans from the captured store (plans.js). The extension only
  // captures booked and attended lessons; on the phone every plan we fetch for
  // the lesson's own date is kept there too, so a scheduled lesson has its plan
  // later even if it was booked elsewhere. A plan dated for another day is
  // never kept (same rule as capturePlan). Later captures still refresh it.
  async function keepPlan(date, time, name, classId, res) {
    try {
      if (!lpIsStudioClass(name)) return;
      const plans = await getLessonPlans(), key = lpKey(date, time, name), prev = plans[key];
      if (prev && prev.text) return;
      plans[key] = Object.assign({ date, time, className: name, revisions: [], tries: 0 }, prev || {}, {
        classId: classId || (prev && prev.classId) || null, text: res.text, headerDate: res.headerDate || null,
        dateMatches: res.headerDate ? true : null, capturedAt: Date.now(), phase: "day", final: false, error: null, lastError: null
      });
      await chrome.storage.local.set({ [LP_KEY]: plans });
    } catch (e) {}
  }
  // Scheduled lessons of today (weekly slots and one-offs, not skipped): fetch
  // their plan on the hourly sync, so it's kept even when the app isn't opened.
  async function keepScheduledPlans() {
    const today = lpStudioDate(Date.now()), wd = new Date(today + "T12:00:00Z").getUTCDay();
    for (const t of await getTargets()) {
      if (t.enabled === false || !t.time || !t.classFilter) continue;
      if ((t.skipDates || []).includes(today)) continue;
      if (t.mode === "date" ? t.date !== today : Number(t.weekday) !== wd) continue;
      try { await H.lessonPlan({ date: today, time: t.time, className: t.classFilter }); } catch (e) {}
    }
  }
  H.phoneSyncInfo = async () => (await chrome.storage.local.get("bsab_phone_sync")).bsab_phone_sync || null;

  // ---- start-up --------------------------------------------------------------------
  // In Chrome, onStartup resets the sign-in state until a BoostApp page proves
  // it again. The phone engine starts for every background job, so it keeps the
  // last known state and only runs the first-install setup once.
  (async () => {
    const { bsab_phone_init } = await chrome.storage.local.get("bsab_phone_init");
    if (!bsab_phone_init) {
      for (const l of chrome.runtime.onInstalled._ls) { try { await l({ reason: "install" }); } catch (e) {} }
      await chrome.storage.local.set({ bsab_phone_init: Date.now() });
    } else {
      try { await migrateSchema(); } catch (e) {}
      try { await ensurePollAlarm(); } catch (e) {}
    }
    armSnipes();
    K.ready();
  })();
})();
