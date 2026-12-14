/*
 * Auto-Book: engine commands the shared screens (ui/) need, for the phone app
 * and for Chrome (extension 2.0, one set of screens for both, signed 14 Dec 2026).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Loaded after background.js: by importScripts at its end in Chrome, and by a
 * <script> tag in the phone's engine page. Commands go in UI_HANDLERS, which
 * background.js's message listener asks first. The phone engine
 * (phone-engine.js) answers a few of the same commands its own way first.
 */
(function () {
  "use strict";
  const G = typeof self !== "undefined" ? self : window;
  const H = G.UI_HANDLERS = G.UI_HANDLERS || {};
  const PHONE = G.AB_PLATFORM === "phone";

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

  if (PHONE) return;   // the rest is Chrome's own way of doing what phone-engine.js does on the phone

  // "Checked BoostApp n min ago" and Refresh: in Chrome the hourly poll and
  // the BoostApp tab keep things fresh, so Refresh runs one full sync now.
  H.phoneSync = async () => {
    const cfg = await getConfig(), out = { reason: "manual", at: Date.now() };
    try { out.home = await syncHome(); } catch (e) { out.home = String(e); }
    try { await getSchedule(cfg); out.schedule = true; } catch (e) { out.schedule = String(e); }
    try { await pollAll(); } catch (e) {}
    await chrome.storage.local.set({ bsab_phone_sync: out });
    return new Promise((resolve) => bgOnMessage({ cmd: "getState" }, {}, resolve));
  };
  H.phoneSyncInfo = async () => (await chrome.storage.local.get("bsab_phone_sync")).bsab_phone_sync || null;

  // Sign out of BoostApp in this Chrome profile too, so Sign in really asks again.
  H.signOut = async () => {
    await chrome.storage.local.remove(["bsab_client", "bsab_registrations", "bsab_subscription", "bsab_history"]);
    await chrome.storage.local.set({ bsab_auth: { loggedIn: false, checkedAt: Date.now(), reason: "signed out in Chrome" } });
    let cleared = 0;
    try {
      for (const c of await chrome.cookies.getAll({ domain: "app.boostapp.co.il" })) {
        await chrome.cookies.remove({ url: "https://app.boostapp.co.il" + (c.path || "/"), name: c.name, storeId: c.storeId });
        cleared++;
      }
    } catch (e) {}
    return { ok: true, cookiesCleared: cleared };
  };

  // New version? The extension's own check (GitHub's latest release), in the shape Settings reads.
  H.phoneUpdateCheck = async (msg) => {
    const mine = chrome.runtime.getManifest().version;
    let info = (await chrome.storage.local.get("bsab_update")).bsab_update;
    if (msg && msg.force || !info || Date.now() - (info.checkedAt || 0) > 6 * 3600e3) info = (await checkForUpdate()) || info;
    if (!info || !info.latest) return { ok: false };
    return { ok: true, chrome: true, latest: info.latest, url: info.url, newer: cmpVersions(info.latest, mine) > 0 };
  };

  // What Send feedback attaches when "diagnostic info" is on.
  H.diagInfo = async () => {
    const cfg = await getConfig();
    const o = await chrome.storage.local.get(["bsab_targets", "bsab_auth", "bsab_phone_sync", "bsab_registrations"]);
    const targets = o.bsab_targets || [];
    return {
      studio: cfg.companyNum || null, lang: cfg.lang, autoBook: cfg.autoBook !== false,
      signedIn: !!(o.bsab_auth && o.bsab_auth.loggedIn), authReason: (o.bsab_auth && o.bsab_auth.reason) || null,
      weekly: targets.filter(t => t.mode !== "date" && t.enabled !== false).length,
      oneOff: targets.filter(t => t.mode === "date" && t.enabled !== false).length,
      booked: ((o.bsab_registrations && o.bsab_registrations.items) || []).length,
      lastSync: o.bsab_phone_sync || null,
      chrome: { version: chrome.runtime.getManifest().version, ua: (G.navigator && navigator.userAgent) || "" },
      log: []
    };
  };
})();
