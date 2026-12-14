/*
 * Auto-Book: the after-lesson review (signed 6 Dec 2026; shared with Chrome since 2.0).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Runs in the phone app's engine page (after phone-engine.js) and in the
 * extension's service worker (importScripts from background.js). The review
 * asks on one device (signed 14 Dec 2026): on by default on the phone, off by
 * default in Chrome (Settings switches it on). About 77 minutes after a booked lesson starts
 * (2 minutes after plans.js saves the final copy of its plan) the phone asks
 * "How did FUNCTIONAL go?". The notification opens a review built from that
 * lesson's own plan (workoutlog.js turns the plan into questions); its
 * buttons are Log now, Later (one more reminder, at 20:00) and I wasn't there.
 *
 * Everything stays on the device, in bsab_workout_log:
 *   { "<date> <time> <className>": {
 *       date, time, className, startAt,
 *       status: "pending" | "partial" | "done" | "absent" | "skipped",
 *       askedAt, remindedAt, savedAt, keyLifts,
 *       items: { "A1": { ex, name, st: "done"|"changed"|"skipped", kg, reps[], cal, holdSec, totalReps, sub, reason } },
 *       parts: { "C": "done"|"partly"|"skipped" },
 *       effort (1-10), hurt: { areas[], level, during } | null, notes } }
 * Nothing is sent anywhere.
 */
(function () {
  "use strict";
  const G = typeof self !== "undefined" ? self : window;
  const H = G.UI_HANDLERS = G.UI_HANDLERS || {};
  const PHONE = G.AB_PLATFORM === "phone";
  const W = G.WorkoutLog, P = G.LessonPlanParser;
  const LOG_KEY = "bsab_workout_log", QUEUE_KEY = "bsab_review_queue";
  const PREFIX = "review:", LATER = "reviewLater:";
  const AFTER_START_MS = 77 * 60e3;          // plans.js final capture runs at +75
  const NIGHT_FROM = 22, NIGHT_TO = 7, MORNING = "08:00", EVENING = "20:00";
  const KEEP_PENDING_DAYS = 3;

  const WORDS = {
    en: { title: "How did {cls} go?", again: "Still want to log {cls}?", plan: "{day} · {n} key lifts to log · about 30 seconds", plan1: "{day} · 1 key lift to log · about 30 seconds",
          noPlan: "{day} · effort and notes · about 10 seconds", log: "Log now", later: "Later", absent: "I wasn't there", today: "Today {time}", yday: "Yesterday {time}" },
    he: { title: "איך היה {cls}?", again: "עדיין רוצה לתעד את {cls}?", plan: "{day} · {n} תרגילי מפתח לתעד · כחצי דקה", plan1: "{day} · תרגיל מפתח אחד לתעד · כחצי דקה",
          noPlan: "{day} · מאמץ והערות · כעשר שניות", log: "לתעד עכשיו", later: "אחר כך", absent: "לא הייתי", today: "היום {time}", yday: "אתמול {time}" },
    uk: { title: "Як пройшло {cls}?", again: "Ще хочете записати {cls}?", plan: "{day} · {n} ключових вправ · близько 30 секунд", plan1: "{day} · 1 ключова вправа · близько 30 секунд",
          noPlan: "{day} · зусилля й нотатки · близько 10 секунд", log: "Записати", later: "Пізніше", absent: "Мене не було", today: "Сьогодні {time}", yday: "Учора {time}" },
    ru: { title: "Как прошло {cls}?", again: "Ещё хотите записать {cls}?", plan: "{day} · {n} ключевых упражнений · около 30 секунд", plan1: "{day} · 1 ключевое упражнение · около 30 секунд",
          noPlan: "{day} · усилие и заметки · около 10 секунд", log: "Записать", later: "Позже", absent: "Меня не было", today: "Сегодня {time}", yday: "Вчера {time}" },
    ar: { title: "كيف كان {cls}؟", again: "هل ما زلت تريد تسجيل {cls}؟", plan: "{day} · {n} تمارين أساسية للتسجيل · نحو 30 ثانية", plan1: "{day} · تمرين أساسي واحد للتسجيل · نحو 30 ثانية",
          noPlan: "{day} · الجهد والملاحظات · نحو 10 ثوانٍ", log: "سجّل الآن", later: "لاحقًا", absent: "لم أحضر", today: "اليوم {time}", yday: "أمس {time}" }
  };
  const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m);

  const studioHour = (ms) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" }).format(ms));
  const keyOf = (q) => lpKey(q.date, q.time, q.className);

  async function getLog() { return (await chrome.storage.local.get(LOG_KEY))[LOG_KEY] || {}; }
  async function putEntry(key, patch) {
    const log = await getLog();
    log[key] = Object.assign({}, log[key] || {}, patch);
    await chrome.storage.local.set({ [LOG_KEY]: log });
    return log[key];
  }
  // Ask on one device: the phone asks unless switched off, Chrome only if switched on.
  const enabled = async () => { const v = (await getConfig()).workoutReview; return PHONE ? v !== false : v === true; };

  // ---- notifications: the phone app's own (buttons handled in Kotlin), or Chrome's ----
  const NOTE = G.AB_REVIEW_NOTIFY || {
    show(id, title, body, key, actions) {
      // Chrome shows at most two buttons: Log now and Later (or I wasn't there on a reminder).
      const btns = actions.filter(a => a.id !== "log").slice(0, 1);
      const opts = { type: "basic", iconUrl: "icons/icon128.png", title, message: body, priority: 2,
        buttons: [{ title: actions[0].label }].concat(btns.map(a => ({ title: a.label }))) };
      chrome.storage.session.set({ ["rvnote:" + id]: { key, actions: ["log"].concat(btns.map(a => a.id)) } }).catch(() => {});
      chrome.notifications.create(id, opts);
    },
    clear(id) { try { chrome.notifications.clear(id); } catch (e) {} }
  };
  if (!G.AB_REVIEW_NOTIFY && chrome.notifications && chrome.notifications.onButtonClicked) {
    const openReview = (key) => chrome.tabs.create({ url: chrome.runtime.getURL("ui/index.html?full=1&review=" + encodeURIComponent(key)) });
    const act = async (id, idx) => {
      const o = await chrome.storage.session.get("rvnote:" + id), n = o["rvnote:" + id];
      if (!n) return;
      const a = n.actions[idx] || "log";
      if (a === "log") openReview(n.key); else await H.workoutAction({ key: n.key, action: a });
      NOTE.clear(id);
    };
    chrome.notifications.onButtonClicked.addListener((id, idx) => { if (id.startsWith(PREFIX)) act(id, idx); });
    chrome.notifications.onClicked.addListener((id) => { if (id.startsWith(PREFIX)) act(id, 0); });
  }

  // ---- 1. one alarm per booked lesson ------------------------------------------------
  // Booked = in BoostApp's registrations (synced hourly and after every booking).
  // A future lesson that leaves the list was cancelled: its alarm goes too.
  async function armReviews() {
    try {
      const o = await chrome.storage.local.get(["bsab_registrations", QUEUE_KEY]);
      const regs = o.bsab_registrations || {}, items = regs.items || [], queue = o[QUEUE_KEY] || {};
      const now = Date.now(), on = await enabled();
      const have = new Set((await chrome.alarms.getAll()).filter(a => a.name.startsWith(PREFIX)).map(a => a.name));
      const booked = new Set();
      if (on) items.forEach(r => {
        if (!r.startAt || !r.time || !r.className) return;
        const when = r.startAt + AFTER_START_MS;
        if (when < now - 6 * 3600e3) return;
        booked.add(String(r.startAt));
        queue[r.startAt] = { date: lpStudioDate(r.startAt), time: String(r.time).slice(0, 5), className: r.className, startAt: r.startAt };
        if (when > now && !have.has(PREFIX + r.startAt)) chrome.alarms.create(PREFIX + r.startAt, { when });
      });
      for (const s of Object.keys(queue)) {
        const startAt = Number(s), synced = regs.syncedAt || 0;
        const cancelled = !booked.has(s) && synced > 0 && synced < startAt;   // list fetched before the lesson, lesson not on it
        if (!on || cancelled || startAt + KEEP_PENDING_DAYS * 864e5 < now) {
          delete queue[s];
          if (have.has(PREFIX + s)) await chrome.alarms.clear(PREFIX + s);
        }
      }
      await chrome.storage.local.set({ [QUEUE_KEY]: queue });
    } catch (e) { console.log("[Auto-Book] armReviews failed:", String(e && e.message || e)); }
  }

  // ---- 2. the lesson's plan, as questions ------------------------------------------
  async function planFor(q) {
    const o = await chrome.storage.local.get([LP_KEY, DP_KEY]);
    let e = lpPick(o[LP_KEY] || {}, q.date, q.time, q.className);
    if ((!e || !e.text || !e.final) && lpIsStudioClass(q.className) && Date.now() > q.startAt + 65 * 60e3) {
      try { e = await capturePlan({ date: q.date, time: q.time, className: q.className, startAt: q.startAt }, "final"); } catch (x) {}
    }
    if (e && e.text && e.dateMatches !== false) return { text: e.text, links: e.links || [] };
    const type = lpDayType(q.className), d = type && lpDayPlan(o[DP_KEY] || {}, q.date, type);
    return d && d.text ? { text: d.text, links: d.links || [] } : { text: null, links: [] };
  }
  function keyLiftsOf(plan) {
    try { return plan.text ? W.buildReview(P.parsePlan(plan.text, { date: null }), plan.links).keyLifts : 0; } catch (e) { return 0; }
  }

  // ---- 3. the notification ---------------------------------------------------------
  async function ask(q, again) {
    const key = keyOf(q), log = await getLog(), cur = log[key];
    if (cur && cur.status && cur.status !== "pending") return;     // logged, partly logged or "wasn't there"
    const cfg = await getConfig(), w = WORDS[cfg.lang] || WORDS.en;
    const plan = await planFor(q), n = keyLiftsOf(plan);
    const today = lpStudioDate(Date.now()) === q.date;
    const day = fill(today ? w.today : w.yday, { time: q.time });
    const body = fill(n === 1 ? w.plan1 : n ? w.plan : w.noPlan, { day, n });
    await putEntry(key, Object.assign({ date: q.date, time: q.time, className: q.className, startAt: q.startAt, status: "pending", keyLifts: n },
      again ? { remindedAt: Date.now() } : { askedAt: Date.now() }));
    const actions = [{ id: "log", label: w.log }].concat(again ? [] : [{ id: "later", label: w.later }], [{ id: "absent", label: w.absent }]);
    const title = fill(again ? w.again : w.title, { cls: q.className });
    NOTE.show(PREFIX + q.startAt, title, body, key, actions);
    console.log("[Auto-Book] review asked", key, again ? "(reminder)" : "", n + " key lifts");
  }

  // Never at night: a lesson that ends late is asked about at 08:00.
  function quietUntil(ms) {
    const hr = studioHour(ms);
    if (hr >= NIGHT_FROM || hr < NIGHT_TO) {
      const ds = lpStudioDate(hr >= NIGHT_FROM ? ms + 12 * 3600e3 : ms);
      return studioTimeMs(ds, MORNING);
    }
    return null;
  }

  chrome.alarms.onAlarm.addListener(async (a) => {
    if (!a || !a.name) return;
    if (a.name === "poll") { await armReviews(); return; }
    const later = a.name.startsWith(LATER);
    if (!later && !a.name.startsWith(PREFIX)) return;
    if (!(await enabled())) return;
    const s = a.name.slice(later ? LATER.length : PREFIX.length);
    const q = ((await chrome.storage.local.get(QUEUE_KEY))[QUEUE_KEY] || {})[s];
    if (!q) return;
    const quiet = quietUntil(Date.now());
    if (quiet) { chrome.alarms.create(a.name, { when: quiet }); return; }
    await ask(q, later);
  });

  // Notification buttons (Kotlin ReviewActionReceiver) and the review screen.
  H.workoutAction = async (msg) => {
    const key = String(msg.key || ""), log = await getLog(), e = log[key];
    if (!e) return { ok: false };
    NOTE.clear(PREFIX + e.startAt);
    // "Wasn't there" and "Skip this lesson" (the My lessons card) close the review;
    // prevStatus lets the card's Undo put it back.
    if (msg.action === "absent" || msg.action === "skip") {
      await chrome.alarms.clear(LATER + e.startAt);
      await putEntry(key, { status: msg.action === "skip" ? "skipped" : "absent", prevStatus: e.status === "partial" ? "partial" : "pending", savedAt: Date.now(), laterAt: null });
      return { ok: true };
    }
    if (msg.action === "undo") {
      await chrome.alarms.clear(LATER + e.startAt);
      const back = e.status === "skipped" || e.status === "absent" ? (e.prevStatus || "pending") : e.status;
      await putEntry(key, { status: back, laterAt: null });
      return { ok: true };
    }
    if (msg.action === "later") {
      const now = Date.now();
      let when = Math.max(studioTimeMs(lpStudioDate(now), EVENING), now + 60 * 60e3);
      const quiet = quietUntil(when); if (quiet) when = quiet;
      chrome.alarms.create(LATER + e.startAt, { when });
      await putEntry(key, { laterAt: when });
      return { ok: true, at: when };
    }
    return { ok: false };
  };

  // Reviews still waiting for an answer (newest first): the Lessons tab shows them.
  const isoDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
  H.workoutPending = async () => {
    const log = await getLog(), now = Date.now();
    return Object.entries(log)
      .filter(([, e]) => (e.status === "pending" || e.status === "partial") && e.startAt && now - e.startAt < KEEP_PENDING_DAYS * 864e5)
      // "Remind me later" hides the card until the reminder comes.
      .filter(([, e]) => !(e.laterAt && e.laterAt > now))
      // BoostApp's booked list keeps the date as display text ("Mon 07/12 20:00"),
      // which older queue entries copied: the banner then read "undefined NaN/0".
      // The start time always has the real day.
      .map(([key, e]) => ({ key, date: isoDay(e.date) ? e.date : lpStudioDate(e.startAt), time: e.time || "", className: e.className || "", status: e.status, keyLifts: e.keyLifts || 0 }))
      .sort((x, y) => y.date.localeCompare(x.date) || y.time.localeCompare(x.time));
  };
  // One review: the saved answers, the plan (text + video links) and the rest of the log (for "Last time").
  H.workoutGet = async (msg) => {
    const key = String(msg.key || ""), log = await getLog(), e = log[key];
    if (!e) return { ok: false };
    if (!isoDay(e.date) && e.startAt) e.date = lpStudioDate(e.startAt);
    const plan = await planFor(e);
    const cfg = await getConfig();
    const others = {};
    Object.keys(log).forEach(k => { if (k !== key && log[k].items && log[k].date <= e.date) others[k] = log[k]; });
    return { ok: true, key, entry: e, plan, log: others, steps: cfg.workoutSteps || null };
  };
  // Save (partly or done). Answers are merged into the entry; status says which.
  H.workoutSave = async (msg) => {
    const key = String(msg.key || ""), log = await getLog();
    if (!log[key]) return { ok: false };
    const d = msg.data || {}, patch = { savedAt: Date.now(), status: msg.final ? "done" : "partial" };
    ["items", "parts", "effort", "hurt", "notes"].forEach(f => { if (f in d) patch[f] = d[f]; });
    const e = await putEntry(key, patch);
    NOTE.clear(PREFIX + e.startAt);
    await chrome.alarms.clear(LATER + e.startAt);
    return { ok: true, entry: e };
  };

  // A finished lesson you want to log yourself (Lesson info › Log workout):
  // works on either device, whether or not this one asks after lessons.
  H.workoutStart = async (msg) => {
    const startAt = Number(msg.startAt) || 0, time = String(msg.time || "").slice(0, 5), className = String(msg.className || "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(msg.date || "") ? msg.date : (startAt ? lpStudioDate(startAt) : "");
    if (!date || !time || !className) return { ok: false };
    const key = lpKey(date, time, className), log = await getLog();
    if (!log[key]) {
      const n = keyLiftsOf(await planFor({ date, time, className, startAt: startAt || studioTimeMs(date, time) }));
      await putEntry(key, { date, time, className, startAt: startAt || studioTimeMs(date, time), status: "pending", keyLifts: n, askedAt: Date.now(), self: true });
    }
    return { ok: true, key };
  };
  // Re-arm whenever the bookings change (a booking, the hourly sync), or the switch moves.
  let armTimer = null;
  const rearm = () => { clearTimeout(armTimer); armTimer = setTimeout(armReviews, 500); };
  if (PHONE) {
    // The phone's storage has no onChanged events, so watch the writes.
    const local = chrome.storage.local, realSet = local.set;
    local.set = function (obj, cb) {
      const r = realSet.call(local, obj, cb);
      if (obj && (obj.bsab_registrations || obj.bsab_config)) rearm();
      return r;
    };
  } else {
    chrome.storage.onChanged.addListener((ch, areaName) => { if (areaName === "local" && (ch.bsab_registrations || ch.bsab_config)) rearm(); });
  }
  armReviews();
})();
