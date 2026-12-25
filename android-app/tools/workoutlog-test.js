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
  assert.equal(b2.kind, "reps"); assert.deepEqual(b2.kg, { unit: "added kg", step: 2.5, optional: true }); assert.equal(b2.sets, 3);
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
  assert.equal(b1.kg.unit, "kg per hand"); assert.deepEqual(b1.lastWeek, { week: 3, note: "50 / 30", mark: "up" });
  assert.equal(b2.kind, "max"); assert.equal(b2.kg.optional, true);
});
t("bodyweight lifts: optional added weight, reps range counts as written (tester feedback 25 Dec 2026)", () => {
  const r = W.buildReview(P.parsePlan(`FRIDAY 25.12 · FUNCTIONAL · WEEK 3: STRONG
A · STRENGTH | 3 paired rounds · A1 → A2 → rest 2:00
A1. Wide Grip Bar Pull-Ups · 5–7, same level; strong trainees add weight
A2. Deficit Dual DB Reverse Lunge · 6/side, the front foot on a plate, DBs as heavy as Week 1's KBs
A3. Banded Pull-Ups · 5
A4. Push-Ups · 10
A5. Push-Ups · 10, add weight if easy`));
  const [a1, a2, a3, a4, a5] = r.parts[0].items;
  assert.deepEqual(a1.kg, { unit: "added kg", step: 2.5, optional: true }); assert.deepEqual(a1.range, [5, 7]);
  assert.equal(a2.kg.unit, "kg per hand"); assert.equal(a2.kg.optional, undefined);
  assert.equal(a3.kg, undefined); assert.equal(a4.kg, undefined); assert.equal(a5.kg.optional, true);
  assert.equal(W.tapKg(a1, null, 1), 2.5); assert.equal(W.tapKg(a1, 2.5, -1), null); assert.equal(W.tapKg(a1, null, -1), null);
  assert.equal(W.repsAsPlanned(a1, [7, 6, 5]), true); assert.equal(W.repsAsPlanned(a1, [7, 7, 8]), false); assert.equal(W.repsAsPlanned(a1, [7, null, 6]), false);
  assert.equal(W.repsAsPlanned(a2, [6, 6, 6]), true); assert.equal(W.repsAsPlanned(a2, [6, 6, 5]), false);
  // "same level": last week's added weight comes back, no automatic step up.
  const s = W.suggest(a1, W.cueOf(a1, r), [{ date: "2026-12-18", kg: 5, reps: [6, 6, 6], effort: 6 }]);
  assert.equal(s.dir, "same"); assert.equal(s.to, 5);
});
t("kettlebell − / + walks through real sizes", () => {
  const q = { equipment: "kettlebell", kg: { step: 4 } }, up = (v) => W.tapKg(q, v, 1), dn = (v) => W.tapKg(q, v, -1);
  assert.equal(dn(7.5), 7); assert.equal(up(7.5), 8); assert.equal(up(3.5), 4); assert.equal(dn(3.5), 3);
  assert.equal(up(12), 14); assert.equal(dn(16), 14); assert.equal(up(48), 52); assert.equal(dn(2), 2);
  assert.equal(up(null), 4); assert.equal(dn(null), null);
  assert.equal(W.tapKg({ equipment: "barbell", kg: { step: 2.5 } }, 60, 1), 62.5);
  assert.equal(W.tapKg({ equipment: "dumbbell", kg: { step: 2 } }, 1, -1), 0);
  // The quick sheet keeps its own copy (it loads without workoutlog.js).
  const src = require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/ui/quick.js"), "utf8");
  assert.deepEqual(JSON.parse(/const RACK = (\[[^\]]+\])/.exec(src)[1]), W.KB_TAPS);
});
t("weight steps follow Settings (decision 4/9)", () => {
  const plan = P.parsePlan(DEC), r = W.buildReview(plan, null, { barbell: 5, dumbbell: 1 });
  assert.equal(r.parts[0].items[0].kg.step, 5);
  assert.equal(r.parts[1].items[0].kg.step, 1);
});
t("empty / missing plan", () => {
  assert.deepEqual(W.buildReview(null), { parts: [], week: null, phase: null, prose: "", keyLifts: 0 });
  assert.deepEqual(W.buildReview(P.parsePlan("")), { parts: [], week: null, phase: null, prose: "", keyLifts: 0 });
});

// --- the studio's real December markup: the exercise name itself is the link ---------------
// (shape seen in the live plans of 7 Dec 2026; exercises here are made up)
const DEC_REAL = `<p dir="ltr"><b>MONDAY 07.12 · FUNCTIONAL · WEEK 4: DELOAD</b></p>
<p dir="ltr"><b>A · STRENGTH</b> | 3 straight sets per exercise · rest 1:30</p>
<p dir="ltr"><b>A1.</b> 3 × (3 + 3) <a href="https://www.youtube.com/watch?v=aaaaaaaaaaa" target="_blank">Barbell Floor Press</a> + <a href="https://www.youtube.com/watch?v=bbbbbbbbbbb" target="_blank">Bench Press</a> complex: 3 floor, then 3 bench, about 15% under Week 3</p>
<p dir="ltr"><b>A2.</b> <a href="https://www.youtube.com/shorts/ccccccccccc" target="_blank">Dual KB Reverse Lunges</a> · 6/side, Week 1's KBs</p>
<p dir="ltr"><b>B · SKILL</b> | rest 1:00–2:00</p>
<p dir="ltr"><b>B.</b> <a href="https://www.youtube.com/watch?v=ddddddddddd" target="_blank">Ring Tuck Front Lever</a> · negative, hold, return · 3 sets × 3 reps, lower in 3 seconds, hold 3 seconds</p>
<p dir="ltr"><b>C · ACCESSORY</b> | 3 paired rounds · 40 sec work / 40 sec rest · 8 minutes</p>
<p dir="ltr"><b>C1.</b> <a href="https://www.youtube.com/shorts/eeeeeeeeeee" target="_blank">Single-Leg Hip Thrust</a> · AMRAP, Week 1's DB on the hips</p>
<p dir="ltr"><b>C2.</b> <a href="https://www.youtube.com/shorts/fffffffffff" target="_blank">Barbell Pendlay Row</a> · AMRAP, about 15% lighter</p>
<p dir="ltr"><b>D · CONDITIONING</b> | EMOM 12 · 4 stations · 3 rounds</p>
<p dir="ltr"><b>D1.</b> <a href="https://www.youtube.com/watch?v=ggggggggggg" target="_blank">Rower</a> · 10/8 cal (men/women), easy pace</p>
<p dir="ltr"><b>D2.</b> <a href="https://www.youtube.com/watch?v=hhhhhhhhhhh" target="_blank">Hamstring Curls on Rower</a> · 8, heels on the seat</p>
<p dir="ltr"><b>D3.</b> <a href="https://www.youtube.com/watch?v=iiiiiiiiiii" target="_blank">Barbell Thrusters</a> · 8, an empty bar</p>
<p dir="ltr"><b>FLEXIBILITY</b> | 5 minutes · hold each stretch</p>
<p dir="ltr"><a href="https://www.youtube.com/watch?v=jjjjjjjjjjj" target="_blank">Biceps Stretch</a> 45 s · <a href="https://www.youtube.com/watch?v=kkkkkkkkkkk" target="_blank">Pectoralis Stretch</a> 30 s/side · <a href="https://www.youtube.com/watch?v=lllllllllll" target="_blank">Hamstring Stretch</a> 45 s</p>`;

t("real markup: every linked exercise gets its video, the complex gets both", () => {
  const plan = P.parsePlan(DEC_REAL), r = W.buildReview(plan, W.linksFromHtml(DEC_REAL));
  const q = {}; r.parts.forEach((p) => p.items.forEach((x) => { q[x.key] = x; }));
  assert.equal(W.linksFromHtml(DEC_REAL).length, 12);
  for (const [k, id] of Object.entries({ A1: "aaaaaaaaaaa", A2: "ccccccccccc", B: "ddddddddddd", C1: "eeeeeeeeeee", C2: "fffffffffff",
    D1: "ggggggggggg", D2: "hhhhhhhhhhh", D3: "iiiiiiiiiii", F1: "jjjjjjjjjjj", F2: "kkkkkkkkkkk", F3: "lllllllllll" })) {
    assert.ok(q[k], k + " missing"); assert.equal(W.youtubeId(q[k].video), id, k);
  }
  assert.deepEqual(q.A1.videos.map(W.youtubeId), ["aaaaaaaaaaa", "bbbbbbbbbbb"]);
  assert.equal(q.A1.kind, "load"); assert.deepEqual(q.A1.reps, [6, 6, 6]); assert.equal(q.A1.kg.unit, "kg on the bar");
  assert.equal(q.A2.kg.unit, "kg per hand");
  assert.equal(q.B.kind, "reps"); assert.deepEqual(q.B.reps, [3, 3, 3]);         // a skill with sets × reps is counted
  assert.equal(q.C1.kind, "max"); assert.equal(q.C1.kg.unit, "kg (dumbbell)");    // the DB is named only in the coaching text
  assert.equal(q.C2.kind, "max"); assert.equal(q.C2.rounds, 3);
  assert.equal(q.D1.kind, "machine"); assert.notEqual(q.D2.kind, "machine");      // "… on Rower" is not a rowing machine piece
});


// --- weekly repeat: which way, how much (signed 14 Dec 2026) ----------------------------
const Q = (o) => Object.assign({ key: "A1", name: "Lift", ex: "lift", kind: "load", equipment: "barbell", kg: { unit: "kg", step: 2.5 }, reps: [8, 8, 8], cueText: "" }, o);
const H = (kg, o) => Object.assign({ date: "2026-10-01", week: 2, kg, reps: [8, 8, 8], planned: [8, 8, 8], st: "done", effort: 7, hurt: null }, o);
t("cue: marks and load words", () => {
  assert.equal(W.cueOf(Q({ cueText: "Barbell Hip Thrust, +2.5–5% load", lastWeek: { mark: "up", note: "x" } })).dir, "up");
  assert.deepEqual(W.cueOf(Q({ cueText: "Hip Thrust", lastWeek: { mark: "up", note: "same reps, +2.5–5% load" } })).pct, [2.5, 5]);
  assert.equal(W.cueOf(Q({ cueText: "Curtsy Lunge, +2.5–5% load again", lastWeek: { mark: "up", note: "x" } })).text, "+2.5–5% load");
  assert.equal(W.cueOf(Q({ cueText: "Low Ring Row", lastWeek: { mark: "up", note: "9 reps" } })).dir, "reps");
  assert.equal(W.cueOf(Q({ cueText: "Unders", lastWeek: { mark: "same", note: "same as" } })).dir, "same");
  assert.deepEqual(W.cueOf(Q({ cueText: "KB Squat Clean", lastWeek: { mark: "swap", note: "KB Swing" } })), { dir: "swap", was: "KB Swing" });
  assert.equal(W.cueOf(Q({ cueText: "SL RDL, one KB size up", equipment: "kettlebell" })).size, 1);
  assert.deepEqual(W.cueOf(Q({ cueText: "Spoto complex, about 15% under Week 3's load" })), { mark: null, dir: "down", pct: [15, 15], refWeek: 3, text: "about 15% under Week 3" });
  assert.deepEqual(W.cueOf(Q({ cueText: "Dual KB Lunges · 6/side, Week 1's KBs", equipment: "kettlebell" })), { mark: null, dir: "ref", refWeek: 1, text: "Week 1's KBs" });
  const deload = { phase: "Deload", prose: "Same exercises, lighter: bars about 15% under Week 3, DBs, KBs and bodyweight back to Week 1." };
  assert.equal(W.cueOf(Q({ cueText: "Bench Press" }), deload).refWeek, 3);
  assert.equal(W.cueOf(Q({ cueText: "Goblet Squat", equipment: "kettlebell" }), deload).dir, "ref");
  assert.equal(W.cueOf(Q({ cueText: "Something" }), { phase: "Strong", prose: "" }), null);
});
t("suggest: up by the plan, at least one step, capped", () => {
  const up = { dir: "up", pct: [2.5, 5] };
  assert.equal(W.suggest(Q(), up, [H(30)]).to, 32.5);                         // +0.75 kg → one 2.5 step
  assert.equal(W.suggest(Q({ kg: { step: 1.25 } }), up, [H(30)]).to, 31.25);
  assert.equal(W.suggest(Q(), up, [H(100)]).to, 102.5);                       // 2.5% of 100 = 2.5
  assert.equal(W.suggest(Q(), { dir: "up", pct: [10, 10] }, [H(100)]).to, 105); // capped at +5 on a bar
  assert.equal(W.suggest(Q({ equipment: "kettlebell", kg: { step: 4 } }), { dir: "up", size: 1 }, [H(16)]).to, 20);
  assert.equal(W.suggest(Q({ equipment: "dumbbell", kg: { step: 2 } }), { dir: "up", size: 1 }, [H(12)]).to, 14);
});
t("suggest: deload and week references", () => {
  const hist = [H(40, { week: 1, date: "2026-11-16" }), H(45, { week: 2, date: "2026-11-23" }), H(47.5, { week: 3, date: "2026-11-30" })];
  const d = W.suggest(Q(), { dir: "down", pct: [15, 15], refWeek: 3 }, hist);
  assert.equal(d.dir, "down"); assert.equal(d.to, 40);                          // 47.5 × 0.85 = 40.4 → 40
  const kb = W.suggest(Q({ equipment: "kettlebell", kg: { step: 4 } }), { dir: "ref", refWeek: 1 }, [H(12, { week: 1 }), H(16, { week: 2 }), H(16, { week: 3 })]);
  assert.equal(kb.dir, "down"); assert.equal(kb.to, 12);
});
t("suggest: guards", () => {
  const up = { dir: "up", pct: [2.5, 5] };
  assert.equal(W.suggest(Q(), up, [H(30, { hurt: { areas: ["knee"], during: null } })]).dir, "same");
  assert.equal(W.suggest(Q(), up, [H(30, { effort: 9 })]).dir, "same");
  assert.equal(W.suggest(Q(), up, [H(30, { reps: [8, 7, 6] })]).dir, "same");
  const two = W.suggest(Q(), up, [H(30, { reps: [8, 7, 6] }), H(30, { reps: [8, 6, 6] })]);
  assert.equal(two.dir, "down"); assert.equal(two.to, 27.5);
  assert.equal(W.suggest(Q(), null, [H(30)]).to, 32.5);                       // the plan says nothing: own rule
  assert.equal(W.suggest(Q(), null, [H(30, { effort: 8 })]).dir, "same");
  assert.equal(W.suggest(Q(), up, []).dir, "none");
  assert.equal(W.suggest(Q(), { dir: "swap", was: "KB Swing" }, [H(16)]).dir, "swap");
  assert.equal(W.kbColor(16), "yellow"); assert.equal(W.kbColor(14), null);
});

// --- captured plans (optional corpus) ------------------------------------------------------
const dir = process.argv[2];
if (dir) {
  const files = fs.readdirSync(dir).filter((f) => /\.(txt|html)$/.test(f)).sort();
  let parts = 0, asked = 0;
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), "utf8"), plan = P.parsePlan(src);
    const links = /\.html$/.test(f) ? W.linksFromHtml(src) : null;
    const r = W.buildReview(plan, links);
    if (links) {
      const got = new Set(); r.parts.forEach((p) => p.items.forEach((q) => (q.videos || (q.video ? [q.video] : [])).forEach((v) => got.add(v))));
      links.forEach((l) => assert.ok(got.has(l.href), `${f}: link not on any exercise: ${l.label}`));
    }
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
