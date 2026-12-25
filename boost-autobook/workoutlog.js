/*
 * Auto-Book - automatic registration for BoostApp group lessons.
 * Copyright (C) 2026 Philip Lesarev
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

// After-lesson review (signed 6 Dec 2026), phase 1: no UI.
// Turns a parsed lesson plan (lessonplan-parse.js) into the questions the
// review asks, one part at a time:
//   readPrescription("5–5–5, about 15% under Week 3") → { repsPerSet: [5,5,5], … }
//   classify(item, block)  → log kind: load | bw | max | reps | machine | station | hold | stretch | unknown
//   buildReview(plan, links) → { parts: [{ key, label, mode, keyPart, items: [question…] }] }
//   linksFromHtml(description) → the plan's links (YouTube demos) with the line they sit on;
//   plans.js stores them with the plan, because the saved plan text has no links
//   and BoostApp overwrites the description with the next day's plan.
// "Key lifts only" (decision 1/9): parts with loaded sets or max-effort items
// ask for numbers; every other part is one done / partly / skipped answer.
// Pure functions: no DOM, no chrome.*. UMD: window.WorkoutLog, module.exports under node.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.WorkoutLog = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DASH = "[–—-]";
  const num = (s) => Number(String(s).replace(",", "."));

  // --- prescription text ---------------------------------------------------
  // December plans keep the prescription as text after the name (item.detail):
  //   "5–5–5, …" pyramid/straight sets · "6–8" rep range · "8/side" · "3 × 12"
  //   "3 sets × 8" · "2:30" station time · "45 s" hold · "8/6 cal" · "max"
  function readPrescription(text) {
    const t = String(text || "").trim(), out = {};
    if (!t) return out;
    let m;
    const head = t.replace(/^(?:target|AMRAP)\s*:\s*/i, "").split(/,|\s[·•]\s/)[0].trim();   // the numbers come first; the rest is coaching
    if ((m = new RegExp(`^(\\d+)\\s*(?:sets?\\s*)?[×x]\\s*(\\d+)(?:\\s*${DASH}\\s*(\\d+))?(?:\\s*reps?)?(\\s*\\/\\s*(?:side|each|leg|arm))?`, "i").exec(head))) {
      out.sets = +m[1]; out.reps = +m[2]; if (m[3]) out.repsMax = +m[3]; if (m[4]) out.perSide = true;
    } else if ((m = new RegExp(`^(\\d+)\\s*[×x]\\s*\\(\\s*(\\d+)\\s*\\+\\s*(\\d+)\\s*\\)`, "i").exec(head))) {
      out.sets = +m[1]; out.reps = +m[2] + +m[3]; out.complex = [+m[2], +m[3]];
    } else if ((m = new RegExp(`^(\\d+(?:\\s*${DASH}\\s*\\d+){2,})\\b`).exec(head))) {
      out.repsPerSet = m[1].split(new RegExp(`\\s*${DASH}\\s*`)).map(Number);
      out.sets = out.repsPerSet.length; out.reps = out.repsPerSet[0];
    } else if ((m = /^(\d+)\s*\/\s*(\d+)\s*cal/i.exec(head))) {
      out.cal = +m[1]; out.calAlt = +m[2];
    } else if ((m = /^(\d+)\s*cal/i.exec(head))) {
      out.cal = +m[1];
    } else if ((m = new RegExp(`^(\\d+)(?:\\s*${DASH}\\s*(\\d+))?\\s*\\/\\s*(?:side|each|leg|arm)\\b`, "i").exec(head))) {
      out.reps = +m[1]; if (m[2]) out.repsMax = +m[2]; out.perSide = true;
    } else if ((m = /^(\d+):(\d{2})\b/.exec(head))) {
      out.timeSec = +m[1] * 60 + +m[2];
    } else if ((m = /^(\d+)\s*(?:s|sec|seconds?)\b/i.exec(head))) {
      out.timeSec = +m[1];
    } else if ((m = new RegExp(`^(\\d+)\\s*${DASH}\\s*(\\d+)(?:\\s*reps?)?\\b`, "i").exec(head))) {
      out.reps = +m[1]; out.repsMax = +m[2];
    } else if ((m = /^(\d+)(?:\s*reps?)?$/i.exec(head))) {
      out.reps = +m[1];
    }
    if (out.reps == null && !out.repsPerSet && out.timeSec == null && out.cal == null &&
        (m = new RegExp(`\\b(\\d+)\\s*(?:sets?\\s*)?[×x]\\s*(\\d+)(?:\\s*${DASH}\\s*(\\d+))?\\s*reps?\\b`, "i").exec(t))) {
      out.sets = +m[1]; out.reps = +m[2]; if (m[3]) out.repsMax = +m[3];
    }
    if (/\b(?:max(?:imum)?(?:\s+reps)?|amrap|as many as)\b/i.test(t) && out.reps == null) out.max = true;
    if ((m = /\b(\d+)\s*sets?\b/i.exec(t)) && out.sets == null) out.sets = +m[1];
    if ((m = /\b(\d+)\s*(?:s|sec|seconds?)\b(?!\s*(?:lowering|pause|tempo|eccentric))/i.exec(t)) && out.timeSec == null && out.reps == null && /hold/i.test(t)) out.timeSec = +m[1];
    return out;
  }

  // October plans already carry the numbers on the item.
  const MAX_UNITS = { max_reps: 1, amrap: 1, seconds_amrap: 1 };
  function prescriptionOf(item) {
    let p = readPrescription(item.detail);
    if (item.lead && !/^(?:target|AMRAP)\s*:/i.test(item.lead)) { const q = readPrescription(item.lead); if (q.reps != null || q.repsPerSet) p = Object.assign(q, p.max ? { max: true } : {}); }
    if (item.repsPerSet && !p.repsPerSet) { p.repsPerSet = item.repsPerSet.slice(); p.reps = item.repsPerSet[0]; p.sets = p.sets || item.repsPerSet.length; }
    if (MAX_UNITS[item.unit]) { p.max = true; if (item.unit === "seconds_amrap" && item.reps) p.timeSec = item.reps; }
    else if (item.reps != null && p.reps == null && p.timeSec == null) p.reps = item.reps;
    if (item.repsMax != null && p.repsMax == null) p.repsMax = item.repsMax;
    if (item.unit === "reps_each_side") p.perSide = true;
    return p;
  }

  // October names carry coaching after a comma or dash:
  // "Incline DB Bench Press, one DB size up" → name + note. "Calories — Rower" → "Rower (calories)".
  function cleanName(raw) {
    const s = String(raw || "").trim();
    const parts = s.replace(/\s*[↻▲]\s*$/, "").replace(/\s*\((?:men\/women|m\/w)\)/i, "").split(/\s+[—–]\s+|,\s+/);
    if (parts.length > 1 && /^calories?$/i.test(parts[0])) return { name: parts[1] + " (calories)", note: parts.slice(2).join(", ") || null };
    return { name: parts[0], note: parts.slice(1).join(", ") || null };
  }
  // What the plan asked for, as one line, for either template.
  function prescText(item) {
    if (item.detail) return String(item.detail).trim();
    const bits = [];
    if (item.repsPerSet) bits.push(item.repsPerSet.join("–") + " reps");
    else if (item.unit === "max_reps" || item.unit === "amrap") bits.push("as many reps as you can");
    else if (item.unit === "seconds_amrap") bits.push(item.reps + " s, as many reps as you can");
    else if (item.reps != null) bits.push(item.reps + (item.repsMax ? "–" + item.repsMax : "") + (item.unit === "reps_each_side" ? "/side" : " reps"));
    const note = cleanName(item.name).note;
    if (note) bits.push(note);
    if (item.rpe) bits.push("RPE " + item.rpe);
    return bits.join(", ") || null;
  }

  // --- equipment and exercise identity ---------------------------------------
  const MACHINE_RE = /\b(?:bike|rower|row erg|erg|ski\s*erg|skierg|assault|echo|treadmill|run|shuttle|jump rope|double unders?|calories)\b/i;
  const BW_RE = /\b(?:pull[\s-]?ups?|chin[\s-]?ups?|dips?|push[\s-]?ups?|muscle[\s-]?ups?|toes[\s-]?to[\s-]?bar|burpees?|sit[\s-]?ups?|pistols?|lunges?|air squats?|inverted rows?|ring rows?|hanging)\b/i;
  const HOLD_RE = /\b(?:hold|holds|lever|plank|l[\s-]?sit|hollow hold|dead hang|wall sit|support)\b/i;
  const STRETCH_RE = /\b(?:stretch|mobility|flexibility|breathing)\b/i;

  function equipment(name) {
    const n = String(name || "");
    if (/\b(?:barbell|bb|trap bar|hex bar|landmine)\b/i.test(n)) return { kind: "barbell", perHand: false };
    if (/\b(?:dual|double|two|pair of|2)\s*(?:-\s*)?(?:db|dbs|dumbbells?|kb|kbs|kettlebells?)\b/i.test(n)) return { kind: /kb|kettle/i.test(n) ? "kettlebell" : "dumbbell", perHand: true };
    if (/\b(?:db|dbs|dumbbells?)\b/i.test(n)) return { kind: "dumbbell", perHand: /\bdbs\b|dumbbells\b/i.test(n) };
    if (/\b(?:kb|kbs|kettlebells?)\b/i.test(n)) return { kind: "kettlebell", perHand: /\bkbs\b|kettlebells\b/i.test(n) };
    if (/\bplate\b/i.test(n)) return { kind: "plate", perHand: false };
    if (/\b(?:sandbag|wall ball|med(?:icine)? ball|slam ball)\b/i.test(n)) return { kind: "ball", perHand: false };
    if (/\b(?:cable|machine|smith|leg press|lat pulldown)\b/i.test(n)) return { kind: "machine-weight", perHand: false };
    if (MACHINE_RE.test(n)) return { kind: "cardio", perHand: false };
    if (/\bband(?:ed)?\b/i.test(n) && !/\bweighted\b/i.test(n) && !/knee[\s-]?banded/i.test(n)) return { kind: "band", perHand: false };
    if (/\brings?\b/i.test(n)) return { kind: "rings", perHand: false };
    // A lift named without its tool ("Conventional Deadlift") is still a loaded lift.
    if (!BW_RE.test(n) && !/\bbodyweight\b/i.test(n) && /\b(?:deadlifts?|squats?|press|clean|snatch|thrusters?|hip thrusts?|good mornings?|rows?|curls?|jerk)\b/i.test(n)) return { kind: "free", perHand: false };
    return { kind: "bodyweight", perHand: false };
  }

  // Exercise identity for progress across lessons. Names are written by the
  // coach and drift ("Pull-Ups" / "Pull Ups" / "Pullups"), so normalise hard.
  // ALIASES joins names that are the same movement written differently.
  const ALIASES = {};
  function exKey(name) {
    let k = String(name || "").toLowerCase()
      .replace(/\(.*?\)/g, " ")
      .replace(/\bdumbbells?\b/g, "db").replace(/\bdbs\b/g, "db")
      .replace(/\bkettlebells?\b/g, "kb").replace(/\bkbs\b/g, "kb")
      .replace(/\bbarbell\b/g, "bb")
      .replace(/\bpull[\s-]?ups?\b/g, "pull-up").replace(/\bchin[\s-]?ups?\b/g, "chin-up").replace(/\bpush[\s-]?ups?\b/g, "push-up")
      .replace(/\bsit[\s-]?ups?\b/g, "sit-up").replace(/\bstep[\s-]?ups?\b/g, "step-up")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
      .replace(/(^|-)([a-z]{3,}?)s(?=-|$)/g, (m, a, w) => /(?:ss|us|is)$/.test(w + "s") ? m : a + w);
    return ALIASES[k] || k;
  }

  // --- classification --------------------------------------------------------
  function isWarmup(block) { return /warm[\s-]?up|activation|prep/i.test((block && (block.label || block.focus)) || ""); }
  function isStretchBlock(block) { return !!(block && (block.stretch || STRETCH_RE.test(block.label || ""))); }

  function classify(item, block) {
    const name = cleanName(item.name).name, p = prescriptionOf(item);
    let eq = equipment(item.name || "");
    if (eq.kind === "bodyweight" || eq.kind === "free") { const d = equipment(String(item.detail || "").replace(/\b(?:hands|feet|heels)\s+on\b.*$/i, "")); if (["dumbbell", "kettlebell", "plate", "barbell"].indexOf(d.kind) >= 0) eq = { kind: d.kind, perHand: false }; }
    const raw = (item.detail || "") + " " + (item.raw || "");
    if (isStretchBlock(block) || STRETCH_RE.test(name)) return { kind: "stretch", eq, p };
    if (isWarmup(block)) return { kind: "warmup", eq, p };
    if (p.cal != null || /^calories\b|\(calories\)/i.test(name) || (eq.kind === "cardio" && MACHINE_RE.test(name.split(/\s+/)[0]))) return { kind: "machine", eq, p };
    const loaded = ["barbell", "dumbbell", "kettlebell", "plate", "ball", "machine-weight", "free"].indexOf(eq.kind) >= 0 && !/\b(?:empty bar|bodyweight)\b/i.test(item.detail || "");
    const weighted = /\bweighted\b/i.test(name);
    if (p.max || /^AMRAP\b/i.test(String(item.detail || "")) || /\bAMRAP:/i.test(raw)) return { kind: "max", eq, p, loaded: loaded || weighted };
    if (p.reps == null && !p.repsPerSet && (HOLD_RE.test(name) || /\bhold\b/i.test(raw))) return { kind: "hold", eq, p };
    if (weighted) return { kind: "bw", eq, p };
    if (loaded && (p.reps != null || p.repsPerSet || p.sets)) return { kind: "load", eq, p };
    if (BW_RE.test(name) && (p.reps != null || p.repsPerSet)) return { kind: "reps", eq, p };
    if (p.reps != null && p.timeSec == null) return { kind: loaded ? "load" : "reps", eq, p };
    if (p.timeSec != null) return { kind: loaded ? "station-load" : "station", eq, p };
    if (loaded) return { kind: "load", eq, p };
    return { kind: "unknown", eq, p };
  }

  // Parts whose numbers matter for progress: any loaded set or max-effort item.
  const COUNTED = { load: 1, bw: 1, max: 1, reps: 1 };
  function keyPart(block, kinds) {
    if (isWarmup(block) || isStretchBlock(block)) return false;
    if (/condition|metcon|finisher|cardio|core/i.test(block.label || "") && kinds.indexOf("max") < 0) return false;
    return kinds.some((k) => COUNTED[k]);
  }

  function unitLabel(c) {
    if (c.kind === "bw") return "added kg";
    if (!c.eq) return "kg";
    if (c.eq.kind === "barbell") return "kg on the bar";
    if (c.eq.perHand) return "kg per hand";
    if (c.eq.kind === "dumbbell") return "kg (dumbbell)";
    if (c.eq.kind === "kettlebell") return "kg (kettlebell)";
    if (c.eq.kind === "plate") return "kg (plate)";
    if (c.eq.kind === "free") return "kg";
    return "kg";
  }
  // Bodyweight lifts people hang a plate or a dumbbell on: asked as an optional
  // "added kg" (tester feedback 25 Dec 2026: "strong trainees add weight" had no
  // field for it). Empty means bodyweight only.
  const ADDABLE_RE = /\b(?:pull[\s-]?ups?|chin[\s-]?ups?|dips?)\b/i;
  const ADD_CUE_RE = /\badd(?:ed|ing)?\s+(?:some\s+|a\s+)?(?:weight|load|plate|kg)\b|\bweight(?:ed)?\s+vest\b/i;
  function addable(item, c) {
    if ((c.kind !== "reps" && c.kind !== "max") || c.loaded || !c.eq || (c.eq.kind !== "bodyweight" && c.eq.kind !== "rings")) return false;
    const name = String(item.name || "");
    if (/\b(?:assisted|band(?:ed)?|jumping)\b/i.test(name)) return false;
    return ADDABLE_RE.test(name) || ADD_CUE_RE.test([item.lead, item.detail, item.raw].filter(Boolean).join(" "));
  }
  // Every set inside the plan's range ("5–7": 5, 6 or 7) is still as written.
  function repsAsPlanned(q, reps) {
    return (reps || []).every((v, i) => v != null && (q.range ? v >= q.range[0] && v <= q.range[1] : v === q.reps[i]));
  }

  // Weight step for − / + (decision 4/9: bar 2.5, DB 2, KB 4, editable in Settings).
  function stepFor(eq, steps) {
    const s = Object.assign({ barbell: 2.5, dumbbell: 2, kettlebell: 4 }, steps || {});
    return s[eq && eq.kind] || (eq && eq.kind === "plate" ? 5 : 2.5);
  }

  // One tap on − / +. Kettlebells walk through sizes people really hold (tester
  // feedback 21 Dec 2026: 7.5 jumped straight to 3.5); the rest move by a step.
  // Same list in android-app assets/ui/quick.js. Suggestions keep the 4 kg rack (nextBell).
  const KB_TAPS = [2, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];
  function tapKg(q, kg, dir) {
    const step = q.kg.step;
    if (q.equipment === "kettlebell" && step === 4) {
      if (kg == null) return dir > 0 ? 4 : null;                 // empty: start at a real bell
      if (dir > 0) { const up = KB_TAPS.find((b) => b > kg + 1e-9); return up != null ? up : kg + 4; }
      const dn = KB_TAPS.filter((b) => b < kg - 1e-9); return dn.length ? dn[dn.length - 1] : kg;
    }
    const v = Math.max(0, Math.round(((kg != null ? kg : 0) + dir * step) * 100) / 100);
    return q.kg.optional && !v ? null : v;                       // no added weight = bodyweight
  }

  // How many boxes to show: sets for loaded / bw work, rounds for max effort.
  function countFor(block, p) {
    if (p.repsPerSet) return p.repsPerSet.length;
    if (p.sets) return p.sets;
    const n = new Set((block.items || []).map((it) => String(it.key).replace(/b$/, ""))).size || 1;
    if (block.mode === "EMOM" && block.durationMin) return Math.max(1, Math.round(block.durationMin / n));
    return block.sets || block.rounds || 3;
  }

  // --- the review ------------------------------------------------------------
  function question(item, block, links, steps) {
    const c = classify(item, block), p = c.p, n = countFor(block, p);
    const q = {
      key: item.key, name: cleanName(item.name).name, ex: exKey(cleanName(item.name).name), kind: c.kind,
      equipment: c.eq.kind, perHand: !!c.eq.perHand,
      presc: prescText(item),
      lastWeek: item.prevWeek && item.prevWeek.note ? { week: item.prevWeek.week, note: item.prevWeek.note, mark: item.prevWeek.mark || null } : null,
      // Everything the plan wrote about this item, for the progression reader (cueOf).
      cueText: [item.name, item.lead, item.detail].filter(Boolean).join(" · "),
      video: (links && links.first && links.first[item.key]) || null,
      videos: (links && links.all && links.all[item.key] && links.all[item.key].length > 1) ? links.all[item.key] : undefined
    };
    if (c.kind === "load" || c.kind === "bw" || (c.kind === "max" && c.loaded) || c.kind === "station-load") {
      q.kg = { unit: unitLabel(c), step: stepFor(c.eq, steps) };
    } else if (addable(item, c)) {
      q.kg = { unit: "added kg", step: 2.5, optional: true };
    }
    const total = item.unit === "total_reps" || /accumulate|for completion/i.test(block.modeRaw || "") || block.mode === "CHIPPER" || (p.reps >= 30 && !p.repsPerSet);
    if ((c.kind === "load" || c.kind === "bw" || c.kind === "reps") && total && p.reps != null) {
      q.totalReps = p.reps;                              // "Accumulate 50 reps": weight + the total, no set boxes
    } else if (c.kind === "load" || c.kind === "bw" || c.kind === "reps") {
      q.sets = n;
      q.reps = p.repsPerSet ? p.repsPerSet.slice() : new Array(n).fill(p.repsMax != null ? p.repsMax : (p.reps != null ? p.reps : null));
      if (p.perSide) q.perSide = true;
      if (p.repsMax != null) q.range = [p.reps, p.repsMax];
    } else if (c.kind === "max") {
      q.rounds = n; q.reps = new Array(n).fill(null);   // reps per round (decision 5/9), prefilled from last time
      if (p.reps != null) q.target = p.repsMax != null ? [p.reps, p.repsMax] : [p.reps];
    } else if (c.kind === "machine") {
      q.cal = p.cal != null ? p.cal : null;
    } else if (c.kind === "hold") {
      q.holdSec = p.timeSec || null;
    }
    return q;
  }

  // links: { itemKey: url } (mapLinks below) or null.
  // links: { itemKey: url } from mapLinks, or the raw linksFromHtml list (mapped here).
  function buildReview(plan, links, steps) {
    if (Array.isArray(links)) links = { first: mapLinks(plan, links), all: mapLinks(plan, links, true) };
    else if (links && !links.first) links = { first: links, all: null };
    const parts = [];
    for (const b of (plan && plan.blocks) || []) {
      if (!b.items || !b.items.length) continue;
      const items = b.items.map((it) => question(it, b, links, steps));
      const kinds = items.map((q) => q.kind);
      if (kinds.every((k) => k === "warmup")) continue;
      const kp = keyPart(b, kinds);
      parts.push({
        key: b.key, label: b.label || b.key, mode: b.modeRaw || modeText(b),
        keyPart: kp, stretch: isStretchBlock(b),
        items: kp ? items : items.map((q) => ({ key: q.key, name: q.name, ex: q.ex, kind: q.kind, presc: q.presc, video: q.video, lastWeek: q.lastWeek }))
      });
    }
    const hd = (plan && plan.header) || {};
    return { parts, week: hd.weekNumber || null, phase: hd.phase || null, prose: ((plan && plan.prose) || []).join(" "), keyLifts: parts.filter((x) => x.keyPart).reduce((a, x) => a + x.items.filter((q) => COUNTED[q.kind]).length, 0) };
  }
  function modeText(b) {
    const bits = [];
    if (b.sets) bits.push(b.sets + " sets");
    if (b.rounds) bits.push(b.rounds + " rounds");
    if (b.durationMin) bits.push(b.durationMin + " min");
    if (b.rest) bits.push("rest " + b.rest + " s");
    return bits.join(" · ") || null;
  }

  // --- links (YouTube demos) ---------------------------------------------------
  // Same line breaking as plans.js lpHtmlToText, but each <a href> leaves a
  // marker, so we know which line a link sat on.
  function decode(s) {
    return String(s).replace(/&nbsp;/gi, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d));
  }
  function linksFromHtml(html) {
    const hrefs = [];
    const marked = String(html || "")
      .replace(/<a\b[^>]*\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi, (m, q, a, b, c, label) => {
        const text = decode(label.replace(/<[^>]*>/g, "")).trim();
        hrefs.push({ href: decode(a || b || c || ""), label: text });
        // The label stays in the line (a linked name is still the name), unless it is just the URL.
        return (/^https?:\/\//i.test(text) ? " " : text + " ") + "\u0000" + (hrefs.length - 1) + "\u0000 ";
      })
      .replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/\s*(p|div|li|h[1-6]|tr)\s*>/gi, "\n").replace(/<[^>]*>/g, "");
    const lines = decode(marked).split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
    const out = [];
    let lastText = null;
    for (const line of lines) {
      const text = line.replace(/\u0000\d+\u0000/g, "").replace(/\s+/g, " ").trim();
      const re = /\u0000(\d+)\u0000/g; let m;
      while ((m = re.exec(line))) {
        const h = hrefs[+m[1]];
        // A link alone on its line (or whose label is just the URL) belongs to the line before it.
        const own = !!text && !/^https?:\/\//i.test(text);
        out.push({ href: h.href, label: h.label, line: own ? text : lastText, own: !!own });
      }
      if (text && !/^https?:\/\//i.test(text)) lastText = text;
    }
    return out.filter((l) => /^https?:\/\//i.test(l.href));
  }

  // Links → { itemKey: href }: a link belongs to the item whose name is on its line
  // (or on the line just above it). One link per item; the first one wins.
  function mapLinks(plan, links, all) {
    const out = {}, many = {}, items = [];
    for (const b of (plan && plan.blocks) || []) for (const it of b.items || []) items.push(it);
    const low = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
    const nameOf = (it) => low(cleanName(it.name).name);
    for (const l of links || []) {
      const label = low(l.label), line = low(l.line);
      let best = null;
      // 1. The link's own words name the exercise (the studio links the name itself).
      //    Exact name first, then a name that sits on the link's own line, then the longest name.
      if (label && !/^https?:/.test(label)) {
        const onLine = (it) => new RegExp("^" + String(it.key).replace(/[^\w]/g, "") + "\\.\\s").test(line) ? 1 : 0;
        let bestScore = -1;
        for (const it of items) {
          const nm = nameOf(it);
          if (!nm || !(nm === label || nm.indexOf(label) >= 0 || label.indexOf(nm) >= 0)) continue;
          const score = (nm === label ? 2000 : 0) + onLine(it) * 1000 + nm.length;
          if (score > bestScore) { best = it; bestScore = score; }
        }
      }
      // 2. Else the item on the link's line (or the line above it): by key, then by name.
      if (!best) {
        for (const it of items) {
          const nm = nameOf(it);
          const keyHit = new RegExp("^" + String(it.key).replace(/[^\w]/g, "") + "\\.\\s").test(line);
          if (keyHit) { best = it; break; }
          if (nm && line.indexOf(nm) >= 0 && (!best || nm.length > nameOf(best).length)) best = it;
        }
      }
      if (!best) continue;
      if (!out[best.key]) out[best.key] = l.href;
      (many[best.key] = many[best.key] || []).push(l.href);
    }
    return all ? many : out;
  }

  function youtubeId(href) {
    try {
      const x = new URL(href), host = x.hostname.replace(/^www\.|^m\./, "");
      if (host === "youtu.be") return x.pathname.slice(1).split("/")[0] || null;
      if (/^(?:youtube\.com|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)) {
        if (x.searchParams.get("v")) return x.searchParams.get("v");
        const m = /^\/(?:embed|shorts|live|v)\/([\w-]{6,})/.exec(x.pathname);
        return m ? m[1] : null;
      }
    } catch (e) {}
    return null;
  }
  // Still frame for the review (decision: "video still, tap to play").
  function youtubeThumb(href) { const id = youtubeId(href); return id ? "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/mqdefault.jpg" : null; }

  // --- weekly repeat: which way each lift goes this week (signed 14 Dec 2026) ---
  // The studio's plans run in 4-week cycles and say how each repeated item moves:
  //   "… +2.5–5% load ▲ W2: 9/side at last week's load"   up, by a percentage
  //   "… one KB size up ▲ W3: 9/side, lighter"             up, one bell size
  //   "10 reps Low Ring Row ▲ W2: 9 reps"                  up, reps only (same weight)
  //   "Single or Double Unders = W2"                        same
  //   "Russian to American Swing ↻ W2: KB American Swing"   a different exercise
  //   "WEEK 4: DELOAD … bars about 15% under Week 3, DBs, KBs … back to Week 1" / "6/side, Week 1's KBs"   down
  // cueOf reads that; suggest applies it to the weight the member logged.
  const PCT = "(\\d+(?:[.,]\\d+)?)(?:\\s*[–—-]\\s*(\\d+(?:[.,]\\d+)?))?\\s*%";
  const BELL_KG = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48];
  // Competition kettlebell colours (international standard). Other sizes have none.
  const KB_COLORS = { 8: "pink", 12: "blue", 16: "yellow", 20: "purple", 24: "green", 28: "orange", 32: "red", 36: "grey" };
  const EQ_WORDS = { barbell: /\bbars?\b|\bbarbells?\b/i, dumbbell: /\bDBs?\b|dumbbells?/i, kettlebell: /\bKBs?\b|kettlebells?/i };

  function loadCue(t, eq) {
    const c = loadCue0(t, eq);
    if (c && c.m) { c.text = c.m.trim(); delete c.m; }
    return c;
  }
  function loadCue0(t, eq) {
    let m;
    if ((m = new RegExp("(?:about\\s+)?" + PCT + "\\s*(?:under|lighter|below|less)\\b(?:\\s*than)?\\s*(?:(?:Week|W)s?\\s*(\\d)(?:\\s*[–—-]\\s*(\\d))?)?", "i").exec(t)))
      return { dir: "down", pct: [num(m[1]), num(m[2] || m[1])], refWeek: m[4] ? Number(m[4]) : (m[3] ? Number(m[3]) : null), m: m[0] };
    if ((m = new RegExp("\\+\\s*" + PCT, "i").exec(t))) return { dir: "up", pct: [num(m[1]), num(m[2] || m[1])], m: m[0] + (/\bload\b/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 6)) ? " load" : "") };
    if ((m = /\+\s*(\d+(?:[.,]\d+)?)(?:\s*[–—-]\s*(\d+(?:[.,]\d+)?))?\s*kg\b/i.exec(t))) return { dir: "up", kg: [num(m[1]), num(m[2] || m[1])], m: m[0] };
    if ((m = /\bone\s+(?:(?:KB|DB|kettlebell|dumbbell|bell)\s+)?size\s+(up|down|heavier|lighter)\b/i.exec(t)))
      return { dir: /up|heavier/i.test(m[1]) ? "up" : "down", size: /up|heavier/i.test(m[1]) ? 1 : -1, m: m[0] };
    if ((m = /\bWeek\s*(\d)[’']s\s+(?:KBs?|DBs?|bells?|load|weights?|numbers|reps and load|bar|dumbbells?|kettlebells?)\b/i.exec(t)) && !/\bdeload\b/i.test(m[0]))
      return { dir: "ref", refWeek: Number(m[1]), m: m[0] };
    if ((m = /\b(?:same level|same load|same weight|at last week[’']s load|load can stay the same|keep the load|load stays)\b/i.exec(t))) return { dir: "same", m: m[0] };
    return null;
  }
  // The week's own note, for items that say nothing themselves (December deloads).
  function proseCue(prose, eq) {
    const p = String(prose || "");
    for (const sentence of p.split(/(?<=[.;:])\s+|,\s+(?=(?:DBs?|KBs?|bars?|dumbbells|kettlebells|bodyweight)\b)/i)) {
      const words = EQ_WORDS[eq];
      if (!words || !words.test(sentence)) continue;
      let m;
      if ((m = new RegExp(PCT + "\\s*(?:under|lighter|below|less)\\b(?:\\s*than)?\\s*(?:Week|W)\\s*(\\d)", "i").exec(sentence))) return { dir: "down", pct: [num(m[1]), num(m[2] || m[1])], refWeek: Number(m[3]), fromWeekNote: true, text: sentence.trim() };
      if ((m = /\bback to Week\s*(\d)\b/i.exec(sentence))) return { dir: "ref", refWeek: Number(m[1]), fromWeekNote: true, text: sentence.trim() };
    }
    return null;
  }
  // q: a review question (buildReview); review: its buildReview result.
  function cueOf(q, review) {
    const mark = q.lastWeek && q.lastWeek.mark;
    if (mark === "swap") return { dir: "swap", was: q.lastWeek.note || null };
    // The previous week's note ("9/side, lighter") describes last week: read only this week's words.
    const cue = loadCue(String(q.cueText || q.name || ""), q.equipment) || (review && /deload/i.test(review.phase || "") ? proseCue(review.prose, q.equipment) : null);
    if (cue) return Object.assign({ mark: mark || null }, cue);
    // Some plans put this week's change in the ▲ note instead: "▲ W1: same reps, +2.5–5% load".
    const noteCue = mark === "up" ? loadCue(String(q.lastWeek.note || ""), q.equipment) : null;
    if (noteCue && noteCue.dir === "up") return Object.assign({ mark }, noteCue);
    if (mark === "same") return { dir: "same", mark };
    if (mark === "up") return { dir: "reps", mark };            // ▲ with no load words: more reps / hold / tempo, same weight
    if (review && /deload/i.test(review.phase || "")) return { dir: "same", deload: true };
    return null;                                                 // the plan says nothing: suggest() uses its own rule
  }

  const roundTo = (v, step, how) => { const k = v / step; return Math.round((how === "up" ? Math.ceil(k - 1e-9) : how === "down" ? Math.floor(k + 1e-9) : Math.round(k)) * step * 100) / 100; };
  // One bell size up or down. Racks step 4 kg (8, 12, 16 … 48); in-between bells are rare.
  function nextBell(kg, dir) {
    const rack = BELL_KG.filter((b) => b % 4 === 0);
    if (dir > 0) { const up = rack.find((b) => b > kg + 1e-9); return up != null ? up : kg + 4; }
    const dn = rack.filter((b) => b < kg - 1e-9); return dn.length ? dn[dn.length - 1] : kg;
  }
  // Most a weight may go up in one week (guard): +5 kg bar, one step otherwise.
  const maxJump = (eq, step) => eq === "barbell" || eq === "free" ? Math.max(5, step) : step;

  // hist: this exercise's earlier logs, oldest first: [{ date, week, kg, reps[], planned[], st, effort, hurt }]
  // Returns { dir: up|down|same|reps|swap|none, from, to, toReps, why: [codes], refDate, refWeek }.
  function suggest(q, cue, hist, opts) {
    opts = opts || {};
    const step = (q.kg && q.kg.step) || stepFor({ kind: q.equipment }, opts.steps);
    const done = (hist || []).filter((h) => h && h.st !== "skipped");
    const last = done[done.length - 1] || null;
    const out = { dir: "none", from: last ? last.kg : null, to: null, fromReps: last ? last.reps : null, toReps: q.reps || null, why: [], refDate: last ? last.date : null, week: opts.week || null };
    if (cue && cue.dir === "swap") { out.dir = "swap"; out.why.push("swap"); out.was = cue.was; return out; }
    if (!last) { out.why.push("noHistory"); return out; }
    if (!q.kg || last.kg == null) {                              // no weight to suggest: reps only
      out.dir = cue && cue.dir === "same" ? "same" : (cue ? "reps" : "none");
      if (cue) out.why.push(cue.dir === "same" ? "planSame" : "planReps");
      return out;
    }
    const base = last.kg, isBell = q.equipment === "kettlebell";
    const missed = (h) => h && Array.isArray(h.reps) && Array.isArray(h.planned) && h.reps.some((v, i) => v != null && h.planned[i] != null && v < h.planned[i]);
    const hard = last.effort != null && last.effort >= 9;
    const sore = !!(last.hurt && (!last.hurt.during || last.hurt.during === opts.partLabel || last.hurt.during === "whole"));
    let dir = "same", to = base;
    const refLog = (w) => { for (let i = done.length - 1; i >= 0; i--) if (done[i].week === w && done[i].kg != null) return done[i]; return null; };
    if (cue && (cue.dir === "down" || cue.dir === "ref")) {
      const ref = cue.refWeek ? refLog(cue.refWeek) : null;
      if (cue.dir === "ref") {
        if (ref) { to = ref.kg; out.refWeek = cue.refWeek; out.why.push("planWeek"); }
        else { out.why.push("planWeekUnknown"); out.refWeek = cue.refWeek; }
      } else {
        const src = ref ? ref.kg : base;
        to = roundTo(src * (1 - ((cue.pct[0] + cue.pct[1]) / 2) / 100), step, "nearest");
        if (isBell) to = nextBell(src, -1);
        out.refWeek = ref ? cue.refWeek : null; out.why.push("planDown");
      }
      dir = to < base ? "down" : to > base ? "up" : "same";
      if (dir === "up" && (sore || hard)) { to = base; dir = "same"; out.why.push(sore ? "sore" : "hard"); }
      out.to = to; out.dir = dir; return out;
    }
    if (cue && cue.dir === "up") {
      if (cue.size || isBell) to = q.equipment === "dumbbell" ? base + step : nextBell(base, 1);
      else if (cue.pct) to = Math.max(roundTo(base * (1 + cue.pct[0] / 100), step, "up"), base + step);
      else if (cue.kg) to = Math.max(roundTo(base + cue.kg[0], step, "up"), base + step);
      to = Math.min(to, base + maxJump(q.equipment, isBell ? 4 : step));
      dir = "up"; out.why.push("planUp");
    } else if (cue && cue.dir === "same") { dir = "same"; out.why.push(cue.deload ? "deload" : "planSame"); }
    else if (cue && cue.dir === "reps") { dir = "reps"; out.why.push("planReps"); }
    else {
      // The plan says nothing: all reps done at effort 7 or less → one step up.
      const clean = !missed(last) && (last.effort == null || last.effort <= 7);
      if (clean && !opts.deload) { to = isBell ? nextBell(base, 1) : base + step; dir = "up"; out.why.push("ownUp"); }
      else { dir = "same"; out.why.push("ownSame"); }
    }
    if (dir === "up" && (sore || hard || missed(last))) {
      to = base; dir = "same"; out.why.push(sore ? "sore" : hard ? "hard" : "missed");
      const prev = done[done.length - 2];
      if (!sore && missed(last) && missed(prev)) { to = isBell ? nextBell(base, -1) : Math.max(0, base - step); dir = "down"; out.why.push("missedTwice"); }
    }
    out.to = Math.round(to * 100) / 100; out.dir = dir;
    return out;
  }
  const kbColor = (kg) => KB_COLORS[Math.round(kg)] && Math.abs(Math.round(kg) - kg) < 1e-9 ? KB_COLORS[Math.round(kg)] : null;

  return { cueOf, suggest, kbColor, KB_COLORS, BELL_KG, nextBell, KB_TAPS, tapKg, repsAsPlanned, readPrescription, prescriptionOf, cleanName, prescText, equipment, exKey, classify, buildReview, linksFromHtml, mapLinks, youtubeId, youtubeThumb, ALIASES };
});
