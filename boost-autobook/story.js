/*
 * Auto-Book: the training story, the part that decides what to tell.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Signed 23 Dec 2026. A story covers one period (a month, the last 30 or 90
 * days) and nothing outside it. This file turns the saved history, workout
 * log, heart rate and lesson plans into a list of pages; ui/story-ui.js words
 * and draws them. No page is made up: a page exists only when its numbers do.
 *
 *  - Lifts count only outside deload weeks, so coming back from a light week
 *    isn't sold as progress (and a light week isn't told as a loss).
 *  - One hard thing at most, and only with a true, encouraging fact next to it.
 *  - Marked discomfort is never read here.
 *
 * Pure functions, no DOM and no chrome.*: tested by android-app/tools/story-test.js.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./workoutlog.js"));
  else root.AbStory = factory(root.WorkoutLog);
})(typeof self !== "undefined" ? self : this, function (W) {
  "use strict";
  const MIN_LESSONS = 3;          // fewer than this in a finished month: no balloon
  const BALLOON_DAYS = 7;         // offered on days 1-7 of the next month
  const MAX_PAGES = 8;

  // ---- dates ("YYYY-MM-DD", no time zone involved) ----
  const utc = (d) => Date.parse(d + "T12:00:00Z");
  const addDays = (d, n) => new Date(utc(d) + n * 864e5).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
  const prevMonth = (ym) => addDays(ym + "-01", -1).slice(0, 7);
  const monthEnd = (ym) => addDays(addDays(ym + "-01", 32).slice(0, 7) + "-01", -1);
  const weekStart = (d) => addDays(d, -new Date(utc(d)).getUTCDay());

  // id: "YYYY-MM", "d30" or "d90" -> the days it covers and the same length before it.
  function range(id, today) {
    if (id === "d30" || id === "d90") {
      const n = id === "d30" ? 30 : 90, from = addDays(today, 1 - n);
      return { id, kind: id, from, to: today, prevFrom: addDays(from, -n), prevTo: addDays(from, -1), open: false };
    }
    const open = today.slice(0, 7) === id, pm = prevMonth(id);
    const to = open ? today : monthEnd(id);
    // A month still running is compared with the same days of the month before.
    const same = pm + to.slice(7), pEnd = monthEnd(pm);
    return { id, kind: "month", from: id + "-01", to, prevFrom: pm + "-01", prevTo: open && same < pEnd ? same : pEnd, open };
  }
  const inside = (r, from, to) => r.date >= from && r.date <= to;

  // The periods offered as buttons, and the one shown first.
  function choices(records, today) {
    const ym = today.slice(0, 7), pm = prevMonth(ym);
    const n = (m) => records.filter(r => r.status === "attended" && r.date <= today && r.date.slice(0, 7) === m).length;
    const ids = [ym, pm].filter(m => n(m)).concat(["d30", "d90"]);
    const early = Number(today.slice(8)) <= BALLOON_DAYS;
    const first = early && n(pm) ? pm : n(ym) >= MIN_LESSONS ? ym : n(pm) ? pm : ids[0];
    return { ids, first };
  }
  // The month whose story the balloon offers today, or null.
  function balloon(records, today, seen) {
    if (Number(today.slice(8)) > BALLOON_DAYS) return null;
    const ym = prevMonth(today.slice(0, 7));
    if (seen && seen >= ym) return null;
    const n = records.filter(r => r.status === "attended" && r.date.slice(0, 7) === ym).length;
    return n >= MIN_LESSONS ? { id: ym, n } : null;
  }

  // Weeks in a row (Sunday weeks) up to `to`; a week that isn't over yet doesn't break it.
  function streakAt(attended, to) {
    const weeks = new Set(attended.filter(r => r.date <= to).map(r => weekStart(r.date)));
    let w = weekStart(to), n = 0;
    if (!weeks.has(w)) w = addDays(w, -7);
    while (weeks.has(w)) { n++; w = addDays(w, -7); }
    return n;
  }

  // ---- the workout log, per exercise ----
  const reps = (a) => (Array.isArray(a) ? a.filter(v => v != null) : []);
  const total = (a) => reps(a).reduce((s, v) => s + v, 0);
  const comparable = (it) => reps(it.reps).length > 0 && reps(it.planned).length > 0;
  const missed = (it) => comparable(it) && it.reps.some((v, i) => v != null && it.planned[i] != null && v < it.planned[i]);
  const clean = (it) => comparable(it) && !missed(it);
  const deload = (w) => /deload/i.test(w.phase || "");
  function byExercise(log, to) {
    const map = new Map();
    log.filter(w => w.date <= to).forEach(w => Object.values(w.items || {}).forEach(it => {
      if (!it || !it.ex) return;
      if (!map.has(it.ex)) map.set(it.ex, { ex: it.ex, name: it.name || it.ex, eq: W.equipment(it.name || it.ex).kind, pts: [], swaps: [] });
      const e = map.get(it.ex);
      e.name = it.name || e.name;
      if (it.sub || it.st === "skipped") { e.swaps.push({ date: w.date, sub: it.sub || null, reason: it.reason || null }); return; }
      e.pts.push({ date: w.date, deload: deload(w), kg: it.kg != null ? it.kg : null, reps: reps(it.reps), missed: missed(it), clean: clean(it) });
    }));
    return [...map.values()];
  }

  // The biggest rise of a weight, first log of the period to its best one.
  function liftPage(exs, R) {
    let best = null;
    exs.filter(e => e.eq !== "kettlebell").forEach(e => {
      const p = e.pts.filter(x => inside(x, R.from, R.to) && !x.deload && x.kg != null && x.kg > 0);
      if (p.length < 2) return;
      const top = p.reduce((a, b) => (b.kg > a.kg ? b : a), p[0]), by = top.kg - p[0].kg;
      if (by <= 0 || top.missed) return;
      const steps = [];
      p.filter(x => x.date <= top.date).forEach(x => { if (!steps.length || x.kg > steps[steps.length - 1]) steps.push(x.kg); });
      const shown = steps.length > 3 ? [steps[0], steps[steps.length >> 1], steps[steps.length - 1]] : steps;
      const c = { type: "lift", ex: e.ex, name: e.name, eq: e.eq, from: p[0].kg, to: top.kg, by: Math.round(by * 100) / 100, steps: shown,
        date: top.date, clean: p.filter(x => x.date <= top.date).every(x => x.clean), rel: by / p[0].kg };
      if (!best || c.rel > best.rel) best = c;
    });
    return best;
  }
  // More reps at the same thing (pull-ups, dips…): total reps, first log to best.
  function repsPage(exs, R, not) {
    let best = null;
    exs.filter(e => e.ex !== not).forEach(e => {
      const p = e.pts.filter(x => inside(x, R.from, R.to) && !x.deload && x.kg == null && x.reps.length);
      if (p.length < 2) return;
      const top = p.reduce((a, b) => (total(b.reps) > total(a.reps) ? b : a), p[0]), by = total(top.reps) - total(p[0].reps);
      if (by < 2 || top.reps.length !== p[0].reps.length) return;
      const c = { type: "reps", ex: e.ex, name: e.name, eq: e.eq, from: p[0].reps, to: top.reps, by, date: top.date };
      if (!best || c.by > best.by) best = c;
    });
    return best;
  }
  // The first time a heavier kettlebell came out, compared with everything logged before.
  function bellPage(exs, R) {
    let best = null;
    exs.filter(e => e.eq === "kettlebell").forEach(e => {
      let max = null;
      e.pts.forEach(x => {
        if (x.kg == null) return;
        if (max != null && x.kg > max && inside(x, R.from, R.to) && (!best || x.kg > best.to)) best = { type: "bell", ex: e.ex, name: e.name, eq: e.eq, from: max, to: x.kg, date: x.date };
        max = max == null ? x.kg : Math.max(max, x.kg);
      });
    });
    return best;
  }
  // One hard thing, only with something good and true to say next to it.
  function hardPage(exs, R, attended, used) {
    const cands = [];
    exs.forEach(e => {
      const p = e.pts.filter(x => inside(x, R.from, R.to) && !x.deload);
      const miss = p.filter(x => x.missed);
      if (miss.length) {
        const first = miss[0], after = p.filter(x => x.date > first.date);
        const sameSets = after.filter(x => x.reps.length === first.reps.length && (x.kg == null || first.kg == null || x.kg >= first.kg));
        const up = sameSets.reduce((a, b) => (total(b.reps) > total(a ? a.reps : first.reps) ? b : a), null);
        const done = after.find(x => x.clean && x.kg != null && first.kg != null && x.kg >= first.kg);
        if (done) cands.push({ v: 5, type: "hard", why: "beaten", name: e.name, ex: e.ex, eq: e.eq, n: miss.length, kg: first.kg, date: done.date });
        else if (up) cands.push({ v: 4, type: "hard", why: "trend", name: e.name, ex: e.ex, eq: e.eq, n: miss.length, from: first.reps, to: up.reps });
        else {
          const back = attended.find(r => r.date > first.date && inside(r, R.from, R.to));
          if (back) cands.push({ v: 2, type: "hard", why: "back", name: e.name, ex: e.ex, eq: e.eq, n: miss.length, days: daysBetween(first.date, back.date) });
        }
      }
      const kg = p.filter(x => x.kg != null);
      if (kg.length >= 3 && kg.every(x => x.kg === kg[0].kg && x.clean)) cands.push({ v: 1, type: "hard", why: "steady", name: e.name, ex: e.ex, eq: e.eq, n: kg.length, kg: kg[0].kg });
      const heavy = e.swaps.filter(s => s.reason === "heavy" && s.sub && inside(s, R.from, R.to)).pop();
      if (heavy) cands.push({ v: 3, type: "hard", why: "swap", name: e.name, ex: e.ex, eq: e.eq, sub: heavy.sub });
    });
    const free = cands.filter(c => !used.has(c.ex)).sort((a, b) => b.v - a.v);
    return free[0] || null;
  }

  const recKey = (r) => `${r.date} ${String(r.time || "").slice(0, 5)} ${r.className}`;
  // Weights went up while the lessons felt easier (your own effort scores).
  function easierPage(log, R, lift) {
    const e = log.filter(w => inside(w, R.from, R.to) && w.effort && !deload(w));
    if (!lift || e.length < 4) return null;
    const h = e.length >> 1, avg = (a) => a.reduce((s, w) => s + w.effort, 0) / a.length;
    const a = Math.round(avg(e.slice(0, h)) * 10) / 10, b = Math.round(avg(e.slice(-h)) * 10) / 10;
    return a - b >= 0.7 ? { type: "easier", from: a, to: b } : null;
  }
  // The hardest lesson: highest heart rate, or without a tracker the highest effort (8 or more).
  function toughPage(att, R, health, log, all) {
    const eff = new Map(log.filter(w => w.effort).map(w => [recKey(w), w.effort]));
    const L = att.map(r => ({ r, max: (health[recKey(r)] || {}).max || null, effort: eff.get(recKey(r)) || null }));
    const hr = L.filter(x => x.max);
    let t = null;
    if (hr.length >= 2) t = hr.reduce((a, b) => (b.max > a.max ? b : a));
    else t = L.filter(x => x.effort >= 8).sort((a, b) => b.effort - a.effort)[0];
    if (!t) return null;
    const next = all.find(r => r.date > t.r.date);
    const back = next ? daysBetween(t.r.date, next.date) : null;
    return { type: "tough", date: t.r.date, className: t.r.className, max: t.max, effort: t.effort, back: back && back <= 7 ? back : null };
  }
  // Average heart rate in the class you take most: first half of the period against the second.
  function heartPage(att, health, canon) {
    const by = {};
    att.forEach(r => { const h = health[recKey(r)]; if (h && h.avg) (by[canon(r.className)] = by[canon(r.className)] || []).push(h.avg); });
    const top = Object.entries(by).sort((a, b) => b[1].length - a[1].length)[0];
    if (!top || top[1].length < 8) return null;
    const v = top[1], h = v.length >> 1, avg = (a) => Math.round(a.reduce((s, x) => s + x, 0) / a.length);
    const from = avg(v.slice(0, h)), to = avg(v.slice(-h));
    return from - to >= 3 ? { type: "heart", className: top[0], from, to } : null;
  }

  const REGIONS = {
    legs: ["glutes", "quads", "hamstrings", "calves", "adductors", "abductors"],
    arms: ["shoulders", "biceps", "triceps", "forearms"],
    torso: ["chest", "lats", "upperBack", "traps", "lowerBack"],
    core: ["abs", "obliques"]
  };
  // A region "worked" in a lesson when one of its muscles got at least half of the lesson's top score.
  function musclePage(att, scores) {
    const n = { legs: 0, arms: 0, torso: 0, core: 0 };
    let of = 0;
    att.forEach(r => {
      const s = scores[recKey(r)], top = s ? Math.max(0, ...Object.values(s)) : 0;
      if (!top) return;
      of++;
      Object.keys(REGIONS).forEach(k => { if (REGIONS[k].some(m => (s[m] || 0) >= top / 2)) n[k]++; });
    });
    if (of < MIN_LESSONS) return null;
    const order = Object.entries(n).sort((a, b) => b[1] - a[1]);
    // Nothing leads: no story in it.
    if (order[0][1] === order[1][1] && order[0][1] === order[3][1]) return null;
    return { type: "muscles", lead: order[0][0], n: order[0][1], of, least: order[3][1] < order[0][1] ? order[3][0] : null };
  }

  /**
   * in: { id, today, records, log, health, scores, next, canon }
   *   log     workoutHistory list, health "date time class" -> { avg, max },
   *   scores  "date time class" -> { muscle: score }, next: the next booked lesson
   * out: { range, n, prevN, streak, missed, fav, gain, pages } or null when the period has no lessons.
   */
  function build(o) {
    const R = range(o.id, o.today), canon = o.canon || ((x) => x);
    const order = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
    const all = (o.records || []).filter(r => r.status === "attended" && r.date && r.date <= o.today).sort(order);
    const att = all.filter(r => inside(r, R.from, R.to));
    if (!att.length) return null;
    const log = (o.log || []).slice().sort(order), health = o.health || {};
    // Compare only when the saved history reaches back over the whole period before.
    const known = all[0].date <= R.prevFrom;
    const prevN = known ? all.filter(r => inside(r, R.prevFrom, R.prevTo)).length : null;
    const streak = streakAt(all, R.to);
    const missedN = (o.records || []).filter(r => (r.status === "lateCancel" || r.status === "noShow") && inside(r, R.from, R.to)).length;
    const cls = {};
    att.forEach(r => { const k = canon(r.className); if (k) cls[k] = (cls[k] || 0) + 1; });
    const fav = (Object.entries(cls).sort((a, b) => b[1] - a[1])[0] || [null])[0];

    const exs = byExercise(log, R.to);
    const lift = liftPage(exs, R), bell = bellPage(exs, R), more = repsPage(exs, R, null);
    const used = new Set([lift && lift.ex, bell && bell.ex].filter(Boolean));
    const hard = hardPage(exs, R, all, used);
    const gap = (() => { let g = 0; for (let i = 1; i < att.length; i++) g = Math.max(g, daysBetween(att[i - 1].date, att[i].date)); return g; })();
    const quiet = prevN != null && prevN >= 4 && att.length <= prevN * 0.7;
    const months = {};
    att.forEach(r => { const m = r.date.slice(0, 7); months[m] = (months[m] || 0) + 1; });
    const mon = Object.entries(months).sort().slice(-4);
    // Where this period's weights begin, when the log is younger than the period.
    const firstKg = log.find(w => Object.values(w.items || {}).some(it => it && it.kg != null));
    const since = firstKg && firstKg.date > addDays(R.from, 7) && firstKg.date <= R.to ? firstKg.date : null;

    const gain = lift || bell;
    const pages = [{ type: "open", n: att.length, gain: gain ? { type: gain.type, name: gain.name, eq: gain.eq, by: gain.by, to: gain.to } : null, p: 10 }];
    pages.push({ type: "count", n: att.length, prevN, streak: streak >= 2 ? streak : null, quiet, gap: quiet && gap >= 7 ? gap : null, p: 10 });
    if (R.kind === "d90" && mon.length >= 2) {
      const max = Math.max(...mon.map(m => m[1])), tops = mon.filter(m => m[1] === max);
      pages.push({ type: "months", months: mon, peak: tops.length === 1 ? tops[0][0] : null, p: 7 });
    }
    if (lift) pages.push(Object.assign(lift, { since, p: 9 }));
    const easier = easierPage(log, R, lift);
    if (easier) pages.push(Object.assign(easier, { p: 5 }));
    if (bell) pages.push(Object.assign(bell, { p: 8 }));
    if (hard) pages.push(Object.assign(hard, { p: hard.why === "steady" ? 4 : 8 }));
    // Never end the lifting part on the hard page's exercise again.
    if (more && !(hard && hard.ex === more.ex)) pages.push(Object.assign(more, { p: 6 }));
    const heart = R.kind === "d90" ? heartPage(att, health, canon) : null;
    if (heart) pages.push(Object.assign(heart, { p: 6 }));
    const tough = toughPage(att, R, health, log, all);
    if (tough) pages.push(Object.assign(tough, { p: 5 }));
    const mus = musclePage(att, o.scores || {});
    if (mus) pages.push(Object.assign(mus, { p: 6 }));
    pages.push({ type: "next", next: o.next || null, logStarts: !log.some(w => inside(w, R.from, R.to)) && firstKg ? firstKg.date : null, p: 10 });
    while (pages.length > MAX_PAGES) {
      const low = pages.reduce((a, b) => (b.p < a.p ? b : a));
      pages.splice(pages.indexOf(low), 1);
    }
    return { range: R, n: att.length, prevN, streak, missed: missedN, fav, gain, pages };
  }

  return { build, range, choices, balloon, prevMonth, addDays, MIN_LESSONS, BALLOON_DAYS };
});
