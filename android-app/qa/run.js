#!/usr/bin/env node
/*
 * Auto-Book for Android — run the QA plan (plan.js).
 *
 *   node android-app/qa/run.js                 static + device (default)
 *   node android-app/qa/run.js --static        source checks only, no phone
 *   node android-app/qa/run.js --device        phone only
 *   node android-app/qa/run.js --harness       mocked screens in Chromium (needs playwright)
 *   node android-app/qa/run.js --only=D-12,D-43   just these cases
 *   node android-app/qa/run.js --plan          print the plan as Markdown
 *   node android-app/qa/run.js --serial=XYZ    pick a phone when several are attached
 *   node android-app/qa/run.js --no-update     test the build that's on the phone now
 *
 * Step 1 of every device run: if GitHub has a newer test build than the phone,
 * it's downloaded and installed with adb install -r (the app keeps its data).
 *
 * Writes android-app/qa/out/<date-time>/report.md, results.json and screenshots.
 * Exit code 1 when a check failed.
 */
"use strict";
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const { PLAN } = require("./plan");

const argv = process.argv.slice(2);
const flag = (f) => argv.includes("--" + f);
const opt = (k) => (argv.find(a => a.startsWith("--" + k + "=")) || "").split("=")[1];
const only = opt("only") ? opt("only").split(",") : null;
let layers = ["static", "device", "harness"].filter(flag);
if (!layers.length) layers = only ? ["static", "device", "harness"] : ["static", "device"];

if (flag("plan")) { process.stdout.write(planMarkdown()); process.exit(0); }

const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const OUT = path.resolve(__dirname, "out", stamp);
fs.mkdirSync(OUT, { recursive: true });
const logLines = [];
const log = (s) => { console.log(s); logLines.push(s); };

(async () => {
  const results = [];
  const info = {};
  const cases = PLAN.filter(c => layers.includes(c.layer) && (!only || only.includes(c.id)));
  let A = null, makeCtx = null;
  if (cases.some(c => c.layer === "device")) {
    A = require("./lib/adb"); ({ makeCtx } = require("./lib/ctx"));
    const devs = A.devices();
    const serial = opt("serial") || (devs[0] || {}).serial;
    if (!serial) { log("No phone attached over ADB: device cases skipped."); }
    else {
      A.useDevice(serial); info.device = (devs.find(d => d.serial === serial) || {}).model + " " + serial;
      info.since = A.deviceTime();
      log(`Phone: ${info.device}`);
      // Read the app's language from its own tab bar, so text checks use the same words.
      A.launch(); await A.sleep(2500);
      const nodes = await A.dump();
      for (const l of A.LANGS) { A.setLang(l); if (A.find(nodes, { text: A.t("tab_settings") })) break; }
      info.lang = A.LANGS.find(l => { A.setLang(l); return A.find(nodes, { text: A.t("tab_settings") }); }) || "en";
      A.setLang(info.lang); log("App language: " + info.lang);
      // Step 1: the phone runs the newest build (the GitHub pre-release "android-app").
      if (!flag("no-update")) await updateApp(A, info);
      const v = A.appVersion(); info.build = v.build; log(`App: build ${v.build} (${v.version}), installed ${v.updated}`);
    }
  }
  const ctxInfo = Object.assign({}, info);  // build, cards, … shared by the cases
  for (const c of cases) {
    log(`\n${c.id}  ${c.title}  [${c.layer}, ${c.safety}]`);
    const r = { id: c.id, area: c.area, title: c.title, layer: c.layer, checks: [], status: "pass", ms: 0 };
    const t0 = Date.now();
    try {
      if (c.layer === "harness") await runHarness(r);
      else if (c.layer === "device") {
        if (!info.device) { r.status = "skip"; r.why = "no phone"; }
        else { const q = makeCtx(OUT, log, c.id); q.ctxInfo = ctxInfo; r.checks = q.checks; await c.run(q); }
      } else if (c.run) { const q = staticCtx(r.checks); await c.run(q); }
      else { r.status = "skip"; r.why = "manual"; }
    } catch (e) {
      const safety = A && e instanceof A.SafetyError;
      r.checks.push({ ok: false, level: "fail", what: safety ? "SAFETY STOP" : "case crashed", detail: e.message });
      log((safety ? "    ⛔ " : "    ✗ crashed: ") + e.message);
      if (A && info.device) { try { A.screenshot(path.join(OUT, c.id + "-error.png")); } catch (e2) {} }
    }
    if (c.knownIssue && r.checks.some(x => !x.ok && x.level === "fail")) {
      r.checks.forEach(x => { if (!x.ok && x.level === "fail" && !/SAFETY/.test(x.what)) x.level = "warn"; });
      r.checks.push({ ok: false, level: "warn", what: "known issue: " + c.knownIssue }); log("    ! known issue: " + c.knownIssue);
    }
    r.ms = Date.now() - t0;
    if (r.status !== "skip") r.status = r.checks.some(x => !x.ok && x.level === "fail") ? "fail" : r.checks.some(x => !x.ok) ? "warn" : "pass";
    results.push(r);
  }
  // Leave the phone where a person expects it.
  if (A && info.device) { try { const { makeCtx: mk } = require("./lib/ctx"); const q = mk(OUT, () => {}); await q.home(); } catch (e) {} }
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ info, ctx: { build: ctxInfo.build, updateWaiting: ctxInfo.updateWaiting, fitbit: ctxInfo.fitbit }, results }, null, 2));
  fs.writeFileSync(path.join(OUT, "report.md"), report(info, ctxInfo, results));
  fs.writeFileSync(path.join(OUT, "run.log"), logLines.join("\n"));
  const n = (s) => results.filter(r => r.status === s).length;
  log(`\n${n("pass")} passed, ${n("warn")} with warnings, ${n("fail")} failed, ${n("skip")} skipped → ${path.relative(process.cwd(), path.join(OUT, "report.md"))}`);
  process.exit(n("fail") ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

/** Install the newest test build if the phone has an older one (adb install -r keeps the app's data). */
async function updateApp(A, info) {
  let rel = null;
  try { const r = await fetch("https://api.github.com/repos/Philusha1983/boostapp/releases/tags/android-app", { headers: { Accept: "application/vnd.github+json" } }); rel = await r.json(); } catch (e) {}
  const latest = rel && +((/build (\d+)/i.exec(rel.name || "") || [])[1] || 0);
  const apk = rel && (rel.assets || []).find(a => /\.apk$/i.test(a.name || ""));
  const have = A.appVersion().build;
  if (!latest || !apk) { log("Couldn't read the newest build from GitHub; testing build " + have); return; }
  if (have >= latest) { log(`Phone has the newest build (${have}).`); return; }
  log(`Installing build ${latest} over build ${have || "none"}…`);
  const file = path.join(OUT, apk.name);
  const res = await fetch(apk.browser_download_url);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  const out = A.adb(["install", "-r", file], { timeout: 180000 });
  const now = A.appVersion().build;
  log(/Success/.test(out) && now === latest ? `Installed build ${now}.` : "Install didn't work: " + out.trim());
  info.updatedFrom = have;
  A.launch(); await A.sleep(5000);
  if (!have) log("First install on this phone: sign in to BoostApp in the app, then run again.");
}

function staticCtx(checks) {
  return {
    checks,
    check(ok, what, level = "fail", detail) { checks.push({ ok: !!ok, what, level, detail: detail == null ? "" : String(detail) }); log((ok ? "    ✓ " : level === "warn" ? "    ! " : "    ✗ ") + what + (ok || !detail ? "" : " — " + detail)); return !!ok; },
    warn(ok, what, detail) { return this.check(ok, what, "warn", detail); },
    note(what) { checks.push({ ok: true, level: "note", what }); log("    · " + what); },
  };
}

async function runHarness(r) {
  try { require.resolve("playwright"); } catch (e) {
    r.status = "skip"; r.why = "playwright isn't installed here (npm i -D playwright && npx playwright install chromium)"; log("    – skipped: " + r.why); return;
  }
  const harness = path.resolve(__dirname, "../tools/ui-harness.js");
  for (const args of [["--lang=en"], ["--lang=he", "--dark"], ["--fresh"]]) {
    const dir = path.join(OUT, "harness-" + args.join("").replace(/--/g, "").replace(/=/g, ""));
    let out = "", ok = true;
    try { out = execFileSync(process.execPath, [harness, dir, ...args], { encoding: "utf8", timeout: 300000, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { ok = false; out = String(e.stdout || "") + String(e.stderr || ""); }
    const push = (good, what, detail) => { r.checks.push({ ok: !!good, level: "fail", what: args.join(" ") + ": " + what, detail: good ? "" : detail }); log((good ? "    ✓ " : "    ✗ ") + args.join(" ") + ": " + what); };
    push(ok && /No errors\./.test(out), "no errors", out.split("ERRORS:").pop().slice(0, 600));
    if (!args.includes("--fresh")) {
      push(/alarm 20 s early/.test(out), "booking alarm armed 20 s early", (/booking alarms:[\s\S]*?\n(?=\S)/.exec(out) || [""])[0]);
      push(/snipe snipe:\S+ finished/.test(out), "booking alarm fires and finishes", (/snipe.*|no snipe alarm.*/.exec(out) || [""])[0]);
      push(/move file: version \d/.test(out), "move-to-phone file exports and imports");
    }
  }
}

function report(info, ctxInfo, results) {
  const icon = { pass: "✅", warn: "⚠️", fail: "❌", skip: "➖" };
  const L = [];
  L.push(`# Auto-Book QA run — ${new Date().toLocaleString("en-GB", { timeZone: "Asia/Jerusalem" })}`, "");
  if (info.device) L.push(`Phone: ${info.device} · app build ${ctxInfo.build || "?"} · language ${info.lang}${ctxInfo.updateWaiting ? ` · build ${ctxInfo.updateWaiting} waiting on GitHub` : ""}`, "");
  L.push("| Case | Area | Title | Result | Notes |", "|---|---|---|---|---|");
  for (const r of results) {
    const bad = r.checks.filter(c => !c.ok).map(c => c.what + (c.detail ? ": " + c.detail.replace(/\n/g, " ").slice(0, 160) : ""));
    L.push(`| ${r.id} | ${r.area} | ${r.title} | ${icon[r.status]} ${r.status} | ${(r.why || bad.join("; ")).replace(/\|/g, "/")} |`);
  }
  L.push("", "## Details", "");
  for (const r of results) {
    L.push(`### ${r.id} ${r.title} — ${r.status}`, "");
    for (const c of r.checks) L.push(`- ${c.level === "note" ? "·" : c.ok ? "✓" : c.level === "warn" ? "!" : "✗"} ${c.what}${!c.ok && c.detail ? " — " + c.detail.replace(/\n/g, " ") : ""}${c.shot && !c.ok ? ` (${c.shot})` : ""}`);
    L.push("");
  }
  L.push("## Manual checks before a release", "");
  PLAN.filter(c => c.layer === "manual").forEach(c => L.push(`- [ ] **${c.id} ${c.title}** — ${c.steps.join("; ")} → ${c.expect.join("; ")}`));
  return L.join("\n") + "\n";
}

function planMarkdown() {
  const L = ["# Auto-Book for Android — QA test plan", "", "Generated from `android-app/qa/plan.js`. Layers: static (source), device (installed app over ADB, read-only), harness (mocked BoostApp in Chromium), manual (a person, before a release).", ""];
  const areas = [...new Set(PLAN.map(c => c.area))];
  for (const a of areas) {
    L.push(`## ${a}`, "");
    for (const c of PLAN.filter(x => x.area === a)) {
      L.push(`### ${c.id} ${c.title}`, "", `*${c.layer} · ${c.safety}${c.since ? ` · since build ${c.since}` : ""}*`, "");
      if (c.steps) L.push("Steps:", ...c.steps.map((s, i) => `${i + 1}. ${s}`), "");
      if (c.expect) L.push("Expected:", ...c.expect.map(s => `- ${s}`), "");
    }
  }
  return L.join("\n") + "\n";
}
