/*
 * Auto-Book for Android: the live lesson card (signed 15 Dec 2026).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Like a food-delivery tracker, but for a lesson: while you train, one
 * notification follows the plan's parts (Warm-up, A, B, C) as coloured
 * segments. On Android 16+ it is a Live Update (status bar chip, lock screen,
 * always-on display); older phones show the same card with a plain bar.
 *
 *  - Starts from "Start live lesson" on the 5-minute reminder, or by itself
 *    at the lesson's start when Settings › Live lesson card › Start by itself
 *    is on (Android only allows it once the lesson is under way and yours).
 *  - Part times are the plan's estimate (LessonParts.guessV0). "Next part"
 *    moves the card to the next part now, and the moments you tap become the
 *    real part start times on the Health heart-rate chart.
 *  - When a part with lifts ends, the phone buzzes once and the card offers
 *    "✓ A as planned" (today's targets, one tap) and Change (the small sheet,
 *    just that part). The after-lesson question then asks only for the rest.
 *  - The app wakes only at part ends (exact alarms "exact:live:"); the
 *    countdown in the chip ticks by itself.
 *
 * State: bsab_live_lesson (one lesson at a time). Nothing leaves the phone.
 */
(function () {
  "use strict";
  const G = window, H = G.UI_HANDLERS, R = G.AB_REVIEW, K = G.AutoBookEngine;
  const P = G.LessonPlanParser, LP = G.LessonParts;
  if (!H || !R || !K) return;
  const KEY = "bsab_live_lesson", LPARTS_KEY = "bsab_lesson_parts", ALARM = "exact:live:";
  const LESSON_MIN = 60;                    // BoostApp's booked list has no end time; studio lessons run an hour
  const END_GRACE_MS = 10 * 60e3;           // a late coach: the card stays up to 10 min past the hour
  const COLORS = { W: "#8FA39C", A: "#19C99C", B: "#4AA3FF", C: "#FF9A3C", D: "#E86BB0", E: "#F5D32A", F: "#B59CFF" };

  const WORDS = {
    en: { warm: "Warm-up", startsAt: "{cls} starts at {time}", next: "Next: {p}", nextPart: "Next part", stop: "Stop", change: "Change",
      asPlanned: "✓ Log {p}", ask: "{p} done? One tap logs it with today's targets.", done: "{cls} done", doneB: "{n} of {m} parts logged in class",
      last: "Last part", saved: "{p} saved ✓" },
    he: { warm: "חימום", startsAt: "{cls} מתחיל ב-{time}", next: "הבא: {p}", nextPart: "לחלק הבא", stop: "לעצור", change: "לשנות",
      asPlanned: "✓ לתעד {p}", ask: "סיימת את {p}? נגיעה אחת מתעדת לפי היעדים של היום.", done: "{cls} הסתיים", doneB: "{n} מתוך {m} חלקים תועדו בשיעור",
      last: "החלק האחרון", saved: "{p} נשמר ✓" },
    uk: { warm: "Розминка", startsAt: "{cls} починається о {time}", next: "Далі: {p}", nextPart: "Наступна частина", stop: "Зупинити", change: "Змінити",
      asPlanned: "✓ Записати {p}", ask: "{p} готово? Один дотик запише за сьогоднішніми цілями.", done: "{cls} завершено", doneB: "{n} з {m} частин записано на занятті",
      last: "Остання частина", saved: "{p} збережено ✓" },
    ru: { warm: "Разминка", startsAt: "{cls} начинается в {time}", next: "Дальше: {p}", nextPart: "Следующая часть", stop: "Остановить", change: "Изменить",
      asPlanned: "✓ Записать {p}", ask: "{p} готово? Одно касание запишет по сегодняшним целям.", done: "{cls} закончено", doneB: "{n} из {m} частей записано на занятии",
      last: "Последняя часть", saved: "{p} сохранено ✓" },
    ar: { warm: "إحماء", startsAt: "{cls} يبدأ في {time}", next: "التالي: {p}", nextPart: "الجزء التالي", stop: "إيقاف", change: "تغيير",
      asPlanned: "✓ سجّل {p}", ask: "انتهى {p}؟ لمسة واحدة تسجّله بأهداف اليوم.", done: "انتهى {cls}", doneB: "سُجّل {n} من {m} أجزاء في الدرس",
      last: "الجزء الأخير", saved: "تم حفظ {p} ✓" }
  };
  const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m);
  const fmtKg = (v) => (Math.round(v * 100) / 100).toString();
  const lenOf = (st) => st.lenMs || LESSON_MIN * 60e3;
  const get = async () => (await chrome.storage.local.get(KEY))[KEY] || null;
  const put = async (st) => { await chrome.storage.local.set({ [KEY]: st }); return st; };
  const log = (...a) => console.log("[Auto-Book] live", ...a);

  // The sheet and the review engine look the lesson up by its log key.
  G.AB_LIVE_LESSON = (key) => {
    const st = G.__abLiveCache;
    return st && st.key === key ? { date: st.date, time: st.time, className: st.className, startAt: st.startAt } : null;
  };
  const remember = (st) => { G.__abLiveCache = st; return st; };
  get().then(remember).catch(() => {});

  // ---- the lesson's parts, as times --------------------------------------------------
  async function build(q, scale) {
    const plan = await R.planFor(q);
    let parsed = null;
    try { if (plan.text) parsed = P.parsePlan(plan.text, { date: q.date }); } catch (e) {}
    const total = LESSON_MIN * 60;
    let segs = null;
    try { if (parsed && LP) segs = LP.guessV0(parsed, total); } catch (e) {}
    if (!segs || segs.length < 2) segs = [{ key: "W", label: "", t0: 0, t1: total }];
    // Lifts per part with today's targets (the same numbers "as planned" saves).
    let lifts = [];
    try {
      const entries = await R.fillWeeks(await R.getLog());
      const pl = await R.planned(Object.assign({}, q, { items: null }), entries);
      lifts = pl.lifts.map(l => ({ key: l.key, part: l.part, name: l.name, target: l.target, unit: l.unit, equipment: l.equipment }));
    } catch (e) {}
    const f = scale || 1;
    const parts = segs.map((s, i) => {
      // Parts sit back to back: a gap belongs to the part before it.
      const t1 = i < segs.length - 1 ? segs[i + 1].t0 : total;
      return { key: s.key, label: s.key === "W" ? "" : (s.label || ""), t0: q.startAt + s.t0 * 1000 * f, t1: q.startAt + t1 * 1000 * f,
        est0: s.t0, logs: lifts.some(l => l.part === s.key) };
    });
    return { parts, lifts };
  }

  const partName = (p, w) => p.key === "W" ? w.warm : p.key + (p.label ? " · " + p.label : "");
  function liftText(l) {
    const name = l.name.length > 24 ? l.name.split(/\s+/).slice(0, 4).join(" ") : l.name;
    if (l.target == null || !l.unit) return name;
    return name + " " + (l.equipment === "kettlebell" ? fmtKg(l.target) + " kg" : fmtKg(l.target) + " " + (l.unit === "lb" ? "lb" : "kg"));
  }
  const curIndex = (st, now) => {
    let i = st.parts.findIndex(p => now >= p.t0 && now < p.t1);
    if (i < 0) i = now < st.parts[0].t0 ? -1 : st.parts.length - 1;
    return i;
  };
  // The newest part with lifts that has ended and isn't logged yet.
  const toLog = (st, i) => {
    for (let j = i - 1; j >= 0; j--) { const p = st.parts[j]; if (p.logs && !st.logged[p.key]) return p; if (p.logs) break; }
    return null;
  };

  // ---- the notification ---------------------------------------------------------------
  async function render(st, opts) {
    opts = opts || {};
    const cfg = await getConfig(), w = WORDS[cfg.lang] || WORDS.en, now = Date.now();
    const i = curIndex(st, now), first = st.parts[0], lastP = st.parts[st.parts.length - 1];
    const span = lastP.t1 - first.t0;
    const payload = { title: "", text: "", sub: st.className, chronoTo: 0, progress: 0, max: Math.round(span / 1000),
      segments: st.parts.map(p => ({ len: Math.max(1, Math.round((p.t1 - p.t0) / 1000)), color: COLORS[p.key] || "#19C99C" })),
      points: st.parts.slice(1).map(p => ({ pos: Math.round((p.t0 - first.t0) / 1000), color: "#E8F2EE" })),
      actions: [], key: st.key, alert: !!opts.alert, chip: "" };
    if (i < 0) {
      payload.title = fill(w.startsAt, { cls: st.className, time: st.time });
      const nx = st.parts.find(p => p.key !== "W") || first;
      payload.text = fill(w.next, { p: partName(nx, w) });
      payload.chronoTo = first.t0;
      payload.actions.push({ id: "live:stop", label: w.stop });
    } else {
      const p = st.parts[i];
      payload.progress = Math.max(0, Math.min(payload.max, Math.round((now - first.t0) / 1000)));
      payload.chronoTo = p.t1;
      payload.title = partName(p, w);
      payload.chip = p.key === "W" ? "" : p.key;
      const mine = st.lifts.filter(l => l.part === p.key).map(liftText);
      const nx = st.parts[i + 1];
      const lines = [];
      if (mine.length) lines.push(mine.join(" · "));
      else if (nx) lines.push(fill(w.next, { p: partName(nx, w) + (st.lifts.some(l => l.part === nx.key) ? " · " + st.lifts.filter(l => l.part === nx.key).map(liftText).join(" · ") : "") }));
      else lines.push(w.last);
      const pend = toLog(st, i);
      if (pend) {
        lines.unshift(fill(w.ask, { p: pend.key }));
        payload.actions.push({ id: "live:planned:" + pend.key, label: fill(w.asPlanned, { p: pend.key }) });
        payload.actions.push({ id: "live:change:" + pend.key, label: w.change });
      }
      if (nx) payload.actions.push({ id: "live:next", label: w.nextPart });
      if (payload.actions.length < 3) payload.actions.push({ id: "live:stop", label: w.stop });
      payload.text = lines.join("\n");
    }
    if (K.notifyLive) K.notifyLive(JSON.stringify(payload));
  }

  // Lesson over: a last, ordinary card (not pinned, gone after 15 minutes, before the
  // after-lesson question) that says how much was logged and still offers the last part.
  async function renderDone(st) {
    const cfg = await getConfig(), w = WORDS[cfg.lang] || WORDS.en;
    const keyParts = st.parts.filter(p => p.logs), n = keyParts.filter(p => st.logged[p.key]).length;
    const pend = keyParts.filter(p => !st.logged[p.key]).pop();
    const actions = pend ? [{ id: "live:planned:" + pend.key, label: fill(w.asPlanned, { p: pend.key }) }, { id: "live:change:" + pend.key, label: w.change }] : [];
    K.notifyLive(JSON.stringify({ final: true, title: fill(w.done, { cls: st.className }), text: keyParts.length ? fill(w.doneB, { n, m: keyParts.length }) : "",
      sub: st.className, chronoTo: 0, progress: 1, max: 1, segments: [], points: [], actions, key: st.key, alert: true, chip: "" }));
  }

  // One exact alarm: the next part end (or the lesson's end).
  async function arm(st) {
    await chrome.alarms.clear(ALARM + "tick");
    const now = Date.now(), nx = st.parts.map(p => p.t0).concat([st.parts[st.parts.length - 1].t1]).find(t => t > now + 5e3);
    if (nx) chrome.alarms.create(ALARM + "tick", { when: nx });
    else chrome.alarms.create(ALARM + "tick", { when: now + 60e3 });
  }

  async function start(q, auto, demo) {
    const cur = await get();
    if (cur && cur.key === R.keyOf(q) && !cur.ended) { await render(cur); return { ok: true, already: true }; }
    if (cur && !cur.ended) await finish(cur, "another lesson started");
    const f = demo ? demo.min / LESSON_MIN : 1;
    const b = await build(q, f);
    const st = remember(await put({ key: R.keyOf(q), date: q.date, time: q.time, className: q.className, startAt: q.startAt,
      lenMs: LESSON_MIN * 60e3 * f, demo: demo ? true : undefined,
      parts: b.parts, lifts: b.lifts, logged: {}, taps: {}, started: Date.now(), auto: !!auto, lastIndex: curIndex({ parts: b.parts }, Date.now()) }));
    log("start", st.key, b.parts.map(p => p.key).join(""), auto ? "(auto)" : "");
    await render(st);
    await arm(st);
    return { ok: true };
  }

  async function finish(st, why, final) {
    st.ended = Date.now();
    remember(await put(st));
    await chrome.alarms.clear(ALARM + "tick");
    if (final && K.notifyLive) await renderDone(st);
    else if (K.notifyLiveClear) K.notifyLiveClear();
    if (st.demo) await dropDemo(st); else await saveRealTimes(st);
    log("end", st.key, why || "");
  }

  // "Next part" taps become the part start times on the Health chart (signed 15 Dec 2026),
  // unless you already moved the bands there by hand.
  async function saveRealTimes(st) {
    if (!Object.keys(st.taps || {}).length) return;
    const o = await chrome.storage.local.get(LPARTS_KEY), all = o[LPARTS_KEY] || {};
    const had = all[st.key];
    if (had && had.segs && had.guess !== "live") return;
    const rel = (t) => Math.max(0, Math.round((t - st.startAt) / 1000));
    const segs = st.parts.map((p, i) => ({ key: p.key, t0: rel(p.t0), t1: rel(i < st.parts.length - 1 ? st.parts[i + 1].t0 : p.t1) }));
    all[st.key] = { savedAt: new Date().toISOString(), guess: "live", segs, auto: null };
    await chrome.storage.local.set({ [LPARTS_KEY]: all });
  }

  // ---- buttons ---------------------------------------------------------------------------
  async function lessonFromMsg(msg) {
    let startAt = Number(msg.startAt) || 0;
    const regs = ((await chrome.storage.local.get("bsab_registrations")).bsab_registrations || {}).items || [];
    let r = null;
    if (startAt) r = regs.find(x => Number(x.startAt) === startAt);
    else {
      const k = String(msg.key || "").replace(/^plan:/, "");
      r = regs.find(x => x.startAt && x.time && x.className && R.keyOf({ date: lpStudioDate(x.startAt), time: String(x.time).slice(0, 5), className: x.className }) === k);
    }
    if (!r || !r.startAt) return null;
    return { date: lpStudioDate(r.startAt), time: String(r.time).slice(0, 5), className: r.className, startAt: Number(r.startAt) };
  }

  H.liveAction = async (msg) => {
    const a = String(msg.action || "");
    if (a === "liveStart") {
      const q = await lessonFromMsg(msg);
      if (!q) { log("start: lesson not found"); return { ok: false }; }
      if (Date.now() > q.startAt + LESSON_MIN * 60e3) return { ok: false, over: true };
      return start(q, !!msg.auto);
    }
    const st = await get();
    const lateLog = st && st.ended && !st.demo && a.startsWith("live:planned:") && Date.now() - st.ended < 20 * 60e3;
    if (!st || (st.ended && !lateLog)) { if (K.notifyLiveClear) K.notifyLiveClear(); return { ok: false }; }
    remember(st);
    if (a === "live:stop") { await finish(st, "stopped"); return { ok: true }; }
    if (a === "live:next") {
      const now = Date.now(), i = curIndex(st, now), j = i + 1;
      if (j >= st.parts.length) return { ok: false };
      // The next part starts now; everything after it moves by the same amount.
      const d = now - st.parts[j].t0;
      st.parts[i].t1 = now;
      for (let k = j; k < st.parts.length; k++) { st.parts[k].t0 += d; st.parts[k].t1 += d; }
      st.taps[st.parts[j].key] = now;
      remember(await put(st));
      await render(st, { alert: false });
      await arm(st);
      return { ok: true };
    }
    if (a.startsWith("live:planned:")) {
      const part = a.slice(13);
      const r = await R.partSave({ date: st.date, time: st.time, className: st.className, startAt: st.startAt }, part, {});
      if (r.ok) { st.logged[part] = "planned"; remember(await put(st)); }
      if (st.ended) await renderDone(st); else await render(st);
      return r;
    }
    return { ok: false };
  };
  // The sheet saved a part (Change): the card drops that part's question.
  H.liveAfterSave = async (part) => {
    const st = await get();
    if (!st) return;
    st.logged[part] = "changed";
    remember(await put(st));
    if (st.ended) { if (Date.now() - st.ended < 20 * 60e3) await renderDone(st); return; }
    await render(st);
  };

  // ---- demo (QA phone over ADB: LiveDemoReceiver) ----------------------------------------
  // A whole lesson squeezed into a few minutes, from the newest posted plan, so the
  // card can be watched on a test phone. Its log entry, plan copy and part times
  // are removed when it ends.
  H.liveDemo = async (msg) => {
    const min = Math.max(3, Math.min(60, Number(msg.min) || 8));
    const plans = await getLessonPlans();
    const pick = Object.values(plans).filter(e => e && e.text).sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)))
      .find(e => { try { return P.parsePlan(e.text, { date: e.date }).blocks.filter(x => x.items && x.items.length).length >= 2; } catch (x) { return false; } });
    if (!pick) { log("demo: no posted plan with parts on this phone"); return { ok: false, why: "no plan" }; }
    const now = Date.now(), startAt = now - (now % 60e3);
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt);
    const q = { date: lpStudioDate(startAt), time, className: (pick.className || "LESSON") + " DEMO", startAt };
    plans[R.keyOf(q)] = Object.assign({}, pick, { date: q.date, time, className: q.className, dateMatches: true, final: true, demo: true });
    await chrome.storage.local.set({ [LP_KEY]: plans });
    log("demo from", pick.date, pick.time, pick.className, min + " min");
    return start(q, false, { min });
  };
  async function dropDemo(st) {
    const o = await chrome.storage.local.get([LP_KEY, "bsab_workout_log"]);
    const plans = o[LP_KEY] || {}, wl = o.bsab_workout_log || {};
    delete plans[st.key]; delete wl[st.key];
    await chrome.storage.local.set({ [LP_KEY]: plans, bsab_workout_log: wl });
  }

  chrome.alarms.onAlarm.addListener(async (al) => {
    if (!al || al.name !== ALARM + "tick") return;
    const st = await get();
    if (!st || st.ended) return;
    remember(st);
    const now = Date.now(), lastEnd = st.parts[st.parts.length - 1].t1;
    if (now >= lastEnd - 5e3 && now >= st.startAt + lenOf(st) - 5e3) { await finish(st, "lesson over", true); return; }
    if (now > st.startAt + lenOf(st) + END_GRACE_MS) { await finish(st, "late"); return; }
    const i = curIndex(st, now);
    // A part with lifts just ended: one buzz, with the log question.
    const alert = i !== st.lastIndex && !!toLog(st, i);
    st.lastIndex = i;
    remember(await put(st));
    await render(st, { alert });
    await arm(st);
  });

  // After a restart (phone or app update) the card comes back if the lesson is still on.
  get().then(async (st) => {
    if (!st || st.ended) return;
    if (Date.now() > st.startAt + lenOf(st) + END_GRACE_MS) { await finish(st, "found after the lesson"); return; }
    remember(st); await render(st); await arm(st);
  }).catch(() => {});
})();
