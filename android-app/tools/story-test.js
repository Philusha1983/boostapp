// Tests for boost-autobook/story.js (training story, signed 23 Dec 2026).
//   node android-app/tools/story-test.js
"use strict";
const assert = require("node:assert/strict");
const A = require("../../boost-autobook/story.js");

let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error("FAILED: " + name); throw e; } };
const rec = (date, o) => Object.assign({ date, time: "20:00", className: "FUNCTIONAL", status: "attended" }, o);
// One lesson every `step` days between two dates.
const run = (from, to, step) => { const out = []; for (let d = from; d <= to; d = A.addDays(d, step)) out.push(rec(d)); return out; };
const w = (date, items, o) => Object.assign({ key: date + " 20:00 FUNCTIONAL", date, time: "20:00", className: "FUNCTIONAL", phase: "Strong", items }, o);
const it = (name, kg, reps, planned, o) => Object.assign({ ex: name.toLowerCase(), name, st: "done", kg, reps, planned: planned || reps }, o);
const page = (s, type) => s.pages.find(p => p.type === type);
const TODAY = "2027-01-01";
const build = (o) => A.build(Object.assign({ id: "2026-12", today: TODAY, records: run("2026-08-02", "2026-12-30", 2), log: [] }, o));

t("ranges", () => {
  assert.deepEqual(A.range("2026-12", TODAY), { id: "2026-12", kind: "month", from: "2026-12-01", to: "2026-12-31", prevFrom: "2026-11-01", prevTo: "2026-11-30", open: false });
  const o = A.range("2026-12", "2026-12-23");
  assert.deepEqual([o.to, o.prevTo, o.open], ["2026-12-23", "2026-11-23", true]);
  assert.equal(A.range("2027-03", "2027-03-31").prevTo, "2027-02-28");     // no 31 February
  const q = A.range("d90", TODAY);
  assert.deepEqual([q.from, q.to, q.prevTo], ["2026-10-04", "2027-01-01", "2026-10-03"]);
});
t("the story counts only its own period", () => {
  const s = build({ records: [rec("2026-11-03"), rec("2026-11-30"), rec("2026-12-01"), rec("2026-12-31"), rec("2027-01-01")] });
  assert.equal(s.n, 2);
  assert.notEqual(build({ id: "2026-11" }).pages[0].n, build({ id: "d90" }).pages[0].n);
  assert.equal(build({ records: [rec("2026-11-03")] }), null);
});
t("comparison only when the history reaches back far enough", () => {
  assert.equal(build({ records: run("2026-11-15", "2026-12-30", 3) }).prevN, null);
  assert.equal(typeof build({}).prevN, "number");
});
t("streak ends with the period, not today", () => {
  const recs = run("2026-11-01", "2026-11-29", 7);
  assert.equal(build({ id: "2026-11", records: recs }).streak, 5);
  assert.equal(build({ records: recs.concat(rec("2026-12-20")) }).streak, 1);
});
t("choices and the balloon", () => {
  const recs = run("2026-10-01", "2026-12-30", 3);
  assert.deepEqual(A.choices(recs, TODAY), { ids: ["2026-12", "d30", "d90"], first: "2026-12" });
  assert.equal(A.choices(recs, "2026-12-23").first, "2026-12");
  assert.equal(A.balloon(recs, TODAY, null).id, "2026-12");
  assert.equal(A.balloon(recs, "2027-01-07", null).id, "2026-12");
  assert.equal(A.balloon(recs, "2027-01-08", null), null);
  assert.equal(A.balloon(recs, TODAY, "2026-12"), null);
  assert.equal(A.balloon(recs, "2027-01-02", "2026-11").id, "2026-12");
  assert.equal(A.balloon([rec("2026-12-01"), rec("2026-12-02")], TODAY, null), null);
});
t("lift: biggest rise, deload weeks left out", () => {
  const log = [w("2026-12-07", { a: it("Back Squat", 50, [5, 5]) }, { phase: "Deload" }), w("2026-12-14", { a: it("Back Squat", 60, [5, 5]) }),
    w("2026-12-21", { a: it("Back Squat", 62.5, [5, 5]) }), w("2026-12-28", { a: it("Back Squat", 65, [5, 5]) })];
  const p = page(build({ log }), "lift");
  assert.deepEqual([p.from, p.to, p.by, p.steps, p.clean], [60, 65, 5, [60, 62.5, 65], true]);
  assert.equal(page(build({ log: log.slice(0, 2) }), "lift"), undefined);   // 50 -> 60 is only the end of a light week
});
t("lift: a best with missed reps is not a win", () => {
  const log = [w("2026-12-14", { a: it("Back Squat", 60, [5, 5]) }), w("2026-12-21", { a: it("Back Squat", 70, [5, 2], [5, 5]) })];
  assert.equal(page(build({ log }), "lift"), undefined);
});
t("lift: says since when, if the log is younger than the period", () => {
  const log = [w("2026-12-14", { a: it("Back Squat", 60, [5]) }), w("2026-12-21", { a: it("Back Squat", 65, [5]) })];
  assert.equal(page(build({ id: "d90", log }), "lift").since, "2026-12-14");
});
t("bell: needs an earlier, lighter log, also from before the period", () => {
  const kb = (d, kg) => w(d, { a: it("KB Front-Rack Lunge", kg, [6, 6]) });
  const p = page(build({ log: [kb("2026-11-28", 12), kb("2026-12-14", 16)] }), "bell");
  assert.deepEqual([p.from, p.to], [12, 16]);
  assert.equal(page(build({ log: [kb("2026-12-14", 16)] }), "bell"), undefined);
});
t("hard: trend, beaten, back, steady, swap", () => {
  const pull = (d, r) => w(d, { a: it("Pull-Ups", null, r, [5, 5, 5]) });
  let p = page(build({ log: [pull("2026-12-14", [4, 3, 2]), pull("2026-12-21", [5, 4, 3])] }), "hard");
  assert.deepEqual([p.why, p.n, p.from, p.to], ["trend", 2, [4, 3, 2], [5, 4, 3]]);
  p = page(build({ log: [w("2026-12-14", { a: it("Bench Press", 50, [5, 3], [5, 5]) }), w("2026-12-21", { a: it("Bench Press", 50, [5, 5]) })] }), "hard");
  assert.deepEqual([p.why, p.kg, p.date], ["beaten", 50, "2026-12-21"]);
  p = page(build({ log: [pull("2026-12-14", [4, 3, 2])] }), "hard");
  assert.equal(p.why, "back"); assert.ok(p.days >= 1);
  p = page(build({ log: ["14", "21", "28"].map(d => w("2026-12-" + d, { a: it("Bench Press", 50, [5, 5]) })) }), "hard");
  assert.deepEqual([p.why, p.n], ["steady", 3]);
  p = page(build({ log: [w("2026-12-14", { a: it("Ring Dips", null, null, null, { st: "skipped", sub: "Bench Dips", reason: "heavy" }) })] }), "hard");
  assert.deepEqual([p.why, p.sub], ["swap", "Bench Dips"]);
});
t("hard: nothing good to say, or discomfort: no page", () => {
  const recs = [rec("2026-12-10"), rec("2026-12-14")];
  assert.equal(page(build({ records: recs, log: [w("2026-12-14", { a: it("Pull-Ups", null, [3, 2], [5, 5]) })] }), "hard"), undefined);
  const s = build({ log: [w("2026-12-14", { a: it("Ring Dips", null, null, null, { st: "skipped", sub: "Bench Dips", reason: "discomfort" }) }, { hurt: { areas: ["shoulder"], level: "sharp" } })] });
  assert.equal(page(s, "hard"), undefined);
  assert.ok(!/shoulder|sharp|discomfort/.test(JSON.stringify(s)));
});
t("tough: heart rate first, effort without a tracker", () => {
  const records = [rec("2026-12-14"), rec("2026-12-17"), rec("2026-12-20")], k = (d) => d + " 20:00 FUNCTIONAL";
  let p = page(build({ records, health: { [k("2026-12-14")]: { avg: 140, max: 165 }, [k("2026-12-17")]: { avg: 146, max: 176 } }, log: [w("2026-12-17", {}, { effort: 9 })] }), "tough");
  assert.deepEqual([p.date, p.max, p.effort, p.back], ["2026-12-17", 176, 9, 3]);
  p = page(build({ records, log: [w("2026-12-14", {}, { effort: 8 })] }), "tough");
  assert.deepEqual([p.date, p.max], ["2026-12-14", null]);
  assert.equal(page(build({ records, log: [w("2026-12-14", {}, { effort: 6 })] }), "tough"), undefined);
});
t("muscles: the leading region, out of the lessons with a plan", () => {
  const records = ["14", "17", "20", "22"].map(d => rec("2026-12-" + d)), k = (d) => "2026-12-" + d + " 20:00 FUNCTIONAL";
  const p = page(build({ records, scores: { [k("14")]: { quads: 3, abs: 1 }, [k("17")]: { glutes: 2, chest: 2 }, [k("20")]: { hamstrings: 2 } } }), "muscles");
  assert.deepEqual([p.lead, p.n, p.of], ["legs", 3, 3]);
});
t("a quiet month tells the comeback", () => {
  const p = page(build({ records: run("2026-10-01", "2026-11-30", 2).concat(rec("2026-12-02"), rec("2026-12-04"), rec("2026-12-16"), rec("2026-12-20")) }), "count");
  assert.deepEqual([p.quiet, p.gap], [true, 12]);
});
t("months without a log say when it starts; never more than 8 pages", () => {
  const log = [w("2026-12-07", { a: it("Back Squat", 60, [5]) })];
  assert.equal(page(build({ id: "2026-11", log }), "next").logStarts, "2026-12-07");
  const recs = run("2026-08-02", "2026-12-30", 2), health = {}, scores = {};
  recs.forEach((r, i) => { const k = r.date + " 20:00 FUNCTIONAL"; health[k] = { avg: 155 - i / 4, max: 170 + i % 7 }; scores[k] = { quads: 2, abs: i % 2 }; });
  const full = ["2026-12-14", "2026-12-16", "2026-12-21", "2026-12-28"].map((d, i) => w(d, { a: it("Back Squat", 60 + i * 2.5, [5]), b: it("KB Swing", 12 + i * 4, [10]),
    c: it("Pull-Ups", null, [3 + i, 3], [8, 8]), d: it("Dips", null, [5 + i, 5]) }, { effort: 9 - i }));
  const s = build({ id: "d90", records: recs, log: full, health, scores });
  assert.equal(s.pages.length, 8);
  assert.equal(s.pages[0].type, "open"); assert.equal(s.pages[7].type, "next");
});
console.log(n + " story tests passed");
