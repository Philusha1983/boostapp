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

  // Participant card (25 Dec 2026): how many of YOUR past lessons a member of the
  // list was also registered for. BoostApp can't list past classes, but it still
  // answers getClassInfo for a class id we kept, so only lessons whose id was
  // saved can be counted: with a captured plan, or from your bookings page.
  // Lessons you weren't in are never read. Kept on the device: class id →
  // member numbers, no names or photos; never exported, removed on sign-out.
  const LIDS_KEY = "bsab_lesson_ids", ROSTER_KEY = "bsab_rosters", TG_MAX = 250, NEXT_TTL = 5 * 60e3;
  const upcoming = new Map();   // class id → { at, ids }, memory only
  let warming = null;

  // Your bookings page: past ids stay, future ones follow the page (a cancelled booking leaves).
  async function remember(items) {
    try {
      const now = Date.now(), old = (await chrome.storage.local.get(LIDS_KEY))[LIDS_KEY] || {}, map = {};
      for (const k in old) if (old[k].at <= now) map[k] = old[k];
      for (const r of items || []) if (r && r.classId && r.startAt) {
        const p = studioParts(r.startAt);
        map[p.date + " " + p.time] = { id: Number(r.classId), at: r.startAt, name: r.className || "" };
      }
      const keep = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, TG_MAX);
      await chrome.storage.local.set({ [LIDS_KEY]: Object.fromEntries(keep) });
    } catch (e) {}
  }
  // Your past lessons with a known class id, newest first.
  async function myPast() {
    const o = await chrome.storage.local.get([LP_KEY, LIDS_KEY, "bsab_history"]), now = Date.now();
    const plans = o[LP_KEY] || {}, ids = o[LIDS_KEY] || {}, out = [], known = new Set();
    for (const m of Object.values((o.bsab_history || {}).months || {})) for (const r of m.rows || []) {
      const time = String(r.time || "").slice(0, 5), slot = r.date + " " + time;
      known.add(slot);
      if (r.status !== "attended" || studioTimeMs(r.date, time) > now) continue;
      const pl = lpPick(plans, r.date, time, r.className), id = (ids[slot] && ids[slot].id) || (pl && pl.classId);
      if (id) out.push({ id: Number(id), date: r.date, time, className: r.className });
    }
    // Finished, but not in the saved history yet.
    for (const slot in ids) if (!known.has(slot) && ids[slot].at <= now) out.push({ id: ids[slot].id, date: slot.slice(0, 10), time: slot.slice(11), className: ids[slot].name });
    const seen = new Set();
    return out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, TG_MAX);
  }
  // The member numbers on one lesson's list. [] when you aren't on it: several
  // coaches can run the same class at the same hour, and a saved plan may hold
  // the other group's id.
  const plain = (n) => String(n || "").trim().replace(/\s+/g, " ");
  async function memberIds(id, cfg, myName) {
    try {
      const r = await api({ sessionRequire: false, action: "getClassInfo", classId: Number(id), companyNum: Number(cfg.companyNum) });
      const l = r && r.success && r.data && r.data.registered_list;
      if (!Array.isArray(l)) return null;
      return myName && !l.some(p => plain(p.name) === myName) ? [] : l.map(p => Number(p.id)).filter(Boolean);
    } catch (e) { return null; }
  }
  const fourAtATime = async (list, fn) => { let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < list.length) await fn(list[i++]); })); };
  // Who was in each of your past lessons. A finished lesson is read once.
  async function rosters() {
    const cfg = await getConfig(), past = await myPast();
    const myName = plain(((await chrome.storage.local.get("bsab_client")).bsab_client || {}).name);
    const old = (await chrome.storage.local.get(ROSTER_KEY))[ROSTER_KEY] || {}, map = {};
    past.forEach(x => { if (old[x.id]) map[x.id] = old[x.id]; });
    const todo = past.filter(x => !map[x.id]);
    let failed = 0, streak = 0;
    await fourAtATime(todo, async (x) => {
      if (streak >= 8) { failed++; return; }   // BoostApp isn't answering: stop asking, try again next time
      const ids = await memberIds(x.id, cfg, myName);
      if (ids) { streak = 0; map[x.id] = ids; } else { streak++; failed++; }
    });
    if (todo.length > failed) await chrome.storage.local.set({ [ROSTER_KEY]: map });
    return { past, map, failed };
  }
  const warm = () => warming || (warming = rosters().finally(() => { warming = null; }));

  // msg: { memberId, date, time } = the person and the lesson on screen. Without a memberId: just read ahead.
  H.together = async (msg) => {
    const { past, map, failed } = await warm();
    const me = Number(msg.memberId);
    if (!me) return { ok: true };
    const here = msg.date + " " + String(msg.time || "").slice(0, 5), slot = (x) => x.date + " " + x.time;
    const read = past.filter(x => map[x.id] && map[x.id].length), both = read.filter(x => map[x.id].includes(me)), types = {};
    both.forEach(x => { const n = ClassTypes.canonical(x.className) || x.className; types[n] = (types[n] || 0) + 1; });
    const pick = (x) => x ? { date: x.date, time: x.time, className: x.className } : null;
    // Your next booked lesson after the one on screen that they are in too.
    const cfg = await getConfig(), regs = ((await chrome.storage.local.get("bsab_registrations")).bsab_registrations || {}).items || [];
    const next = regs.filter(r => r.classId && r.startAt > Date.now())
      .map(r => Object.assign({ id: Number(r.classId), className: r.className || "" }, studioParts(r.startAt)))
      .filter(x => slot(x) > here).sort((a, b) => slot(a).localeCompare(slot(b))).slice(0, 8);
    await fourAtATime(next, async (x) => {
      const c = upcoming.get(x.id);
      if (c && Date.now() - c.at < NEXT_TTL) return;
      const ids = await memberIds(x.id, cfg);
      if (ids) upcoming.set(x.id, { at: Date.now(), ids });
    });
    return {
      ok: true, n: both.length, checked: read.length, failed,
      since: read.length ? read[read.length - 1].date : null,
      types: Object.entries(types).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n })),
      last: pick(both.find(x => slot(x) !== here)),
      next: pick(next.find(x => (upcoming.get(x.id) || { ids: [] }).ids.includes(me)))
    };
  };
  G.AB_TOGETHER = { remember };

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
    await chrome.storage.local.remove(["bsab_client", "bsab_registrations", "bsab_subscription", "bsab_history", "bsab_lesson_ids", "bsab_rosters"]);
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
