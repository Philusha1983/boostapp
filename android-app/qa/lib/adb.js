/*
 * Auto-Book QA: drive the installed app over ADB, read-only.
 *
 * The app's screens are a WebView; UiAutomator sees its accessibility tree,
 * so HTML ids show up as resource-id, button text as text, aria-label as
 * content-desc. Every tap goes through guard(): a control that books,
 * cancels, skips, removes, sends, signs out, disconnects, installs or turns
 * Auto-book off is refused before the tap is sent, whatever the plan says.
 */
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os"), vm = require("vm");

const PKG = "app.autobook.android";
const ADB = [process.env.ADB, path.join(os.homedir(), "Library/Android/sdk/platform-tools/adb"),
  path.join(process.env.ANDROID_HOME || "", "platform-tools/adb"), "adb"].find(p => p && (p === "adb" || fs.existsSync(p)));
let SERIAL = process.env.ANDROID_SERIAL || null;

function adb(args, opts = {}) {
  const a = (SERIAL ? ["-s", SERIAL] : []).concat(args);
  return execFileSync(ADB, a, { encoding: opts.binary ? null : "utf8", maxBuffer: 64 << 20, timeout: opts.timeout || 60000 });
}
const sh = (cmd, opts) => adb(["shell", cmd], opts);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function devices() {
  return adb(["devices", "-l"]).split("\n").slice(1).filter(l => /\bdevice\b/.test(l)).map(l => {
    const [serial] = l.split(/\s+/); const model = (/model:(\S+)/.exec(l) || [])[1] || "";
    return { serial, model };
  });
}
function useDevice(serial) { SERIAL = serial; }

// ---------------------------------------------------------------- the app's words
// i18n.js runs as is, so the guard and the finders work in every language.
const I18N_FILE = path.resolve(__dirname, "../../../boost-autobook/ui/i18n.js");
const ctx = vm.createContext({ console, window: {} });
vm.runInContext(fs.readFileSync(I18N_FILE, "utf8") + "\n;this.__I18N = I18N; this.__setLang = setLang; this.__t = t; this.__getT = () => T;", ctx);
const LANGS = ["en", "he", "uk", "ar", "ru"];
let lang = "en";
function setLang(l) { lang = l; ctx.__setLang(l); }
function t(key, params) { return ctx.__t(key, params); }
/** Every language's text for a key, with {params} as wildcards. */
function allLangs(key) {
  return LANGS.map(l => ctx.__I18N[l] && ctx.__I18N[l][key]).filter(Boolean);
}
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** RegExp for a key's text in the current language ({x} becomes .*). */
function tre(key, whole) {
  const src = reEsc(t(key)).replace(/\\\{\w+\\\}/g, ".*");
  return new RegExp(whole ? "^" + src + "$" : src, "i");
}

// ---------------------------------------------------------------- safety
// Labels the runner must never tap on the live account (all languages).
const FORBIDDEN_KEYS = [
  "bookNow", "cancelLesson", "cancelOnSite", "skipDate", "unskip", "onlyOnce", "removeSlot", "resumeSlot",
  "moveRule", "makeWeekly", "weekly", "once", "remove", "pauseResume", "skip",
  "rp_send", "fb_disconnect", "fb_sync", "fb_connect", "fb_reconnectBtn", "signOut", "signin",
  "install", "updInstall", "reloadHistory", "export", "refresh",
];
// The History page's own menu (boost-autobook/history.js): fetches from BoostApp.
const FORBIDDEN_RAW = ["Resync all history", "סנכרן מחדש היסטוריה", "Пересинхронизировать историю", "Пересинхронізувати історію", "إعادة مزامنة السجل بالكامل"];
const FORBIDDEN_IDS = new Set(["refreshBtn", "autoSw", "autoRow", "soBtn", "soBtn2", "siBtn", "fbOff", "fbSync", "fbConn", "fbAuto",
  "reloadHist", "expRow", "chgOk", "updBtn"]);
const FORBIDDEN_TEXT = LANGS.flatMap(l => FORBIDDEN_KEYS.map(k => ctx.__I18N[l] && ctx.__I18N[l][k]).filter(Boolean))
  .concat(FORBIDDEN_RAW).map(s => s.replace(/\{\w+\}/g, "").trim()).filter(s => s.length >= 3);
// Controls whose label is a whole forbidden word must match exactly (so "Skip" the
// tour button is the only "Skip" we allow, and only through allowTourSkip).
function forbiddenReason(n) {
  if (n.id && FORBIDDEN_IDS.has(n.id)) return "id #" + n.id;
  const label = (n.text || n.desc || "").trim();
  if (!label) return null;
  for (const f of FORBIDDEN_TEXT) {
    if (label === f || (f.length >= 9 && label.startsWith(f))) return `"${label}" (matches "${f}")`;
  }
  return null;
}
const allowOnce = new Set();
/** Let one specific harmless label through (e.g. the tour's own Skip). */
function allow(label) { allowOnce.add(label); }
function guard(n) {
  const label = (n.text || n.desc || "").trim();
  if (allowOnce.has(label)) { allowOnce.delete(label); return; }
  const r = forbiddenReason(n);
  if (r) throw new SafetyError("refused to tap " + r + " — it would change the live account");
}
class SafetyError extends Error {}

// ---------------------------------------------------------------- screen tree
function decode(s) { return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, "\n").replace(/&#(\d+);/g, (m, c) => String.fromCharCode(+c)).replace(/&amp;/g, "&"); }
function parse(xml) {
  const out = [], stack = [];
  const re = /<node ([^>]*?)(\/?)>|<\/node>/g; let m;
  while ((m = re.exec(xml))) {
    if (!m[1] && m[0] === "</node>") { stack.pop(); continue; }
    const a = {}; m[1].replace(/([\w-]+)="([^"]*)"/g, (x, k, v) => { a[k] = decode(v); });
    const b = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(a.bounds || "") || [0, 0, 0, 0, 0];
    const [x1, y1, x2, y2] = b.slice(1).map(Number);
    const n = { text: a.text || "", id: (a["resource-id"] || "").replace(/^.*:id\//, ""), desc: a["content-desc"] || "",
      cls: (a.class || "").split(".").pop(), pkg: a.package, clickable: a.clickable === "true", checked: a.checked === "true",
      selected: a.selected === "true", enabled: a.enabled !== "false", scrollable: a.scrollable === "true",
      x1, y1, x2, y2, cx: (x1 + x2) >> 1, cy: (y1 + y2) >> 1, w: x2 - x1, h: y2 - y1,
      idx: out.length, parent: stack.length ? stack[stack.length - 1] : -1 };
    out.push(n);
    if (!m[2]) stack.push(n.idx);
  }
  return out;
}
const isAncestor = (nodes, a, n) => { for (let p = n.parent; p >= 0; p = nodes[p].parent) if (p === a.idx) return true; return false; };
let lastDump = null;
async function dumpOnce() {
  for (let i = 0; i < 3; i++) {
    try {
      const xml = adb(["exec-out", "uiautomator", "dump", "--compressed", "/dev/tty"], { timeout: 30000 });
      const nodes = parse(xml);
      if (nodes.length) return { xml, nodes };
    } catch (e) { /* "could not get idle state": try again */ }
    await sleep(800);
  }
  throw new Error("uiautomator dump failed 3 times");
}
const layout = (nodes) => nodes.filter(n => n.h > 0 && (n.text || n.desc || n.id)).map(n => (n.text || n.desc || n.id).slice(0, 20) + "@" + n.y1).join("|");
/** The WebView's screen tree lags behind scrolling and new banners: positions
 *  can be hundreds of px off for a moment. Dump until two dumps agree. */
async function dump() {
  let a = await dumpOnce();
  for (let i = 0; i < 5; i++) {
    await sleep(450);
    const b = await dumpOnce();
    if (layout(a.nodes) === layout(b.nodes)) { a = b; break; }
    a = b;
  }
  lastDump = Object.assign(a, { at: Date.now() });
  return a.nodes;
}
function match(n, q) {
  if (typeof q === "function") return q(n);
  if (q.id && n.id !== q.id) return false;
  const test = (v, p) => p == null || (p instanceof RegExp ? p.test(v) : v === p);
  if (!test(n.text, q.text) || !test(n.desc, q.desc) || !test(n.cls, q.cls)) return false;
  if (q.label != null && !test(n.text || n.desc, q.label)) return false;
  if (q.clickable != null && n.clickable !== q.clickable) return false;
  if (q.below != null && n.y1 < q.below) return false;
  if (q.above != null && n.y2 > q.above) return false;
  if (q.visible !== false && (n.w <= 0 || n.h <= 0)) return false;
  return true;
}
const find = (nodes, q) => nodes.find(n => match(n, q)) || null;
const findAll = (nodes, q) => nodes.filter(n => match(n, q));
async function waitFor(q, ms = 15000) {
  const t0 = Date.now(); let nodes;
  do { nodes = await dump(); const n = find(nodes, q); if (n) return { n, nodes }; await sleep(600); } while (Date.now() - t0 < ms);
  return { n: null, nodes };
}

// ---------------------------------------------------------------- input
async function tap(n, settle = 900) {
  if (!n) throw new Error("tap: no such control");
  guard(n);
  // Re-read the screen: the control must still be where we think it is.
  const nodes = await dump();
  const same = nodes.filter(m => m.text === n.text && m.desc === n.desc && m.id === n.id && m.cls === n.cls && m.w > 0)
    .sort((a, b) => Math.abs(a.cy - n.cy) - Math.abs(b.cy - n.cy))[0];
  if (!same) throw new Error(`tap: "${n.text || n.desc || n.id}" is gone from the screen`);
  // Everything at that point (deepest and topmost last) must be safe too.
  // Controls drawn over it (later in the tree) or holding it (ancestors) get the tap too; the page
  // under a sheet (earlier, not an ancestor) doesn't.
  nodes.filter(m => m !== same && m.w > 0 && m.clickable && same.cx >= m.x1 && same.cx <= m.x2 && same.cy >= m.y1 && same.cy <= m.y2)
    .filter(m => m.idx > same.idx || isAncestor(nodes, m, same)).forEach(guard);
  sh(`input tap ${same.cx} ${same.cy}`);
  await sleep(settle);
  return same;
}
async function tapXY(x, y, settle = 900) { sh(`input tap ${x} ${y}`); await sleep(settle); }
async function back(settle = 900) { sh("input keyevent 4"); await sleep(settle); }
async function swipe(x1, y1, x2, y2, ms = 350, settle = 700) { sh(`input swipe ${x1} ${y1} ${x2} ${y2} ${ms}`); await sleep(settle); }
/** Content moves up (finger drags up): safe everywhere. `area` = {y1, y2} to drag inside. */
async function scrollDown(area, settle = 900) { const s = screen(); const x = s.w >> 1;
  const y1 = area ? area.y1 : s.h * 0.3, y2 = area ? area.y2 : s.h * 0.75;
  const len = Math.min(700, (y2 - y1) - 120), bot = Math.round(y2 - 60);
  await swipe(x, bot, x, bot - len, 600, settle); }
/** Content moves down (finger drags down), in short drags: a long drag at the
 *  top of My lessons is pull-to-refresh, which runs a sync, so no drag here is
 *  longer than 240 px (about 90 dp; the app needs 112 dp). */
async function scrollUp(area, settle = 700, times = 4) { const s = screen(); const x = s.w >> 1;
  const y = Math.round(area ? area.y1 + 40 : s.h * 0.4);
  for (let i = 0; i < times; i++) await swipe(x, y, x, y + 240, 250, i === times - 1 ? settle : 150); }
let SCREEN = null;
function screen() {
  if (SCREEN) return SCREEN;
  const m = /(\d+)x(\d+)/.exec(sh("wm size")); SCREEN = { w: +m[1], h: +m[2] }; return SCREEN;
}
function screenshot(file) { fs.writeFileSync(file, adb(["exec-out", "screencap", "-p"], { binary: true })); return file; }

// ---------------------------------------------------------------- app + system
function focused() { const o = sh("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'"); return (/mCurrentFocus=Window\{\S+ \S+ ([^}]+)\}/.exec(o) || [])[1] || ""; }
function appVersion() {
  let o = ""; try { o = sh(`dumpsys package ${PKG} | grep -E 'versionCode|versionName|lastUpdateTime'`); } catch (e) { /* not installed */ }
  return { build: +((/versionCode=(\d+)/.exec(o) || [])[1] || 0), version: (/versionName=(\S+)/.exec(o) || [])[1] || "", updated: ((/lastUpdateTime=(.+)/.exec(o) || [])[1] || "").trim() };
}
function launch() {
  try { sh(`am start -n ${PKG}/app.autobook.MainActivity`); }
  catch (e) {
    const locked = /ceDataInode=0\b/.test(sh(`dumpsys package ${PKG} | grep ceDataInode || true`));
    throw new Error(locked ? "the phone hasn't been unlocked since it restarted: unlock it once, then run again" : "the app won't start: " + String(e.stderr || e.message).trim());
  }
}
function pid() { try { return sh(`pidof ${PKG}`).trim(); } catch (e) { return ""; } }
/** The app's own exact booking alarms (SnipeReceiver), as epoch ms. */
function exactAlarms() {
  const o = sh("dumpsys alarm");
  const out = [];
  const re = /RTC_WAKEUP #\d+: Alarm\{\S+ type \d+ origWhen (\d+) [^}]*app\.autobook\.android\}\s*\n\s*tag=\S*SnipeReceiver/g; let m;
  while ((m = re.exec(o))) out.push(+m[1]);
  return [...new Set(out)].sort();
}
// Booking alarms fire 20 s before the open time (:40 s); lesson reminders (exact:repeat:) fire on the minute, 5 min before start.
function snipeAlarms() { return exactAlarms().filter(t => t % 60000 !== 0); }
function reminderAlarms() { return exactAlarms().filter(t => t % 60000 === 0); }
function permissions() {
  const o = sh(`dumpsys package ${PKG}`);
  const g = (p) => { const m = new RegExp(p.replace(/\./g, "\\.") + ": granted=(\\w+)").exec(o); return m ? m[1] === "true" : null; };
  const exact = sh("appops get " + PKG + " SCHEDULE_EXACT_ALARM").trim();
  let battery = null; try { battery = sh("dumpsys deviceidle whitelist").includes(PKG); } catch (e) {}
  return { notifications: g("android.permission.POST_NOTIFICATIONS"), exactAlarm: exact, batteryUnrestricted: battery };
}
/** Logcat lines from the app since `since` (adb logcat -T time format). */
function logcat(since) {
  const p = pid(); if (!p) return [];
  try { return adb(["logcat", "-d", "-v", "time", "--pid=" + p].concat(since ? ["-T", since] : []), { timeout: 20000 }).split("\n"); } catch (e) { return []; }
}
function deviceTime() { return sh("date '+%m-%d %H:%M:%S.000'").trim(); }

module.exports = { PKG, adb, sh, sleep, devices, useDevice, setLang, t, tre, allLangs, LANGS, dump, dumpOnce, find, findAll, waitFor, match,
  tap, tapXY, back, swipe, scrollDown, scrollUp, screen, screenshot, focused, appVersion, launch, pid, snipeAlarms, reminderAlarms, permissions,
  logcat, deviceTime, guard, allow, forbiddenReason, SafetyError, get lastDump() { return lastDump; } };
