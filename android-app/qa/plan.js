/*
 * Auto-Book for Android — the QA test plan.
 *
 * One entry per test case. Add cases here when a feature lands (same commit),
 * so the plan grows with the app. Three layers:
 *
 *   static  — checks of the source, no phone (i18n, What's new, syntax).
 *   device  — the installed app on a real phone over ADB, READ-ONLY on the
 *             live account: it opens screens and reads them, and the guard in
 *             lib/adb.js refuses every control that books, cancels, skips,
 *             removes, sends, signs out, disconnects, installs or switches
 *             Auto-book. "local" cases change an app-only setting and put it
 *             back (muscle-map style); nothing reaches BoostApp, Fitbit or Web3Forms.
 *   manual  — what only a person can check, or what would touch the live
 *             account (a real booking at the open second, a real install).
 *             Listed so a release checklist can't forget them.
 *
 * The full flows with mocked BoostApp (Book now, Skip, Import, booking alarm
 * firing, first run) run in tools/ui-harness.js; see the "harness" cases.
 *
 * Fields: id, area, title, layer, safety (read-only | local | mocked | live),
 * since (app build the feature arrived in), knownIssue (a failure whose fix is
 * waiting to ship: reported as a warning; delete the field once it ships), steps / expect (for people),
 * run(q) (for the runner; q is lib/ctx.js).
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const UI = path.resolve(__dirname, "../../boost-autobook/ui");
const TZ = "Asia/Jerusalem";

// ---------------------------------------------------------------- helpers
function studioMs(ds, time) {
  const parts = (t) => { const p = {}; new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; }); return p; };
  const [y, mo, d] = ds.split("-").map(Number), [hh, mi] = time.split(":").map(Number);
  const naive = Date.UTC(y, mo - 1, d, hh, mi);
  const off = (t) => { const p = parts(t); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - t; };
  return naive - off(naive - off(naive));
}
const now = () => Date.now();
/** "8/12" → "2026-12-08", the nearest such date to today. */
function dmToDate(dm) {
  const [d, m] = dm.split("/").map(Number), y = new Date().getFullYear();
  const c = [y - 1, y, y + 1].map(Y => `${Y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return c.sort((a, b) => Math.abs(Date.parse(a) - now()) - Math.abs(Date.parse(b) - now()))[0];
}
const STATES = ["booked", "will", "waiting", "paused", "onboost", "open", "skipped", "moved", "manual", "full", "limit", "limitm", "unpub", "ended"];
/** The Agenda cards on screen: {node, time, cls, state, text}. */
function cards(q) {
  const pills = STATES.map(s => [s, q.t("st_" + s)]);
  return q.all({ cls: "Button", text: /^\d{1,2}:\d{2} \S/ }).map(n => {
    const [time] = n.text.split(" ");
    const st = pills.filter(([, l]) => n.text.includes(" " + l + " ") || n.text.includes(" " + l)).sort((a, b) => b[1].length - a[1].length)[0];
    const cls = n.text.slice(time.length + 1, st ? n.text.indexOf(" " + st[1]) : undefined).trim();
    return { node: n, time, cls, state: st ? st[0] : null, text: n.text };
  });
}
async function collectAgenda(q) {
  // Scroll the Agenda top to bottom. A card takes its date from the day header
  // above it in the same screen; a card whose header is off screen waits for a
  // screen where it has one. Card text is unique enough to tell cards apart.
  const seen = new Map();
  const isHead = (n) => /\d{1,2}\/\d{1,2}$/.test(n.text) && n.text === n.text.toUpperCase() && n.cls === "TextView" && n.h > 0;
  for (let i = 0; i < 14; i++) {
    await q.dump();
    const heads = q.nodes.filter(isHead);
    for (const c of cards(q)) {
      if (seen.has(c.text)) continue;
      const h = heads.filter(x => x.cy < c.node.cy).pop();
      if (!h) continue;
      const dm = /(\d{1,2}\/\d{1,2})$/.exec(h.text)[1];
      seen.set(c.text, Object.assign(c, { dm, date: dmToDate(dm) }));
    }
    const last = q.top({ cls: "Button", text: /^\d{1,2}:\d{2} \S/ });
    if (!last || (last.cy < q.navTop() - 250 && i > 0)) break;
    await q.scrollDown(900);
  }
  await q.scrollUp(700, 12);
  return [...seen.values()].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
/** Bring a card into reach (by its text) and return it. */
async function cardOnScreen(q, text) {
  await q.toTop();
  for (let i = 0; i < 14; i++) {
    const c = cards(q).find(x => x.text === text);
    const btn = c && cardButton(q, c, "more");
    if (c && btn && c.node.y1 > q.topLimit() && q.inView(btn) && q.inView(cardButton(q, c, "ppl") || btn)) return c;
    await q.scrollDown(900); await q.dump();
  }
  return null;
}
/** The ⋯ / Participants / Lesson info row that belongs to a card. */
function cardButton(q, c, which) {
  const qr = which === "more" ? { desc: q.t("moreActions") } : which === "ppl" ? (n) => n.cls === "Button" && (n.desc.startsWith(q.t("participants")) || n.text.startsWith(q.t("participants"))) : { text: q.t("lessonInfo"), cls: "Button" };
  return q.all(qr).filter(b => b.cy > c.node.cy).sort((a, b) => a.cy - b.cy)[0] || null;
}
function willOpenAt(q, c) {
  // "Auto-Book books it when registration opens, Tue 8/12 10:59"
  const m = /(\d{1,2}\/\d{1,2}) (\d{1,2}:\d{2})\s*$/.exec(c.text.split(q.t("st_will")).pop().replace(/\s+$/, "")) ||
            /(\d{1,2}\/\d{1,2}) (\d{1,2}:\d{2})/.exec(c.text.slice(c.text.indexOf(q.t("i_will").split("{")[0].trim()) + 1));
  return m ? studioMs(dmToDate(m[1]), m[2]) : null;
}
function loadUiScript(file, names) {
  const ctx = vm.createContext({ console, window: {}, document: { documentElement: {} }, navigator: {}, setTimeout, localStorage: { getItem() { return null; } } });
  vm.runInContext(fs.readFileSync(path.join(UI, "i18n.js"), "utf8"), ctx);
  if (file) { try { vm.runInContext(fs.readFileSync(path.join(UI, file), "utf8") + ";" + names.map(n => `this.__${n}=typeof ${n}!=="undefined"?${n}:undefined;`).join(""), ctx); } catch (e) { ctx.__error = e; } }
  return ctx;
}

/** MusclePanel's own words (boost-autobook/musclepanel.js) for a key, in all 5 languages. */
const MP_SRC = path.resolve(__dirname, "../../boost-autobook/musclepanel.js");
function mpWords(key) {
  const ctx = vm.createContext({ self: {} }); vm.runInContext(fs.readFileSync(MP_SRC, "utf8"), ctx);
  const M = ctx.self.MusclePanel;
  return ["en", "he", "uk", "ar", "ru"].map(l => { M.setLang(l); return M.t(key); });
}
const mpRe = key => new RegExp("^(" + mpWords(key).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")$");

// ---------------------------------------------------------------- the plan
const PLAN = [
  // ======================================================== STATIC
  { id: "S-01", area: "Static", layer: "static", safety: "read-only", title: "UI scripts parse",
    expect: ["Every file in assets/ui and assets/engine passes node --check"],
    run(q) {
      const { execFileSync } = require("child_process");
      for (const dir of ["../../boost-autobook/ui", "../app/src/main/assets/ui", "../app/src/main/assets/engine"]) {
        for (const f of fs.readdirSync(path.resolve(__dirname, dir)).filter(f => f.endsWith(".js"))) {
          let err = null; try { execFileSync(process.execPath, ["--check", path.resolve(__dirname, dir, f)], { stdio: "pipe" }); } catch (e) { err = String(e.stderr || e).split("\n").slice(0, 4).join(" "); }
          q.check(!err, "parses: " + f, "fail", err);
        }
      }
    } },
  { id: "S-02", area: "Static", layer: "static", safety: "read-only", title: "Every English string exists in he, uk, ar, ru",
    expect: ["No key of I18N.en is missing in another language", "Every {param} in English is in the translation too"],
    run(q) {
      const ctx = loadUiScript(null, []); vm.runInContext("this.__I=I18N", ctx);
      const I = ctx.__I, en = I.en;
      for (const l of ["he", "uk", "ar", "ru"]) {
        const miss = Object.keys(en).filter(k => !(k in I[l]));
        q.check(!miss.length, `${l}: all ${Object.keys(en).length} keys present`, "fail", miss.slice(0, 20).join(", "));
        const bad = Object.keys(en).filter(k => k in I[l] && typeof en[k] === "string").filter(k => (en[k].match(/\{\w+\}/g) || []).some(p => !String(I[l][k]).includes(p)));
        q.check(!bad.length, `${l}: placeholders kept`, "fail", bad.slice(0, 20).join(", "));
      }
    } },
  { id: "S-03", area: "Help", layer: "static", safety: "read-only", title: "What's new and FAQ are complete in every language",
    expect: ["The newest What's new entry has text in all 5 languages", "FAQ has the same number of questions in all 5 languages"],
    run(q) {
      const ctx = loadUiScript("help-tour.js", ["WHATS_NEW", "FAQ"]);
      if (ctx.__error) return q.check(false, "help-tour.js loads", "fail", ctx.__error.message);
      const W = ctx.__WHATS_NEW || [], F = ctx.__FAQ || {};
      const top = W[0] || {};
      q.note("newest What's new entry: build " + top.build);
      for (const l of ["en", "he", "uk", "ar", "ru"]) q.check((top.cards || []).length || (top.items && (top.items[l] || []).length), `What's new build ${top.build} has ${l}`);
      { // The cards (whatsnew.js): words in five languages and a drawing for every id used in a table.
        const src = fs.readFileSync(path.join(UI, "whatsnew.js"), "utf8"), words = vm.runInNewContext("(" + /const WN_CARDS = (\{[\s\S]*?\n\});/.exec(src)[1] + ")"), art = src.slice(src.indexOf("const WN_ART"));
        const ids = [...fs.readFileSync(path.join(UI, "help-tour.js"), "utf8").matchAll(/cards: (\[[^\]]*\])/g)].flatMap(m => JSON.parse(m[1]));
        for (const id of ids) q.check(words[id] && ["en", "he", "uk", "ar", "ru"].every(l => (words[id][l] || []).length === 2) && new RegExp("\\n    " + id + ": c =>").test(art), `card ${id}: five languages and a drawing`);
      }
      { // The workflow names a beta after the newest BETA_NEW entry: its pattern must find that entry.
        const yml = fs.readFileSync(path.resolve(__dirname, "../../.github/workflows/android-app.yml"), "utf8"), re = /BETA=\$\(grep -hoE '([^']+)'/.exec(yml)[1];
        const src = fs.readFileSync(path.join(UI, "help-tour.js"), "utf8"), nums = r => [...src.matchAll(r)].map(m => +/\d+/.exec(m[0])[0]);
        const found = Math.max(...nums(new RegExp(re, "g"))), top = Math.max(...nums(/\{ beta: \d+/g));
        q.check(found === top, `the workflow would name the next beta ${found}, newest entry is ${top}`);
      }
      const builds = W.map(e => e.build); q.check(builds.every((b, i) => i === 0 || b < builds[i - 1]), "What's new is newest first, no duplicates");
      const n = (F.en || []).length;
      for (const l of ["he", "uk", "ar", "ru"]) q.check((F[l] || []).length === n, `FAQ ${l} has ${n} questions`, "fail", (F[l] || []).length);
    } },

  { id: "S-04", area: "History", layer: "static", safety: "read-only", since: 28, title: "Muscle map range words exist in every language",
    expect: ["musclepanel.js has muscles, rLast, r30, autoLast, lastSub, d30Sub, noPlansRange, notRange in en, he, ru, uk, ar"],
    run(q) {
      const src = fs.readFileSync(MP_SRC, "utf8");
      for (const k of ["muscles", "rLast", "r30", "autoLast", "lastSub", "d30Sub", "noPlansRange", "notRange"]) {
        const n = (src.match(new RegExp("\\b" + k + ": \"", "g")) || []).length;
        q.check(n === 5, `${k}: ${n} of 5 languages`);
      }
    } },

  { id: "S-05", area: "Invite", layer: "static", safety: "read-only", since: 29, title: "Invite link round-trips and its words exist in every language",
    expect: ["invite.js encodes and decodes a lesson + weekly invite unchanged", "a damaged link is refused", "every key of invite-i18n.js exists in en, he, ru, uk, ar", "docs/join has identical copies of invite.js and invite-i18n.js"],
    run(q) {
      const EXT = path.join(__dirname, "../../boost-autobook");
      const I = require(path.join(EXT, "invite.js")), W = require(path.join(EXT, "invite-i18n.js"));
      const p = { v: 1, s: { c: "256826", g: "6284d298e4b18", n: "Training Harmony" }, l: [["2026-12-11", "11:00", 16130, "FUNCTIONAL", 1]], w: [[5, "11:00", 16130, "FUNCTIONAL"]], f: "Dana", h: "he", x: "2026-12-11" };
      const d = I.decode("text " + I.encode(p) + " more");
      q.check(d.ok && JSON.stringify(d.p) === JSON.stringify(I.clean(p)), "round trip");
      q.check(!I.decode("#v1.eyJ2IjoyfQ").ok, "wrong version refused");
      const src = fs.readFileSync(path.join(EXT, "invite-i18n.js"), "utf8");
      const keys = [...src.split("\n    he: {")[0].matchAll(/\b([a-zA-Z_]+): "/g)].map(m => m[1]);
      for (const L of ["he", "ru", "uk", "ar"]) { const t = W.words(L); const miss = keys.filter(k => t(k) === W.words("en")(k) && !/^(wa|lpWeekly)$/.test(k)); q.check(miss.length === 0, `${L}: untranslated ${miss.join(", ") || "none"}`); }
      for (const f of ["invite.js", "invite-i18n.js"]) q.check(fs.readFileSync(path.join(EXT, f), "utf8") === fs.readFileSync(path.join(__dirname, "../../docs/join", f), "utf8"), `docs/join/${f} matches`);
    } },

  { id: "S-06", area: "Static", layer: "static", safety: "read-only", since: 32, title: "Every screen is locked to portrait",
    expect: ["Every <activity> in AndroidManifest.xml has android:screenOrientation=\"portrait\""],
    run(q) {
      const xml = fs.readFileSync(path.resolve(__dirname, "../app/src/main/AndroidManifest.xml"), "utf8");
      const acts = xml.match(/<activity\b[^>]*>/g) || [];
      q.check(acts.length >= 2, `${acts.length} activities found`);
      for (const a of acts) q.check(/android:screenOrientation="portrait"/.test(a), "portrait: " + ((/android:name="([^"]+)"/.exec(a) || [])[1] || "?"));
    } },

  { id: "S-07", area: "Sign-in", layer: "static", safety: "read-only", since: 33, title: "SMS code autofill asks per message, never for SMS access",
    expect: ["No READ_SMS / RECEIVE_SMS in AndroidManifest.xml", "Sign-in starts SMS User Consent (Play services) and fills the code",
      "The code pattern skips phone numbers and dates", "The \"code copied\" note exists in every language"],
    run(q) {
      const root = path.resolve(__dirname, "..");
      const xml = fs.readFileSync(path.join(root, "app/src/main/AndroidManifest.xml"), "utf8");
      q.check(!/READ_SMS|RECEIVE_SMS/.test(xml), "no SMS permission in the manifest");
      q.check(/play-services-auth-api-phone/.test(fs.readFileSync(path.join(root, "app/build.gradle.kts"), "utf8")), "Play services SMS library is a dependency");
      const kt = fs.readFileSync(path.join(root, "app/src/main/java/app/autobook/LoginActivity.kt"), "utf8");
      q.check(/startSmsUserConsent\(/.test(kt) && /SmsCode\.fillJs\(/.test(kt), "LoginActivity listens and fills");
      const code = fs.readFileSync(path.join(root, "app/src/main/java/app/autobook/SmsCode.kt"), "utf8");
      const pats = [...code.matchAll(/Regex\("((?:[^"\\]|\\.)*)"\)/g)].map(m => new RegExp(m[1].replace(/\\\\/g, "\\")));
      const pick = m => { for (const r of pats) { const x = r.exec(m); if (x) return x[0]; } return null; };
      q.check(pats.length === 2, `${pats.length} code patterns`);
      for (const [m, want] of [["קוד האימות שלך: 4829", "4829"], ["Your code is 482913. Call +972501234567", "482913"],
        ["12.12.2026 code 7781", "7781"], ["053-1234567, code 99887", "99887"]]) q.check(pick(m) === want, `${JSON.stringify(m)} → ${pick(m)}`);
      const i18n = fs.readFileSync(path.join(root, "../boost-autobook/ui/i18n.js"), "utf8");
      q.check((i18n.match(/si_smsCopied: "[^"]*\{code\}/g) || []).length === 5, "si_smsCopied in 5 languages with {code}");
      const eng = fs.readFileSync(path.join(root, "app/src/main/assets/engine/phone-engine.js"), "utf8");
      const ekt = fs.readFileSync(path.join(root, "app/src/main/java/app/autobook/Engine.kt"), "utf8");
      q.check(/H\.signOut[\s\S]{0,600}cookiesClearBoostApp\(/.test(eng) && /fun cookiesClearBoostApp\(/.test(ekt), "Sign out also ends the BoostApp session (since 36)");
    } },

  // ======================================================== DEVICE: preflight
  { id: "D-00", area: "Preflight", layer: "device", safety: "read-only", title: "App installed, signed in, phone set up",
    steps: ["Open Auto-Book"], expect: ["Main screen, My lessons", "Header says Signed in, no Signed out banner", "Notifications, exact alarms and battery are allowed"],
    async run(q) {
      const v = q.A.appVersion(); q.ctxInfo.build = v.build;
      q.check(v.build > 0, `installed: build ${v.build} (${v.version}), updated ${v.updated}`);
      await q.home(); q.shot("agenda-start");
      // The top bar (build 35) shows "Up to date · n min ago" when signed in, "Signed out" when not.
      q.check(!q.has({ text: new RegExp(q.t("signedOut")) }), "header doesn't say " + q.t("signedOut"));
      q.check(!q.has({ text: q.t("so_title") }), "no Signed out banner");
      const p = q.A.permissions();
      q.check(p.notifications, "notifications allowed");
      q.check(/allow/.test(p.exactAlarm) || p.exactAlarm === "", "exact alarms allowed", "fail", p.exactAlarm);
      q.warn(p.batteryUnrestricted, "battery: unrestricted (Doze allow-list)");
    } },

  // ======================================================== DEVICE: My lessons
  { id: "D-10", area: "My lessons", layer: "device", safety: "read-only", since: 12, title: "Agenda cards, option B",
    steps: ["My lessons › Agenda"], expect: ["Header: name with one status line under it (Up to date · … / Checked … · Refresh / Signed out), Auto-book switch", "Agenda | Month, Weekly n button, Share, Add lesson",
      "No separate Checked/Refresh row (top bar option B, build 31)", "An empty today is one line: Today · date · No lessons", "Weekly cards: Every <day> <time> line; one-time cards: no repeat line", "Each card: time CLASS, a status pill, Participants n/m, Lesson info, ⋯", "No lesson that already ended"],
    async run(q) {
      await q.home();
      { const b = q.top({ text: q.t("agenda"), clickable: true }); if (b) await q.A.tap(b, 1200); await q.dump(); }
      q.check(q.has({ id: "autoSw" }), "Auto-book switch in the header");
      q.check(q.has({ id: "slotsBtn" }), "Weekly n button");
      q.check(q.has({ id: "inviteBtn" }), "Share button");
      q.check(q.has({ id: "fab" }), "Add lesson button");
      const hint = q.first({ id: "refreshBtn" });
      q.check(hint, "header status line (tap = refresh)", "fail");
      const hs = hint && ([hint.text, hint.desc].filter(Boolean).join(" ") || q.all({ cls: "TextView" }).filter(n => n.y1 >= hint.y1 - 5 && n.y2 <= hint.y2 + 5).map(n => n.text).join(" "));
      if (hint) q.warn(q.tre("hdrOk").test(hs), "status says Up to date (checked in the last 2 h)", hs);
      q.check(!q.has({ text: q.tre("agendaChecked") }), "no separate \"Checked …\" row", "fail");
      q.check(!/\bundefined\b|\bNaN\b|\{\w+\}/.test(q.text()), "no undefined, NaN or {placeholder} on screen (banners included)", "fail", (q.text().match(/.*(undefined|NaN|\{\w+\}).*/) || [""])[0]);
      const list = await collectAgenda(q); q.ctxInfo.cards = list;
      q.note(list.length + " cards: " + list.map(c => `${c.dm} ${c.time} ${c.cls} [${c.state}]`).join("; "));
      for (const c of list) q.check(c.state, `${c.dm} ${c.time} ${c.cls}: has a known status pill`, "fail", c.text);
      for (const c of list) if (c.date) q.check(studioMs(c.date, c.time) + 3600e3 > now(), `${c.dm} ${c.time} ${c.cls}: not over yet`, "fail", "ended lessons leave the Agenda");
      q.shot("agenda");
      await q.dump();
      const ppl = q.all((n) => n.cls === "Button" && n.w > 0 && (n.desc.startsWith(q.t("participants")) || n.text.startsWith(q.t("participants"))));
      for (const p of ppl) {
        const m = /(\d+)\/(\d+)$/.exec(p.desc || p.text);
        if (m) q.warn(+m[1] <= +m[2], `Participants ${m[0]}: registered within capacity`, p.desc);
      }
      // Cards whose button row is fully above the tab bar (a card cut off at the bottom doesn't count).
      const shown = cards(q).filter(c => c.node.h > 0 && c.node.y2 > 0 && c.node.y2 + 160 < q.navTop()).length;
      q.check(q.all({ text: q.t("lessonInfo"), cls: "Button" }).length >= shown, "every card on screen has Lesson info", "fail", shown);
      q.check(q.all({ desc: q.t("moreActions") }).length >= shown, "every card on screen has ⋯", "fail", shown);
      q.check(ppl.length >= shown, "every card on screen has Participants", "fail", ppl.length + " of " + shown);
    } },
  { id: "D-11", area: "Booking alarm", layer: "device", safety: "read-only", since: 17, title: "The next \"Will book\" lesson of every slot has its exact alarm",
    steps: ["My lessons › Agenda", "adb shell dumpsys alarm"], expect: ["For each slot (class, weekday, time), its first Will book card has an exact SnipeReceiver alarm 20 s before the open time on the card",
      "Later dates of a slot get theirs after the earlier lesson (the hourly sync re-arms)", "No alarm without a Will book lesson (warning)", "Auto-book off: no booking alarms at all"],
    async run(q) {
      const list = q.ctxInfo.cards || (await q.home(), await collectAgenda(q));
      const alarms = q.A.snipeAlarms();
      q.note("booking alarms: " + (alarms.map(a => new Date(a).toLocaleString("en-GB", { timeZone: TZ })).join(", ") || "none"));
      await q.home(); const autoOff = q.has({ text: q.tre("autoOffBanner") });
      if (autoOff) { q.note("Auto-book is off on this phone"); q.check(!alarms.length, "no booking alarm while Auto-book is off", "fail", alarms.map(x => new Date(x).toISOString()).join(", "));
        const rem = q.A.reminderAlarms ? q.A.reminderAlarms() : []; if (rem.length) q.note("lesson reminders (5 min before, not bookings): " + rem.map(a => new Date(a).toLocaleString("en-GB", { timeZone: TZ })).join(", ")); return; }
      const firstOfSlot = new Map();
      for (const c of list) { const k = c.cls + "|" + new Date(c.date + "T12:00:00Z").getUTCDay() + "|" + c.time; if (!firstOfSlot.has(k)) firstOfSlot.set(k, c); }
      const matched = new Set();
      for (const c of list.filter(x => x.state === "will")) {
        const open = willOpenAt(q, c);
        if (!q.check(open, `${c.dm} ${c.time} ${c.cls}: card shows when registration opens`, "fail", c.text)) continue;
        const a = alarms.find(x => Math.abs(open - x - 20e3) < 60e3);
        if (a) matched.add(a);
        const when = new Date(open - 20e3).toLocaleString("en-GB", { timeZone: TZ });
        const first = [...firstOfSlot.values()].includes(c);
        if (first) q.check(a, `${c.dm} ${c.time} ${c.cls}: alarm at ${when}`, "fail", "alarms: " + alarms.map(x => new Date(x).toISOString()).join(", "));
        else q.note(`${c.dm} ${c.time} ${c.cls}: ${a ? "already armed" : "armed once the slot's earlier lesson is over"} (opens ${when.slice(0, 17)})`);
      }
      const stray = alarms.filter(a => !matched.has(a) && a < now() + 14 * 864e5);
      q.warn(!stray.length, "no booking alarm without a Will book lesson", stray.map(x => new Date(x).toISOString()).join(", "));
    } },
  { id: "D-12", area: "My lessons", layer: "device", safety: "read-only", since: 12, title: "Lesson info with muscle map",
    steps: ["Tap Lesson info on the first card"], expect: ["Sheet: time + class, status, date · teacher", "\"Muscles & lesson plan\" with front and back figure and part chips, or \"Lesson plan\" with a note",
      "Never \"Couldn't load this\" while online", "Back closes the sheet"],
    async run(q) {
      await q.home();
      await q.tap({ text: q.t("lessonInfo"), cls: "Button" }, { firstMatch: true, settle: 3500 });
      await q.waitFor({ text: new RegExp("^(" + q.t("musclesAndPlan") + "|" + q.t("lessonPlan") + ")$", "i") }, 12000);
      q.shot("lesson-info");
      const txt = q.text();
      q.check(new RegExp(q.t("musclesAndPlan") + "|" + q.t("lessonPlan"), "i").test(txt), "plan section shown");
      q.check(!txt.includes(q.t("couldNotLoad")), "plan loaded (no \"Couldn't load\")");
      if (new RegExp(q.t("musclesAndPlan"), "i").test(txt)) {
        q.check(q.has({ desc: /front view/i }) && q.has({ desc: /back view/i }), "muscle map: front and back figure (Classic)", "warn");
        q.note("parts: " + q.all({ cls: "Button", text: /^[A-Z] · |^Whole lesson$/ }).map(n => n.text).join(", "));
      } else q.note("no muscles parsed for this lesson's plan");
      await q.back(); q.check(!q.overlay(), "Back closes Lesson info");
    } },
  { id: "D-13", area: "My lessons", layer: "device", safety: "read-only", since: 12, title: "The ⋯ sheet offers the right actions (not tapped)",
    steps: ["Tap ⋯ on one card of each status", "Read the actions, tap none", "Back"], expect: ["Booked: Cancel booking (or Cancel on BoostApp)", "Will book: Skip this date, Weekly slots", "On BoostApp: Make it weekly, Cancel …", "Open: Book now"],
    async run(q) {
      await q.home();
      const want = { booked: [["cancelLesson", "cancelOnSite"]], will: ["skipDate", "weeklySlots"], onboost: ["makeWeekly", ["cancelLesson", "cancelOnSite"]], open: ["bookNow"],
        manual: ["skipDate"], paused: ["resumeSlot"], skipped: ["unskip"], moved: ["moveRule"], full: ["weeklySlots"], waiting: ["weeklySlots"] };
      const list = q.ctxInfo.cards || await collectAgenda(q);
      const one = [...new Map(list.map(c => [c.state, c])).values()];
      for (const c0 of one) {
        const c = await cardOnScreen(q, c0.text);
        if (!q.check(c, `${c0.dm} ${c0.time} ${c0.cls}: card found`, "warn")) continue;
        const more = cardButton(q, c, "more");
        await q.A.tap(more, 1600); await q.dump();
        const acts = q.all({ cls: "Button" }).filter(b => b.y1 > 300).map(b => b.text).filter(Boolean);
        const tail = acts.slice(-5).join(" | ");
        q.note(`${c0.time} ${c0.cls} [${c0.state}] ⋯: ${tail}`);
        for (const k of (want[c0.state] || [])) {
          const keys = Array.isArray(k) ? k : [k];
          q.check(keys.some(kk => acts.some(a => a.startsWith(q.t(kk).replace(/\{.*$/, "").trim()))), `[${c0.state}] offers ${keys.map(kk => q.t(kk)).join(" or ")}`, "fail", tail);
        }
        q.shot("more-" + c0.state);
        await q.back();
      }
      await q.home();
    } },
  { id: "D-14", area: "My lessons", layer: "device", safety: "read-only", since: 12, title: "Participants",
    steps: ["Tap Participants on the next lesson"], expect: ["\"r/m registered\", a meter, names or \"The studio doesn't share names\"", "Back"],
    async run(q) {
      await q.home();
      const list = q.ctxInfo.cards || await collectAgenda(q);
      const c = list[0] && await cardOnScreen(q, list[0].text);
      if (!q.check(c, "next lesson's card on screen")) return;
      await q.A.tap(cardButton(q, c, "ppl"), 2500);
      const reg = await q.waitFor({ text: q.tre("registeredN") }, 12000);
      q.shot("participants");
      q.check(reg, "shows \"r/m registered\"", "fail", q.text().split("\n").slice(-6).join(" | "));
      if (reg) { const m = /(\d+)\/(\d+)/.exec(reg.text); q.warn(m && +m[1] <= +m[2], `${reg.text}: within capacity`, reg.text); }
      q.check(!q.text().includes(q.t("couldNotLoad")), "list loaded");
      await q.home();
    } },
  { id: "D-17", area: "My lessons", layer: "device", safety: "read-only", since: 12, fixedIn: 22, title: "Participants of a lesson the studio hasn't published yet",
    steps: ["Tap Participants on the last Will book card (usually not published yet)"], expect: ["Published: \"r/m registered\"", "Not published: \"The list appears once the studio publishes this lesson.\", never \"Check your connection\""],
    async run(q) {
      await q.home();
      const list = q.ctxInfo.cards || await collectAgenda(q);
      const w = list.filter(c => c.state === "will").pop();
      if (!w) return q.note("no Will book card");
      const c = await cardOnScreen(q, w.text);
      if (!q.check(c, `${w.dm} ${w.time} ${w.cls} on screen`)) return;
      await q.A.tap(cardButton(q, c, "ppl"), 3000); await q.dump(); q.shot("participants-unpublished");
      const txt = q.text();
      q.note(`${w.dm} ${w.time} ${w.cls}: ` + (q.first({ text: q.tre("registeredN") }) ? "published" : "not published"));
      q.check(!txt.includes(q.t("couldNotLoad")), "no \"Couldn't load … check your connection\" for a lesson that isn't up yet", "fail", txt.split("\n").slice(-3).join(" | "));
      await q.home();
    } },
  { id: "D-15", area: "My lessons", layer: "device", safety: "read-only", since: 2, fixedIn: 22, title: "Month view",
    steps: ["Month", "Next month, previous month", "Tap the day of the next lesson", "Studio schedule (read only)", "Back to Agenda"],
    expect: ["Month title and 7 weekday heads", "Today is selected and listed under the grid", "The day list shows that day's lesson", "Studio schedule sheet lists the studio's classes; classes at the same hour sit under an hour header, same-kind ones folded into one row (build 55)"],
    async run(q) {
      await q.home();
      await q.scrollDown(700); await q.scrollDown(700);          // Agenda scrolled down first
      await q.tap({ text: q.t("month"), clickable: true }, { anywhere: true, settle: 2000 });
      await q.waitFor({ desc: q.t("nextMonth") }, 8000);
      const title = q.first({ cls: "TextView", text: /^\S+ \d{4}$/ });
      q.check(title, "month title", "fail"); q.shot("month");
      q.check(title && q.inView(title), "Month opens at its top (title and arrows in view), not at the Agenda's scroll", "fail", title && "title at y " + title.cy + ", scroll area starts at " + q.topLimit());
      await q.toTop();
      q.check(q.all({ cls: "TextView", text: /^\S{2,4}$/ }).length >= 7, "7 weekday heads", "warn");
      const cells = q.all({ cls: "Button", desc: /\d{1,2}\/\d{1,2}$/ });
      q.check(cells.length >= 28 && cells.length <= 42, `day grid: ${cells.length} cells`);
      q.check(q.has({ text: new RegExp("^" + q.t("today").toUpperCase() + " · ") }) || q.has({ text: new RegExp(q.t("today") + " · ", "i") }), "today is selected and listed");
      await q.tap({ desc: q.t("nextMonth") }, { settle: 1800 });
      const t2 = q.first({ cls: "TextView", text: /^\S+ \d{4}$/ }); q.check(t2 && title && t2.text !== title.text, "Next month moves on", "fail", t2 && t2.text);
      await q.tap({ desc: q.t("prevMonth") }, { settle: 1800 });
      const t3 = q.first({ cls: "TextView", text: /^\S+ \d{4}$/ }); q.check(t3 && title && t3.text === title.text, "Previous month comes back");
      const next = (q.ctxInfo.cards || [])[0];
      if (next && next.dm) {
        const cell = q.top({ cls: "Button", desc: new RegExp(" " + next.dm.replace("/", "\\/") + "$") });
        if (cell) {
          await q.A.tap(cell, 1500); await q.dump(); q.shot("month-day");
          q.check(q.has({ cls: "Button", text: new RegExp("^" + next.time + " ") }), `${next.dm}: day list shows ${next.time} ${next.cls}`, "fail", q.text().split("\n").slice(-8).join(" | "));
        }
      }
      await q.toTop();
      await q.tap({ text: q.t("daySchedule"), cls: "Button" }, { settle: 3500 });
      q.shot("studio-schedule");
      q.check(q.overlay(), "Studio schedule sheet opens");
      q.check(!q.text().includes(q.t("couldNotLoad")), "studio's classes loaded");
      // Build 55: classes at the same hour sit under an hour header, same-kind ones folded into one row.
      const rx = (k) => new RegExp(q.t(k).replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[nrc]\}/g, "\\d+"));
      if (rx("atOnce").test(q.text())) q.check(rx("grpSum").test(q.text()) || rx("grpN").test(q.text()), "same-hour classes grouped under an hour header", "warn", q.text().split("\n").slice(0, 8).join(" | "));
      await q.back();
      await q.tap({ text: q.t("agenda"), clickable: true }, { anywhere: true });
    } },
  { id: "D-16", area: "My lessons", layer: "device", safety: "read-only", title: "Weekly slots and Add lesson sheets (nothing tapped inside)",
    steps: ["Weekly slots (n)", "Back", "Add lesson", "Back"], expect: ["Weekly slots lists n slots with the registration-window line", "Add lesson lists the studio's timetable", "Lessons already open for registration show a count chip (r/max) and Book now; later ones say \"opens <day> <time>\" (build 34)"],
    async run(q) {
      await q.home();
      const btn = q.first({ id: "slotsBtn" }); const n = +((/(\d+)/.exec(btn ? btn.text : "") || [])[1] || -1);
      await q.tap({ id: "slotsBtn" }, { anywhere: true, settle: 1800 }); q.shot("weekly-slots");
      q.check(q.overlay(), "Weekly slots sheet opens");
      q.note(`Weekly slots (${n}); sheet: ` + q.text().split(q.t("tab_settings")).pop().replace(/\n/g, " | ").slice(0, 300));
      await q.back();
      await q.tap({ id: "fab" }, { anywhere: true, settle: 3500 }); q.shot("add-lesson");
      q.check(q.overlay(), "Add lesson sheet opens");
      q.check(!q.text().includes(q.t("noSchedule")), "the studio's timetable is there", "warn");
      q.check(/\b\d+\/\d+\b/.test(q.text()), "open lessons show a count chip (build 34)", "warn");
      await q.home();
    } },

  // ======================================================== DEVICE: Subscription
  { id: "D-20", area: "Subscription", layer: "device", safety: "read-only", since: 27, title: "Subscription page adds up (lesson ladder)",
    steps: ["Subscription", "Scroll to the end (Skip buttons not tapped)"], expect: ["Plan name, Valid until", "\"n of m left\", one numbered square per lesson, key Done / Booked / Planned",
      "Groups Used, Planned · Auto-Book (and Not covered when the plan runs out)", "Done + Booked = m − n; Planned count = rows with Skip", "Row numbers go up one by one", "Updated … ago"],
    async run(q) {
      await q.home(); await q.tab("tab_sub"); await q.toTop(); await q.dump(); q.shot("subscription");
      if (q.has({ text: q.t("noSubscription") })) return q.note("no subscription on this account");
      const left = q.first({ text: q.tre("ofLeft") }), big = left && q.all({ cls: "TextView", text: /^\d+$/ }).find(n => Math.abs(n.cy - left.cy) < 60 && n.x2 <= left.x1 + 10);
      const m = left && +((/(\d+)/.exec(left.text) || [])[1]), rem = big && +big.text;
      q.check(left && big, `balance: ${rem} ${left ? left.text : "?"}`);
      const num = (k) => { const n = q.first({ text: q.tre(k, true) }); return n ? +/(\d+)/.exec(n.text)[1] : null; };
      const D = num("lgAtt"), B = num("lgBooked"), P = num("lgPlanned");
      if (left && big && D != null && B != null) q.check(D + B === m - rem, `Done ${D} + Booked ${B} = ${m} − ${rem}`);
      // Rows: a date line, its number on the same row, and Skip on planned rows.
      let rowsPlanned = 0; const seen = new Set(), nums = [];
      for (let i = 0; i < 6; i++) {
        await q.dump();
        q.all({ cls: "TextView", text: /^\S+ \d{1,2}\/\d{1,2} · \d{1,2}:\d{2}$/ }).forEach(r => {
          const same = q.all({}).filter(s => s !== r && Math.abs(s.cy - r.cy) < 30);
          const n = same.find(s => /^\d+$/.test(s.text || ""));
          // The same lesson can sit in two rows (e.g. Booked and Planned): tell rows apart by their number too.
          const k = r.text + "#" + (n ? n.text : ""); if (seen.has(k)) return; seen.add(k);
          if (n) nums.push(+n.text);
          if (same.some(s => s.text === q.t("skip"))) rowsPlanned++;
        });
        if (q.has({ text: q.tre("syncedAgo") })) break;
        await q.scrollDown(700);
      }
      if (P != null) q.check(P === rowsPlanned, `Planned ${P} = ${rowsPlanned} rows with Skip`, "fail");
      { const dates = [...seen].map(k => k.split("#")[0]); const dup = dates.filter((d, i) => dates.indexOf(d) !== i);
        q.check(!dup.length, "no lesson counted twice (Booked and Planned)", "fail", dup.join(", ")); }
      q.check(nums.every((n, i) => i === 0 || n === nums[i - 1] + 1), `row numbers in order: ${nums.join(", ")}`);
      q.check(q.has({ text: q.tre("syncedAgo") }), "\"Updated … ago\" line");
    } },

  // ======================================================== DEVICE: History
  { id: "D-30", area: "History", layer: "device", safety: "read-only", since: 17, title: "History › Health (new layout)",
    steps: ["History", "Health is selected", "Scroll to the end and back", "⋯ menu: read it, tap nothing"], expect: ["Lesson rows: date · time, class · coach, muscles or \"no plan\", ♥ avg · ▲ top · 🔥 zone",
      "The page scrolls to the end (the frame isn't cut off)", "⋯ menu: Share image, Export CSV, Refresh, Resync all history"],
    async run(q) {
      await q.home(); await q.tab("tab_history");
      await q.scrollUp(700, 10); await q.dump();
      q.shot("history-health");
      q.check(q.has({ id: "historyFrame" }), "Health frame is there");
      const rowRe = /^\S{2,4} \d{1,2}\.\d{1,2} \d{1,2}:\d{2} /;
      const rows = new Map(); let pages = 0, lastKey = null;
      for (let i = 0; i < 40; i++) {
        q.all({ cls: "Button", text: rowRe }).forEach(r => rows.set(r.text.slice(0, 16), r.text));
        const key = q.nodes.filter(n => n.h > 0 && (n.text || n.desc)).map(n => (n.text || n.desc).slice(0, 12) + n.y1).join("|");
        if (key === lastKey) break; lastKey = key; pages++;
        await q.scrollDown(500); await q.dump();
      }
      q.shot("history-health-end");
      const all = [...rows.values()], hr = all.filter(r => /♥/.test(r));
      q.check(all.length > 0, `${all.length} lesson rows over ${pages} screens`, "fail", q.text().slice(0, 300));
      q.note(`${hr.length} of ${all.length} rows with heart rate`);
      if (hr.length) q.check(hr.every(r => /♥ \d+ .*▲ \d+/.test(r)), "heart rate as ♥ avg · ▲ top", "warn", hr.find(r => !/♥ \d+ .*▲ \d+/.test(r)));
      q.check(pages > 2, "the list scrolls to its end");
      await q.scrollUp(700, 25);
      await q.tap({ id: "hxMore" }, { anywhere: true }); q.shot("history-menu");
      const items = q.nodes.filter(n => n.h > 0 && n.y1 > 250 && n.y2 < 1300 && n.x1 > 400 && n.text && n.id !== "hxMore" && !/^(⋯|Stats|Health)$/.test(n.text)).map(n => n.text);
      q.note("menu: " + items.join(", "));
      q.check(items.length >= 3, "⋯ menu opens with its items", "warn");
      await q.A.back(800); await q.dump();
    } },
  { id: "D-31", area: "History", layer: "device", safety: "read-only", title: "History › Stats and the month story",
    steps: ["History › Stats", "Tap the month story card", "Back", "Back to Health"], expect: ["Stats: story card, period buttons and tiles for the period", "Story opens and Back closes it"],
    async run(q) {
      await q.home(); await q.tab("tab_history");
      await q.toTop();
      await q.tap({ text: q.t("h_stats") }, { settle: 1800 }); q.shot("history-stats");
      q.check(q.has({ id: "hxStory" }), "Stats view shows the story card");
      if (q.has({ id: "hxStory" })) {
        await q.tap({ id: "hxStory" }, { settle: 3000 }); q.shot("story");
        await q.back(); q.check(q.has({ id: "hxStory" }) || q.has({ text: q.t("h_stats") }), "Back closes the story");
      }
      await q.scrollUp(700, 10);
      await q.tap({ text: q.t("h_health") }, { settle: 1500 });
    } },

  { id: "D-32", area: "History", layer: "device", safety: "read-only", since: 28, title: "History › Health muscle range chips",
    steps: ["History › Health", "Read the chips under Muscles", "Tap Last week, then Last 30 days, then This week"],
    expect: ["Three chips: This week, Last week, Last 30 days; one is selected",
      "Before the week's first lesson with a plan it opens on Last week with \"Nothing yet this week, so last week is shown.\"",
      "Last week: day chips Sun–Sat of last week, done only; key shows Done only", "Last 30 days: one line \"n lessons · date – date\" instead of day chips",
      "Tapping a chip doesn't jump the page or reload the list"],
    async run(q) {
      await q.home(); await q.tab("tab_history");
      await q.toTop();
      await q.tap({ text: q.t("h_health") }, { settle: 1500 });
      const thisRe = mpRe("week"), lastRe = mpRe("rLast"), d30Re = mpRe("r30");
      await q.dump();
      q.check(q.has({ text: thisRe }) && q.has({ text: lastRe }) && q.has({ text: d30Re }), "three range chips");
      const auto = q.has({ text: mpRe("autoLast") });
      q.note(auto ? "opened on Last week (this week has no plans yet)" : "opened on This week");
      q.shot("health-range-start");
      await q.tap({ text: lastRe }, { settle: 900 }); q.shot("health-range-last");
      q.check(q.has({ text: lastRe }), "still on Health after Last week");
      await q.tap({ text: d30Re }, { settle: 900 }); q.shot("health-range-30");
      q.check(q.has({ text: /\d+ .*·.* – / }) || q.has({ text: mpRe("noPlansRange") }), "Last 30 days: summary line (or no plans)", "warn");
      await q.tap({ text: thisRe }, { settle: 900 });
    } },

  // ======================================================== DEVICE: Settings
  { id: "D-40", area: "Settings", layer: "device", safety: "read-only", title: "Settings rows and state",
    steps: ["Settings", "Scroll to the end"], expect: ["Account: name, Signed in, Sign out (not tapped)", "Phone setup matches Android's permissions",
      "Fitbit line is not stuck on Loading", "Language, Theme, Import, Export, Reload history, What's new, Q&A, Report, Tour, Privacy", "Footer build = installed build"],
    async run(q) {
      await q.home(); await q.tab("tab_settings"); await q.A.sleep(2500); await q.scrollUp(700, 8); await q.dump(); q.shot("settings");
      q.check(q.has({ id: "soBtn2" }) || q.has({ id: "siBtn" }), "account row with Sign out / Sign in (not tapped)");
      const setup = q.first({ id: "setupRow" }); const p = q.A.permissions();
      const allOk = p.notifications && /allow/.test(p.exactAlarm) && p.batteryUnrestricted;
      q.check(setup && (setup.text.includes(q.t("su_alls")) === !!allOk), "Phone setup line matches Android", "fail", setup && setup.text);
      const fb = q.first({ id: "fbRow" }); q.check(fb && !fb.text.includes(q.t("loading")), "Fitbit line loaded", "fail", fb && fb.text);
      q.ctxInfo.fitbit = fb && fb.text;
      const ids = new Set(); let foot = null;
      for (let i = 0; i < 6; i++) {
        q.nodes.forEach(n => n.id && ids.add(n.id));
        foot = foot || q.first({ text: new RegExp("^Auto-Book\\s+" + q.t("buildN").replace("{n}", "(\\d+)")) });
        await q.scrollDown(700); await q.dump();
      }
      q.shot("settings-end");
      for (const id of ["autoRow", "setupRow", "fbRow", "langRow", "themeRow", "impRow", "expRow", "reloadHist", "newRow", "faqRow", "reportRow", "tourRow"]) q.check(ids.has(id), "row #" + id);
      q.check(q.has({ text: q.t("privacy") }), "Privacy row");
      const fbuild = foot && +new RegExp(q.t("buildN").replace("{n}", "(\\d+)")).exec(foot.text)[1];
      q.check(fbuild === q.ctxInfo.build, `footer says build ${fbuild}, installed ${q.ctxInfo.build}`);
    } },
  { id: "D-41", area: "Update", layer: "device", safety: "read-only", since: 10, title: "Update banner follows the GitHub pre-release",
    steps: ["Read the pre-release \"android-app\" on GitHub", "Settings"], expect: ["Newer build out: \"Build N is ready\" + Install (not tapped)", "Same build: no banner"],
    async run(q) {
      let latest = null;
      try { const r = await fetch("https://api.github.com/repos/Philusha1983/boostapp/releases/tags/android-app", { headers: { Accept: "application/vnd.github+json" } });
        const j = await r.json(); latest = +((/build (\d+)/i.exec(j.name || "") || /build (\d+)/i.exec(j.body || "") || [])[1] || 0); } catch (e) {}
      if (!q.check(latest, "read the latest build from GitHub", "warn")) return;
      q.note(`GitHub: build ${latest}; installed: build ${q.ctxInfo.build}`);
      await q.home(); await q.tab("tab_settings"); await q.A.sleep(2000); await q.dump();
      await q.scrollUp(700, 8); await q.dump(); q.shot("settings-top");
      const banner = q.first({ text: q.tre("updT") });
      if (latest > q.ctxInfo.build) {
        const shown = banner && +((/(\d+)/.exec(banner.text) || [])[1]);
        q.check(shown > q.ctxInfo.build, `banner offers a newer build (${banner ? banner.text : "none"})`, "fail");
        if (shown) q.warn(shown === latest, `banner shows the latest build ${latest} (the app re-checks every 10 min)`, banner.text);
        q.check(q.has({ id: "updBtn" }), "Install button (not tapped)");
        q.ctxInfo.updateWaiting = latest;
      } else q.check(!banner, "no update banner (up to date)", "fail", banner && banner.text);
    } },
  { id: "D-42", area: "Settings", layer: "device", safety: "read-only", since: 10, title: "Fitbit Air & health screen (nothing tapped)",
    steps: ["Settings › Fitbit Air & health"], expect: ["Connected: Sync now, Disconnect (neither tapped), then Sync after each lesson, Lesson length, Sync from", "Not connected: Client ID, Client secret and Connect (not tapped)",
      "Age with \"Max heart rate from your workouts: n\" once fitted", "Body figure and Muscle map selects", "Back"],
    async run(q) {
      await q.home(); await q.tab("tab_settings");
      await q.tap({ id: "fbRow" }, { settle: 2500 }); await q.A.sleep(1500); await q.dump(); q.shot("fitbit");
      const connected = q.has({ id: "fbOff" });
      q.note(connected ? "Fitbit connected" : "Fitbit not connected");
      if (connected) { q.check(q.has({ id: "fbSync" }), "Sync now present (not tapped)"); }
      if (connected) q.check(q.has({ id: "fbAuto" }) && q.has({ id: "fbDur" }) && q.has({ id: "fbSince" }), "auto-sync, lesson length, sync-from fields");
      else q.check(q.has({ id: "fbId" }) && q.has({ id: "fbConn" }), "Connect form: Client ID and Connect (not tapped)");
      const age = q.first({ id: "hrAge" }); q.check(age, "Age field", "fail");
      q.note("age: " + (age ? age.text || "(empty)" : "-") + "; " + ((q.first({ text: q.tre("fb_fitted") }) || {}).text || "no fitted max yet"));
      for (let i = 0; i < 2; i++) await q.scrollDown(500);
      await q.dump();
      q.check(q.has({ id: "bodyPref" }) && q.has({ id: "mapStyle" }), "Body figure and Muscle map selects");
      q.ctxInfo.mapStyle = (q.first({ id: "mapStyle" }) || {}).text;
      await q.home();
    } },
  { id: "D-43", area: "Settings", layer: "device", safety: "local", since: 16, title: "Muscle map: Classic ⇄ 3D turn, then back",
    steps: ["Fitbit screen › Muscle map: pick the other style", "My lessons › Lesson info: the map draws in that style", "Put the style back"],
    expect: ["\"Saved\"", "Classic: front and back figures; 3D turn: one figure", "The original style is restored"],
    async run(q) {
      const pick = async (want) => {
        await q.home(); await q.tab("tab_settings"); await q.tap({ id: "fbRow" }, { settle: 2500 });
        for (let i = 0; i < 2; i++) await q.scrollDown(500);
        const cur = (await q.dump(), q.first({ id: "mapStyle" }));
        if (!cur) throw new Error("no Muscle map select");
        if (want && cur.text === want) return cur.text;
        await q.tap({ id: "mapStyle" }, { settle: 1200 });
        const opts = q.all({ cls: "CheckedTextView" }).concat(q.all({ cls: "TextView" }).filter(n => n.pkg === q.A.PKG && n.y1 > 0 && n.clickable));
        const target = want ? opts.find(o => o.text === want) : opts.find(o => o.text && o.text !== cur.text);
        if (!target) { await q.back(); throw new Error("no other style in the list: " + opts.map(o => o.text).join(", ")); }
        await q.A.tap(target, 1500); await q.dump();
        return target.text;
      };
      const original = await (async () => { await q.home(); await q.tab("tab_settings"); await q.tap({ id: "fbRow" }, { settle: 2500 }); for (let i = 0; i < 2; i++) await q.scrollDown(500); await q.dump(); return (q.first({ id: "mapStyle" }) || {}).text; })();
      q.note("muscle map style now: " + original);
      const other = await pick(null);
      q.check(other && other !== original, `switched to ${other}`);
      await q.home();
      // Open Lesson info on cards until one has a muscle map (a plan without exercises shows none).
      const musclesRe = new RegExp("^" + q.t("musclesAndPlan") + "$", "i");
      let found = false; const seen = new Set();
      for (let pass = 0; pass < 6 && !found; pass++) {
        await q.dump();
        const infos = q.all({ text: q.t("lessonInfo"), cls: "Button" }).filter(n => q.inView(n) && n.y2 + 160 < q.navTop());
        let opened = false;
        for (const b of infos) {
          const card = q.all({ cls: "TextView" }).filter(n => n.y2 <= b.y1 && b.y1 - n.y2 < 260).map(n => n.text).join("|");
          if (seen.has(card)) continue; seen.add(card);
          await q.A.tap(b, 4000); await q.A.sleep(1500); await q.dump(); opened = true;
          if (q.has({ text: musclesRe })) { found = true; break; }
          await q.back(); await q.dump(); break;
        }
        if (!found && !opened) await q.scrollDown(900);
      }
      if (!found) { q.check(false, "a lesson in the Agenda has a muscle map to draw (plans here are text-only)", "warn"); }
      else {
        q.shot("lesson-info-" + other);
        const turn = q.has({ text: /^(Turn around|סובב|Повернути|Повернуть|استدر|تدوير)/i }) || q.has({ desc: /turn/i });
        q.note(`${other}: Turn around button ${turn}`);
        if (/3d/i.test(other)) q.check(turn, "3D turn draws the turning figure (Turn around)");
        else q.check(q.has({ desc: /front view/i }) && q.has({ desc: /back view/i }), "Classic draws front and back");
      }
      const restored = await pick(original);
      q.check(restored === original, `style restored to ${original}`, "fail", restored);
      await q.home();
    } },
  { id: "D-44", area: "Settings", layer: "device", safety: "read-only", since: 15, title: "Import opens the file picker (cancelled)",
    steps: ["Settings › Import from the extension", "Android's file picker opens", "Back without picking"], expect: ["Picker opens", "Back returns to Settings with nothing imported (no summary sheet)"],
    async run(q) {
      await q.home(); const before = (q.first({ id: "slotsBtn" }) || {}).text;
      await q.tab("tab_settings");
      await q.tap({ id: "impRow" }, { settle: 3000 });
      const f = q.A.focused(); q.check(/documentsui|DocumentsActivity|files/i.test(f), "Android's file picker opens", "fail", f); q.shot("import-picker");
      await q.A.back(1500); await q.dump();
      q.check(q.A.focused().includes(q.A.PKG), "back in Auto-Book");
      q.check(!q.overlay(), "no import summary (nothing imported)");
      await q.home(); q.check((q.first({ id: "slotsBtn" }) || {}).text === before, "Weekly slots unchanged", "fail", before);
    } },
  { id: "D-45", area: "Help", layer: "device", safety: "read-only", since: 15, title: "Help: questions, search, Report form (not sent)",
    steps: ["Settings › Questions & answers", "Open the first question", "Type \"fitbit\" in search", "Report a problem tab: read the form, tap nothing", "Back"],
    expect: ["10 questions", "The answer opens", "Search narrows the list", "Report form: text box, Diagnostic info switch, email, Send report (never tapped)"],
    async run(q) {
      await q.home(); await q.tab("tab_settings");
      await q.tap({ id: "faqRow" }, { settle: 1800 }); q.shot("faq");
      const qs = q.all({ clickable: true, text: /\?\s*[+–-]$/ }); q.check(qs.length >= 8, `${qs.length} questions`);
      if (qs[0]) { await q.A.tap(qs[0], 1200); await q.dump(); q.check(q.all({ cls: "TextView" }).some(n => n.cy > qs[0].cy && n.text.length > 40), "first answer opens"); }
      const box = q.first({ id: "faqQ" });
      if (box) { await q.A.tap(box, 800); q.A.sh("input text fitbit"); await q.A.sleep(1200); q.A.sh("input keyevent 111"); await q.dump();
        const n2 = q.all({ clickable: true, text: /\?\s*[+–-]$/ }).length; q.check(n2 >= 1 && n2 < qs.length, `search "fitbit" narrows to ${n2}`); q.shot("faq-search"); }
      await q.tap({ text: q.t("feedback"), cls: "View" }, { anywhere: true, settle: 1500 }); q.shot("report-form");
      q.check(q.has({ cls: "EditText" }), "report text box");
      q.check(q.has({ text: q.t("rp_send") }) || (await q.scrollDown(500), await q.dump(), q.has({ text: q.t("rp_send") })), "Send report button (never tapped)");
      await q.home();
    } },
  { id: "D-46", area: "Help", layer: "device", safety: "read-only", since: 87, title: "What's new cards",
    steps: ["Settings › What's new", "Tap Next to the last card", "Earlier updates", "Close"],
    expect: ["Cards with a drawing, a 1/N counter and ×", "Next turns the card and the counter follows", "Earlier updates lists older builds, newest first"],
    async run(q) {
      await q.home(); await q.tab("tab_settings");
      await q.tap({ id: "newRow" }, { settle: 1800 }); q.shot("whats-new-1");
      const cnt = () => { const x = q.all({ text: /^\d\/\d$/ })[0]; return x ? x.text : ""; };
      const n = Number(cnt().split("/")[1]) || 0;
      q.check(n >= 1 && cnt() === "1/" + n, `counter starts at 1/${n}`);
      q.check(q.has({ text: q.t("close") }), "close button");
      for (let i = 2; i <= n; i++) { await q.tap({ text: q.t("next") }, { settle: 900 }); q.check(cnt() === i + "/" + n, `Next: counter ${i}/${n}`); }
      q.shot("whats-new-last");
      await q.tap({ text: q.t("wn_older") }, { settle: 1200 }); q.shot("whats-new-older");
      const secs = q.all({ text: new RegExp("^" + q.t("buildN").replace("{n}", "(\\d+)") + "$", "i") }).map(x => +/(\d+)/.exec(x.text)[1]);
      q.note("older sections: " + secs.join(", "));
      q.check(secs.length && secs.every((b, i) => i === 0 || b < secs[i - 1]), "older updates newest first");
      await q.home();
    } },
  { id: "D-47", area: "Onboarding", layer: "device", safety: "read-only", since: 15, title: "Show the tour again",
    steps: ["Settings › Show the tour again", "Next through every step", "Done"], expect: ["Tour starts on My lessons, \"1 of 3\"", "Each Next moves on; the last says Done", "Back on My lessons, nothing left open"],
    async run(q) {
      await q.home(); await q.tab("tab_settings");
      await q.tap({ id: "tourRow" }, { settle: 2200 });
      let steps = 0;
      for (let i = 0; i < 6; i++) {
        await q.dump();
        const nx = q.top({ text: q.t("next"), cls: "Button" }) || q.top({ text: q.t("done"), cls: "Button" });
        if (!nx) break; steps++; if (i === 0) q.shot("tour-1");
        const last = nx.text === q.t("done");
        await q.A.tap(nx, 1200);
        if (last) break;
      }
      q.check(steps >= 3, `${steps} tour steps`);
      await q.dump(); q.check(q.has({ id: "autoSw" }) && !q.overlay(), "tour ends on My lessons");
    } },
  { id: "D-48", area: "Settings", layer: "device", safety: "read-only", since: 15, title: "Phone setup screen",
    steps: ["Settings › Phone setup"], expect: ["Notifications, Exact alarms, Battery: \"On\" or a fix button matching Android"],
    async run(q) {
      await q.home(); await q.tab("tab_settings");
      await q.tap({ id: "setupRow" }, { settle: 1800 }); q.shot("phone-setup");
      const ons = q.all({ text: q.t("on") }).length; const p = q.A.permissions();
      const want = [p.notifications, /allow/.test(p.exactAlarm), p.batteryUnrestricted].filter(Boolean).length;
      q.check(ons === want, `${ons} of 3 shown as On; Android says ${want}`);
      await q.home();
    } },
  { id: "D-50", area: "Navigation", layer: "device", safety: "read-only", title: "Back from another tab returns to My lessons",
    steps: ["Settings tab", "Android Back"], expect: ["My lessons, app still open"],
    async run(q) {
      await q.home(); await q.tab("tab_sub"); await q.back();
      q.check(q.A.focused().includes(q.A.PKG) && q.has({ id: "autoSw" }), "Back → My lessons");
    } },
  { id: "D-61", area: "Navigation", layer: "manual", safety: "read-only", since: 96, title: "Screens open from what you tap and fold back",
    steps: ["Tap a lesson card, then Back", "Open Participants, tap a face, then Back", "Drag a lesson page down", "Switch tabs both ways; Agenda and Month", "Turn on Remove animations in Android and repeat"],
    expect: ["The card grows into its page and returns to its place, no flicker or stutter", "The face becomes the photo and returns", "A dragged page slides down", "Pages move the way you go", "With animations removed everything changes at once and nothing is missing"] },
  { id: "D-62", area: "My lessons", layer: "manual", safety: "read-only", since: 97, title: "The lesson you are in stays Booked",
    steps: ["Open the app during a booked lesson and pull to refresh", "Look at Agenda, Month and Subscription"],
    expect: ["Agenda and Month say Booked, not Skipped", "Subscription has no Don't skip row for it"] },
  { id: "D-51", area: "Navigation", layer: "device", safety: "local", since: 32, title: "Turning the phone doesn't flip the app",
    steps: ["Turn auto-rotate on", "Turn the phone sideways on My lessons"], expect: ["The app stays upright in portrait", "Auto-rotate is put back as it was"],
    async run(q) {
      const get = (k) => { try { return q.A.sh(`settings get system ${k}`).trim(); } catch (e) { return "null"; } };
      const put = (k, v) => { if (v && v !== "null") q.A.sh(`settings put system ${k} ${v}`); };
      const acc = get("accelerometer_rotation"), user = get("user_rotation");
      const rot = () => (/mCurrentRotation=(?:ROTATION_)?(\d+)/.exec(q.A.sh("dumpsys window displays")) || [])[1];
      try {
        await q.home();
        q.A.sh("settings put system accelerometer_rotation 0"); q.A.sh("settings put system user_rotation 1");
        await q.A.sleep(2500); q.shot("rotate-landscape-request");
        q.check(rot() === "0", `display rotation stays 0 (got ${rot()})`);
        await q.dump(); q.check(q.has({ id: "autoSw" }), "My lessons still showing");
      } finally { put("user_rotation", user); put("accelerometer_rotation", acc); await q.A.sleep(1000); }
    } },
  { id: "D-60", area: "Stability", layer: "device", safety: "read-only", title: "No crash or JavaScript error during the run",
    expect: ["No FATAL EXCEPTION / ANR for the app in logcat", "No \"AutoBookJS\" error lines (the app logs page errors there, from build 19)"],
    async run(q) {
      let crash = ""; try { crash = q.A.adb(["logcat", "-d", "-b", "crash", "-v", "time"]).split("\n").filter(l => l.includes(q.A.PKG) && (!q.ctxInfo.since || l.slice(0, 18) >= q.ctxInfo.since)).join("\n"); } catch (e) {}
      q.check(!crash, "no crash for " + q.A.PKG, "fail", crash);
      const lines = q.A.logcat(q.ctxInfo.since).filter(l => /AutoBookJS/.test(l));
      if (!lines.length && q.ctxInfo.build < 19) q.note("this build doesn't log page errors yet (AutoBookJS)");
      const errs = lines.filter(l => /\bE\b|error|Uncaught/i.test(l));
      q.check(!errs.length, `no page errors (${lines.length} AutoBookJS lines)`, "fail", errs.slice(0, 5).join("\n"));
    } },

  // ======================================================== HARNESS (mocked BoostApp)
  { id: "H-03", area: "Harness", layer: "harness", safety: "mocked", since: 39, title: "History shows saved lessons at once, new ones come in on top",
    steps: ["node android-app/tools/ui-harness.js <out> --histnew"], expect: ["\"history before check\": rows > 0 and \"Checking for new lessons…\" while BoostApp is slow", "\"history after check\": the new SPINNING lesson first with a New tag, note \"1 new lesson added\"", "Revisit: no reload"] },
  { id: "H-02", area: "Harness", layer: "harness", safety: "mocked", since: 37, title: "Sign out, sign back in: no blank tabs",
    steps: ["node android-app/tools/ui-harness.js <out> --signout"], expect: ["\"No errors.\" (every tab has content after signing back in)"] },
  { id: "H-01", area: "Harness", layer: "harness", safety: "mocked", title: "Every screen in Chromium with mocked BoostApp, en + he dark + first run",
    steps: ["node android-app/tools/ui-harness.js <out> --lang=en", "… --lang=he --dark", "… --fresh"],
    expect: ["\"No errors.\"", "Book now fails politely (mocked)", "Skip then undo", "Import of a move-to-phone file shows the summary",
      "Booking alarm is armed 20 s early and fires", "Lessons that ended leave the Agenda at 20:30"] },

  // ======================================================== MANUAL (live, before a release)
  { id: "M-01", area: "Booking alarm", layer: "manual", safety: "live", title: "A real booking at the open second",
    steps: ["Pick a weekly slot whose registration opens while you watch", "Screen off, phone on the table", "At the open second: notification"],
    expect: ["Booked within a few seconds (notification + Booked on the card)", "BoostApp shows the booking"] },
  { id: "M-02", area: "Update", layer: "manual", safety: "live", title: "Install an update from the banner",
    steps: ["Settings › Install on \"Build N is ready\"", "Confirm Android's prompt"], expect: ["App restarts on build N", "What's new for N opens once"] },
  { id: "M-03", area: "Onboarding", layer: "manual", safety: "live", title: "First run on a clean phone",
    steps: ["Clear the app's data or use a second phone", "Intro, sign in, Phone setup, tour"], expect: ["Intro → Welcome → BoostApp sign-in → Phone setup → tour", "Lessons, subscription and history arrive"] },
  { id: "M-04", area: "Settings", layer: "manual", safety: "live", title: "Import a real move-to-phone file",
    steps: ["In the extension: Move to the phone app", "Phone: Settings › Import, pick the file"], expect: ["Summary lists lessons, history, plans", "Weekly slots match the extension"] },
  { id: "M-05", area: "Help", layer: "manual", safety: "live", title: "Send a report",
    steps: ["Settings › Report a problem", "Write \"test, ignore\", send"], expect: ["\"Sent\"", "The report arrives by email with diagnostics"] },
  { id: "M-06", area: "Settings", layer: "manual", safety: "live", title: "Fitbit: Sync now and a fresh connect",
    steps: ["Fitbit screen › Sync now", "(spare account) Disconnect and connect again"], expect: ["\"Synced n\"", "Connected again, history keeps its heart rate"] },
  { id: "M-07", area: "Sign-in", layer: "manual", safety: "live", since: 33, title: "The SMS code fills itself in",
    steps: ["Settings › Sign out, then Sign in", "Enter your phone number on BoostApp's page", "When Android asks \"Allow Auto-Book to read this message?\", tap Allow",
      "Sign out and in again, this time tap Deny"], // since 36 Sign out clears BoostApp's cookies, so Sign in must ask for the phone number again
    expect: ["After Sign out, Sign in shows BoostApp's phone-number page (not signed in by itself)", "Allow: the code appears in BoostApp's code box (or a \"Code … copied\" note, then paste works)", "Signed in, the page closes by itself, and every tab shows its content (since 37)",
      "Deny: nothing is filled, typing the code by hand still works", "Android's app permissions list shows no SMS permission for Auto-Book"] },
];

module.exports = { PLAN, studioMs, dmToDate, cards, collectAgenda };
