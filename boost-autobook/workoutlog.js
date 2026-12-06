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
  // Weight step for − / + (decision 4/9: bar 2.5, DB 2, KB 4, editable in Settings).
  function stepFor(eq, steps) {
    const s = Object.assign({ barbell: 2.5, dumbbell: 2, kettlebell: 4 }, steps || {});
    return s[eq && eq.kind] || (eq && eq.kind === "plate" ? 5 : 2.5);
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
      lastWeek: item.prevWeek && item.prevWeek.note ? { week: item.prevWeek.week, note: item.prevWeek.note } : null,
      video: (links && links.first && links.first[item.key]) || null,
      videos: (links && links.all && links.all[item.key] && links.all[item.key].length > 1) ? links.all[item.key] : undefined
    };
    if (c.kind === "load" || c.kind === "bw" || (c.kind === "max" && c.loaded) || c.kind === "station-load") {
      q.kg = { unit: unitLabel(c), step: stepFor(c.eq, steps) };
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
    return { parts, keyLifts: parts.filter((x) => x.keyPart).reduce((a, x) => a + x.items.filter((q) => COUNTED[q.kind]).length, 0) };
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

  return { readPrescription, prescriptionOf, cleanName, prescText, equipment, exKey, classify, buildReview, linksFromHtml, mapLinks, youtubeId, youtubeThumb, ALIASES };
});
