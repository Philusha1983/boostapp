// Tests for boost-autobook/workoutlog.js (after-lesson review, phase 1).
//   node android-app/tools/workoutlog-test.js [samples-dir]
// samples-dir (optional): captured plan texts (notes/lesson-plan-capture/samples,
// private, not in the repo). Each one must give a review whose key parts have
// no "unknown" items and whose loaded lifts ask for a weight.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const P = require("../../boost-autobook/lessonplan-parse.js");
const W = require("../../boost-autobook/workoutlog.js");

let n = 0;
const t = (name, fn) => { fn(); n++; };

// --- prescription text (December layout keeps it after the name) ---------------
t("pyramid / straight sets", () => {
  assert.deepEqual(W.readPrescription("5–5–5, about 15% under Week 3"), { repsPerSet: [5, 5, 5], sets: 3, reps: 5 });
  assert.deepEqual(W.readPrescription("8–7–6"), { repsPerSet: [8, 7, 6], sets: 3, reps: 8 });
});
t("range, per side, sets × reps", () => {
  assert.deepEqual(W.readPrescription("6–8"), { reps: 6, repsMax: 8 });
  assert.deepEqual(W.readPrescription("4–6, 3-second lowering"), { reps: 4, repsMax: 6 });
  assert.deepEqual(W.readPrescription("8/side"), { reps: 8, perSide: true });
  assert.deepEqual(W.readPrescription("3 × 12"), { sets: 3, reps: 12 });
  assert.deepEqual(W.readPrescription("3 sets × 8–10"), { sets: 3, reps: 8, repsMax: 10 });
  assert.deepEqual(W.readPrescription("3 × (2 + 3)"), { sets: 3, reps: 5, complex: [2, 3] });
});
t("time, calories, max, hold", () => {
  assert.deepEqual(W.readPrescription("2:30, easy pace"), { timeSec: 150 });
  assert.deepEqual(W.readPrescription("45 s"), { timeSec: 45 });
  assert.deepEqual(W.readPrescription("target: 8/6 cal Bike (men/women), easy"), { cal: 8, calAlt: 6 });
  assert.equal(W.readPrescription("max reps, strict").max, true);
  assert.equal(W.readPrescription("hold 10 s · 3 sets").timeSec, 10);
  assert.deepEqual(W.readPrescription(""), {});
});

// --- equipment / identity ----------------------------------------------------------
t("equipment", () => {
  assert.deepEqual(W.equipment("Barbell Deficit Deadlift"), { kind: "barbell", perHand: false });
  assert.deepEqual(W.equipment("Dual DB Step-Ups"), { kind: "dumbbell", perHand: true });
  assert.deepEqual(W.equipment("Deficit Double-KB Sumo Deadlift"), { kind: "kettlebell", perHand: true });
  assert.deepEqual(W.equipment("Knee-Banded KB Goblet Squat"), { kind: "kettlebell", perHand: false });
  assert.deepEqual(W.equipment("Conventional Deadlift"), { kind: "free", perHand: false });
  assert.equal(W.equipment("Tempo Pull-Ups").kind, "bodyweight");
  assert.equal(W.equipment("Bike").kind, "cardio");
});
t("exercise key survives spelling drift", () => {
  assert.equal(W.exKey("Pull-Ups"), W.exKey("Pull Ups"));
  assert.equal(W.exKey("Pullups"), W.exKey("pull-up"));
  assert.equal(W.exKey("Dual Dumbbell Step-Ups"), W.exKey("Dual DB Step Ups"));
  assert.equal(W.exKey("Weighted Ring Dips"), "weighted-ring-dip");
  assert.equal(W.exKey("Hollow-Body Press"), "hollow-body-press");
});
t("October names: coaching note split off", () => {
  assert.deepEqual(W.cleanName("Incline DB Bench Press, one DB size up"), { name: "Incline DB Bench Press", note: "one DB size up" });
  assert.deepEqual(W.cleanName("Calories — Rower"), { name: "Rower (calories)", note: null });
  assert.equal(W.cleanName("Seated Knee-Banded Hip Abduction ↻").name, "Seated Knee-Banded Hip Abduction");
});

// --- December plan with links ----------------------------------------------------------
const DEC = `<p>SUNDAY 06.12 · FUNCTIONAL · WEEK 4: DELOAD</p><p>Week 4: the deload. Same exercises, lighter.</p>
<p>A · STRENGTH | 3 straight sets per exercise · rest 1:30</p>
<p>A1. Barbell Deficit Deadlift · 5–5–5, about 15% under Week 3</p>
<p><a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;t=12s">https://www.youtube.com/watch?v=dQw4w9WgXcQ&amp;t=12s</a></p>
<p>A2. <a href="https://youtu.be/abcDEF12345">Weighted Ring Dips</a> · 6–8</p>
<p>B · ACCESSORY | 3 paired rounds · rest 60 seconds</p>
<p>B1. Dual DB Step-Ups · 8/side</p>
<p>B2. Tempo Pull-Ups · 4–6, 3-second lowering <a href="https://www.youtube.com/shorts/ZZZyyy98765">demo</a></p>
<p>C · CONDITIONING | 4 stations × 2:30 · 12 minutes</p>
<p>C1. Bike · 2:30, easy pace</p><p>C2. Sit-Ups · 2:30, slow</p>
<p>FLEXIBILITY | 5 minutes · hold each stretch</p><p>Pectoralis Stretch 45 s · Hamstring Stretch 45 s</p>`;

t("links: on the line, in the name, alone on the next line", () => {
  const plan = P.parsePlan(DEC), links = W.linksFromHtml(DEC);
  assert.equal(links.length, 3);
  assert.deepEqual(W.mapLinks(plan, links), {
    A1: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s",
    A2: "https://youtu.be/abcDEF12345",
    B2: "https://www.youtube.com/shorts/ZZZyyy98765"
  });
  assert.equal(W.youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s"), "dQw4w9WgXcQ");
  assert.equal(W.youtubeId("https://youtu.be/abcDEF12345"), "abcDEF12345");
  assert.equal(W.youtubeId("https://www.youtube.com/shorts/ZZZyyy98765"), "ZZZyyy98765");
  assert.equal(W.youtubeId("https://example.com/x"), null);
  assert.equal(W.youtubeThumb("https://youtu.be/abcDEF12345"), "https://i.ytimg.com/vi/abcDEF12345/mqdefault.jpg");
  assert.deepEqual(W.linksFromHtml("<p>no links</p>"), []);
  assert.deepEqual(W.linksFromHtml(null), []);
});

t("December review: key lifts only (decision 1/9)", () => {
  const plan = P.parsePlan(DEC), r = W.buildReview(plan, W.mapLinks(plan, W.linksFromHtml(DEC)));
  const by = Object.fromEntries(r.parts.map((p) => [p.key, p]));
  assert.equal(by.A.keyPart, true); assert.equal(by.B.keyPart, true);
  assert.equal(by.C.keyPart, false); assert.equal(by.F.keyPart, false);
  const [a1, a2] = by.A.items, [b1, b2] = by.B.items;
  assert.equal(a1.kind, "load"); assert.equal(a1.kg.unit, "kg on the bar"); assert.equal(a1.kg.step, 2.5);
  assert.deepEqual(a1.reps, [5, 5, 5]); assert.ok(/youtube/.test(a1.video));
  assert.equal(a2.kind, "bw"); assert.equal(a2.kg.unit, "added kg"); assert.deepEqual(a2.range, [6, 8]);
  assert.equal(b1.kind, "load"); assert.equal(b1.kg.unit, "kg per hand"); assert.equal(b1.kg.step, 2); assert.equal(b1.perSide, true);
  assert.equal(b2.kind, "reps"); assert.equal(b2.kg, undefined); assert.equal(b2.sets, 3);
  assert.equal(by.C.items[0].kind, "machine"); assert.equal(by.C.items[0].kg, undefined);   // non-key part: no numbers asked
  assert.ok(by.F.items.every((q) => q.kind === "stretch"));
  assert.equal(r.keyLifts, 4);
});
t("max effort: reps per round (decision 5/9), weight if loaded", () => {
  const plan = P.parsePlan(`TUESDAY · 13.10.2026 FUNCTIONAL STRENGTH TRAINING — WEEK 4: PEAK
B · ACCESSORY | Horizontal Pull + Hip Hinge
3 Paired Rounds · 55 sec work / 25 sec rest · 8 minutes
B1. AMRAP Dual DB Bench Row — controlled reps | RPE 8 · RIR 1–2 ▲ W3: 50 / 30
B2. Max Reps Strict Bar Pull Ups | RPE 8`);
  const [b1, b2] = W.buildReview(plan).parts[0].items;
  assert.equal(b1.kind, "max"); assert.equal(b1.rounds, 3); assert.deepEqual(b1.reps, [null, null, null]);
  assert.equal(b1.kg.unit, "kg per hand"); assert.deepEqual(b1.lastWeek, { week: 3, note: "50 / 30" });
  assert.equal(b2.kind, "max"); assert.equal(b2.kg, undefined);
});
t("weight steps follow Settings (decision 4/9)", () => {
  const plan = P.parsePlan(DEC), r = W.buildReview(plan, null, { barbell: 5, dumbbell: 1 });
  assert.equal(r.parts[0].items[0].kg.step, 5);
  assert.equal(r.parts[1].items[0].kg.step, 1);
});
t("empty / missing plan", () => {
  assert.deepEqual(W.buildReview(null), { parts: [], keyLifts: 0 });
  assert.deepEqual(W.buildReview(P.parsePlan("")), { parts: [], keyLifts: 0 });
});

// --- captured plans (optional corpus) ------------------------------------------------------
const dir = process.argv[2];
if (dir) {
  const files = fs.readdirSync(dir).filter((f) => /\.txt$/.test(f)).sort();
  let parts = 0, asked = 0;
  for (const f of files) {
    const r = W.buildReview(P.parsePlan(fs.readFileSync(path.join(dir, f), "utf8")));
    assert.ok(r.parts.length >= 2, f + ": fewer than 2 parts");
    for (const p of r.parts) {
      parts++;
      if (!p.keyPart) continue;
      for (const q of p.items) {
        asked++;
        assert.notEqual(q.kind, "unknown", `${f} ${q.key} ${q.name}: unknown kind in a key part`);
        if (q.kind === "load" || q.kind === "bw") assert.ok(q.kg && q.kg.unit, `${f} ${q.key}: no weight asked`);
        if (q.kind === "load" || q.kind === "bw" || q.kind === "reps") assert.ok(q.totalReps || (q.sets && q.reps.length === q.sets), `${f} ${q.key}: set boxes`);
      }
    }
  }
  console.log(`corpus: ${files.length} plans, ${parts} parts, ${asked} key-lift questions`);
  n++;
}
console.log(`workoutlog: ${n} tests passed`);
