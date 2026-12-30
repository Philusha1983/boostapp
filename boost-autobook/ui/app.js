/*
 * Auto-Book for Android: the phone screens.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Layout and states follow the design signed on 2 Dec 2026. All data and all
 * actions go through the extension's own engine messages ({cmd: ...}), so the
 * phone and the extension agree on what a slot, a plan or a booking is.
 */
"use strict";

// ============================================================ basics
const K = window.AutoBookUi || null;
// Same screens in Chrome since extension 2.0 (platform-chrome.js): the few
// differences are behind CHROME. FULLPAGE = Chrome's tab, not the popup.
const CHROME = window.AB_PLATFORM === "chrome";
const FULLPAGE = CHROME && !!window.AB_FULL;
const SITE = "https://app.boostapp.co.il";
const send = (msg) => chrome.runtime.sendMessage(msg);
const $ = (s, r) => (r || document).querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Escaped text with every web address made tappable (opens in the phone's browser).
// For error and status text that may carry a "fix it here" address.
const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)'"&]/g, u => `<a href="#" class="ulink" data-url="${u}">${u}</a>`);
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a.ulink[data-url]");
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  const u = a.dataset.url.replace(/&amp;/g, "&");
  if (K) K.openUrl(u); else window.open(u, "_blank");
}, true);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function h(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function on(el, sel, ev, fn) { el.addEventListener(ev, e => { const x = e.target.closest(sel); if (x && el.contains(x)) fn(e, x); }); }

const ICON = {
  skip: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M5.6 18.4 18.4 5.6"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  chart: '<svg class="i" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/></svg>',
  ticket: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  plus: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  repeat: '<svg class="i" viewBox="0 0 24 24"><path d="m17 1 4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="m7 23-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  refresh: '<svg class="i" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  trash: '<svg class="i" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  warn: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3 2 20h20L12 3zM12 10v4M12 17.5v.5"/></svg>',
  download: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  chev: '<svg class="i chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  left: '<svg class="i chev" viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
  right: '<svg class="i chev" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  people: '<svg class="i" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2"/></svg>',
  doc: '<svg class="i" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
  more: '<svg class="i" viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  user: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6"/></svg>',
  share: '<svg class="i" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  clock: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
};

// ============================================================ dates (studio time)
const TZ = "Asia/Jerusalem";
const pad = (n) => String(n).padStart(2, "0");
function studioParts(ms) {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${pad(+p.hour % 24)}:${p.minute}` };
}
const todayStr = () => studioParts(Date.now()).date;
function addDays(ds, n) { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const wdOf = (ds) => new Date(ds + "T12:00:00Z").getUTCDay();
const fullDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) ? dm(d) + "/" + d.slice(0, 4) : String(d || "");
const dm = (ds) => `${+ds.slice(8, 10)}/${+ds.slice(5, 7)}`;
function studioMs(ds, time) {
  // Wall-clock in the studio zone → epoch ms (DST-aware, as background.js does).
  const [y, mo, d] = ds.split("-").map(Number), [hh, mi] = String(time || "00:00").split(":").map(Number);
  const naive = Date.UTC(y, mo - 1, d, hh, mi);
  const off = (t) => { const p = studioParts(t); const [a, b] = p.time.split(":").map(Number); const [Y, M, D] = p.date.split("-").map(Number); return Date.UTC(Y, M - 1, D, a, b) - t; };
  return naive - off(naive - off(naive));
}
function ago(ms) {
  if (!ms) return t("never");
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return t("justNow");
  if (m < 60) return t("minAgo", { n: m });
  const hh = Math.floor(m / 60);
  if (hh < 24) return t("hoursAgo", { n: hh });
  return t("daysAgo", { n: Math.floor(hh / 24) });
}
const wdName = (ds) => T.wd[wdOf(ds)];
const wdShort = (ds) => T.wds[wdOf(ds)];

// ============================================================ state
const S = {
  st: null,          // getState
  plan: null,        // getPlan
  muscle: null,      // getMuscleLessons
  changes: [],       // getScheduleChanges
  sync: null,        // phoneSyncInfo
  history: null,     // getHistory records (lazy, for past days in Month)
  schedule: null,    // getSchedule (lazy)
  app: {},
  tab: "lessons",
  view: "agenda",
  month: null,       // "YYYY-MM"
  loading: true,
  refreshing: false,
  stage1: false,     // 6 Dec 2026: the phone books by itself
};
const ls = { get(k, d) { try { const v = localStorage.getItem("ab_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
             set(k, v) { try { localStorage.setItem("ab_" + k, JSON.stringify(v)); } catch (e) {} } };

// ============================================================ language + theme
function applyLang(lang) {
  setLang(lang);
  document.documentElement.lang = LANG;
  document.documentElement.dir = (LANG === "he" || LANG === "ar") ? "rtl" : "ltr";
  if (window.MusclePanel) MusclePanel.setLang(LANG);
}
function applyTheme(theme) {
  let eff = theme || "system";
  if (eff === "system") eff = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = eff;
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#f5f7f6";
  if (K && K.theme) K.theme(eff === "dark", bg);
  if (typeof seasonApply === "function" && S.screen === "main") seasonApply();
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme(cfg().theme));
const cfg = () => (S.st && S.st.config) || {};

// ============================================================ hooks from the app
window.__abInsets = (top, bottom) => {
  document.documentElement.style.setProperty("--safe-top", top + "px");
  document.documentElement.style.setProperty("--safe-bottom", bottom + "px");
};
window.__abEvent = (kind, keys) => {
  if (kind === "resume") {
    if (S.screen === "setup" || S.pushSetup) renderSetupInto(S.setupHost);
    // Back from signing in: Phone setup comes next on a first run, as on a cold start.
    reloadState().then(async () => {
      if (S.screen === "welcome" && signedIn()) { if (ls.get("setupDone", 0)) startMain(); else renderSetupScreen(); return; }
      // Back in the app: the plan too, not only the rules (a booking made while
      // the app was closed changes both), then redraw.
      if (S.screen === "main" && !S.refreshing) { await loadLessons(); if (typeof loadReviews === "function") await loadReviews(); renderCurrentTab(); }
      // A refresh is still running: it redraws when done, but the review banner
      // has nothing to do with it, so bring that in now.
      else if (S.screen === "main") reviewLive();
    });
    if (S.screen === "main" && typeof loadReviews === "function") checkOpenReview();
    if (S.screen === "main") checkInvite();
  }
  if (kind === "invite" && S.screen === "main") checkInvite();
  // The engine saved new data on its own (booking alarm, hourly sync, calendar):
  // redraw the open screen, so a lesson booked in the background flips to
  // Booked right away instead of after a manual refresh.
  if (kind === "changed" && S.screen === "main" && Array.isArray(keys) && keys.some(k => k === "*" || LIVE_KEYS.has(k))) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(liveReload, 700);
  }
  // The after-lesson review asked "How did X go?" (or a reminder came back):
  // show the floating banner now, not after the app is reopened.
  if (kind === "changed" && S.screen === "main" && Array.isArray(keys) && keys.some(k => k === "*" || REVIEW_KEYS.has(k))) {
    clearTimeout(reviewTimer);
    reviewTimer = setTimeout(reviewLive, 400);
  }
};
const REVIEW_KEYS = new Set(["bsab_workout_log", "bsab_review_queue"]);
let reviewTimer = null;
// Reload the pending reviews; redraw only when the banner would change.
async function reviewLive() {
  if (typeof loadReviews !== "function" || S.screen !== "main") return;
  const was = JSON.stringify(S.reviews || []);
  await loadReviews();
  if (JSON.stringify(S.reviews || []) !== was) liveRender();
}
// While a refresh is running its answer may predate this change: wait for it, then reload.
async function liveReload(tries) {
  if (S.refreshing && (tries || 0) < 60) { liveTimer = setTimeout(() => liveReload((tries || 0) + 1), 1500); return; }
  await reloadState(); await loadLessons();
  if (typeof seasonCheckBackground === "function") seasonCheckBackground();
  liveRender();
}
const LIVE_KEYS = new Set(["bsab_targets", "bsab_registrations", "bsab_subscription", "bsab_config"]);
let liveTimer = null;
// Redraw without leaving the screen: My lessons and Subscription keep their
// scroll; History and the rest refresh their data next time they open.
// A sheet on top (Lesson info, Add lesson…) is left alone: redraw once it closes.
function liveRender(tries) {
  if (S.screen !== "main" || !(S.tab === "lessons" || S.tab === "sub")) return;
  if (document.querySelector(".sheet")) { if ((tries || 0) < 150) { clearTimeout(liveTimer); liveTimer = setTimeout(() => liveRender((tries || 0) + 1), 2000); } return; }
  renderCurrentTab();
}

// ============================================================ overlays: sheets, drill-ins, back
const stack = [];
function syncBack() { if (K && K.canGoBack) K.canGoBack(stack.length > 0 || S.tab !== "lessons"); }
window.__abBack = () => {
  if (stack.length) { stack[stack.length - 1].close(); return true; }
  if (S.tab !== "lessons" && S.screen === "main") { showTab("lessons"); return true; }
  return false;
};
// Predictive back: the top layer follows the finger, then closes or springs back.
window.__abBackProgress = (p, edge) => {
  const top = stack[stack.length - 1]; if (!top) return;
  top.el.classList.add("dragging");
  if (top.kind === "sheet") top.el.style.transform = `translateY(${Math.round(p * 80)}px)`;
  else top.el.style.transform = `translateX(${Math.round(p * 0.3 * innerWidth) * (document.dir === "rtl" ? -1 : 1)}px)`;
};
window.__abBackCancel = () => {
  const top = stack[stack.length - 1]; if (!top) return;
  top.el.classList.remove("dragging");
  top.el.style.transition = "transform .2s var(--ease-out)"; top.el.style.transform = "";
  setTimeout(() => { top.el.style.transition = ""; }, 220);
};

function openSheet(html, opts = {}) {
  const scrim = h(`<div class="scrim"></div>`);
  const el = h(`<div class="sheet" role="dialog" aria-modal="true"><div class="handle"></div><div class="sh-body"></div></div>`);
  const body = $(".sh-body", el);
  if (typeof html === "string") body.innerHTML = html; else if (html) body.appendChild(html);
  document.body.append(scrim, el);
  let closed = false;
  const layer = {
    kind: "sheet", el, body,
    close(instant) {
      if (closed) return; closed = true;
      const i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); syncBack();
      const cur = el.style.transform.match(/translateY\(([-\d.]+)px\)/);
      el.style.setProperty("--drag", (cur ? cur[1] : 0) + "px");
      el.style.transform = "";
      if (instant || reduced()) { Motion.show(layer); scrim.remove(); el.remove(); }
      else { el.classList.remove("dragging"); const ms = Motion.layerOut(layer, false, 230); el.classList.add("closing"); scrim.classList.add("closing"); setTimeout(() => { scrim.remove(); el.remove(); }, ms); }
      if (opts.onClose) opts.onClose();
    },
    set(content) {
      const slide = Motion.pageOut(layer);
      body.innerHTML = ""; if (typeof content === "string") body.innerHTML = content; else body.appendChild(content); el.scrollTop = 0;
      if (Motion.on()) { if (slide) slide(); return; }
      body.classList.remove("anim-x"); void body.offsetWidth; body.classList.add("anim-x");
    }
  };
  scrim.addEventListener("click", () => layer.close());
  dragToDismiss(el, layer);
  stack.push(layer); syncBack();
  Motion.layerIn(layer);
  return layer;
}
function dragToDismiss(el, layer) {
  let y0 = null, dy = 0, t0 = 0;
  el.addEventListener("touchstart", e => { if (el.scrollTop > 0) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); }, { passive: true });
  el.addEventListener("touchmove", e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0 && el.scrollTop <= 0) { el.classList.add("dragging"); el.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  el.addEventListener("touchend", () => {
    if (y0 == null) return;
    const v = dy / Math.max(1, Date.now() - t0);
    if (dy > 110 || (dy > 30 && v > 0.6)) { layer.flung = true; layer.close(); }
    else if (dy > 0) { el.classList.remove("dragging"); el.style.transition = "transform .2s var(--ease-out)"; el.style.transform = ""; setTimeout(() => { el.style.transition = ""; }, 220); }
    y0 = null;
  });
}
const backArrow = () => document.documentElement.dir === "rtl" ? "›" : "‹";
function openPush(title, backLabel, build) {
  const el = h(`<div class="push"><div class="push-h"><button class="back">${backArrow()} ${esc(backLabel)}</button><div class="ttl">${esc(title)}</div></div><div class="scroll"><div class="pad" style="padding-top:12px;display:flex;flex-direction:column;gap:12px"></div></div></div>`);
  document.body.appendChild(el);
  let closed = false;
  const layer = {
    kind: "push", el,
    close() {
      if (closed) return; closed = true;
      const i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); syncBack();
      const cur = el.style.transform.match(/translateX\(([-\d.]+)px\)/);
      el.style.setProperty("--back", (cur ? cur[1] : 0) + "px"); el.style.transform = "";
      if (reduced()) { Motion.show(layer); el.remove(); }
      else { el.classList.remove("dragging"); const ms = Motion.layerOut(layer, true, 250); el.classList.add("closing"); setTimeout(() => el.remove(), ms); }
      if (layer.onClose) layer.onClose();
    }
  };
  $(".back", el).onclick = () => layer.close();
  stack.push(layer); syncBack();
  build($(".pad", el), layer);
  Motion.layerIn(layer, true);
  return layer;
}
const reduced = () => document.documentElement.classList.contains("no-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;

let toastTimer = null;
// A booking went through: seasons-ui.js adds the theme's greeting and moment (signed 15 Dec 2026).
const seasonToast = (msg) => typeof seasonBooked === "function" ? seasonBooked(msg) : toast(msg);
function toast(msg) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const el = h(`<div class="toast" role="status"></div>`); el.textContent = msg;
  document.body.appendChild(el);
  raiseToast(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 300); }, 2600);
}
// Keep toasts clear of the floating lesson review card on My lessons.
function raiseToast(el) {
  const f = document.querySelector(".rvf");
  if (f && f.offsetParent) el.style.bottom = (innerHeight - f.getBoundingClientRect().top + 10) + "px";
}
function confirmSheet(title, body, okLabel, danger, noLabel) {
  return new Promise(res => {
    let answered = false;
    const s = openSheet(`<div class="sh-t"><b>${esc(title)}</b></div><div class="sh-sub" style="margin-bottom:14px">${esc(body)}</div>
      <div style="display:flex;gap:8px"><button class="btn soft no" style="flex:1">${esc(noLabel || t("notNow"))}</button><button class="btn ${danger ? "danger" : "primary"} yes" style="flex:1">${esc(okLabel)}</button></div>`,
      { onClose: () => { if (!answered) res(false); } });
    $(".no", s.el).onclick = () => s.close();
    $(".yes", s.el).onclick = () => { answered = true; res(true); s.close(); };
  });
}

// ============================================================ data
async function reloadState() {
  const st = await send({ cmd: "getState" });
  if (st) {
    const langChanged = !S.st || (S.st.config || {}).lang !== st.config.lang;
    S.st = st;
    if (langChanged) applyLang(st.config.lang || guessLang());
    applyTheme(st.config.theme);
  }
  return st;
}
function guessLang() {
  const l = (navigator.language || "en").slice(0, 2);
  return ["en", "he", "ru", "uk", "ar"].includes(l) ? l : "en";
}
const signedIn = () => !!(S.st && S.st.client && S.st.client.clientId && S.st.auth && S.st.auth.loggedIn !== false);
async function loadLessons() {
  const [plan, muscle, ch, sync] = await Promise.all([
    send({ cmd: "getPlan" }).catch(() => null),
    send({ cmd: "getMuscleLessons" }).catch(() => null),
    send({ cmd: "getScheduleChanges" }).catch(() => null),
    send({ cmd: "phoneSyncInfo" }).catch(() => null),
  ]);
  S.plan = plan; S.muscle = muscle; S.changes = (ch && ch.changes) || []; S.sync = sync;
  S.loading = false;
}
async function refreshAll(fromServer) {
  if (fromServer) {
    if (S.refreshing) return;
    S.refreshing = true; renderLessonsChrome();
    const st = await send({ cmd: "phoneSync" });
    if (st && st.config) S.st = st;
    S.refreshing = false;
    S.schedule = null; S.history = null; dayCache.clear();
  } else {
    await reloadState();
  }
  await loadLessons();
  renderCurrentTab();
}

// ---- lesson model: everything on one date, in one shape ----------------------
const STYLE = {
  booked:    { bg: "#1f7a55", fg: "#fff", edge: "#2fa774" },
  will:      { bg: "#7d6200", fg: "#fff", edge: "#d0b45a" },
  waiting:   { bg: "#9a5200", fg: "#fff", edge: "#d6a948" },
  paused:    { bg: "#59625e", fg: "#fff", edge: "#8b9490" },
  onboost:   { bg: "#1d64a0", fg: "#fff", edge: "#6cb6e8" },
  open:      { bg: "#e3f8ee", fg: "#0b6a48", edge: "#2fc28a" },
  skipped:   { bg: "#e6e9e7", fg: "#3c4642", edge: "#c3cac6" },
  moved:     { bg: "#a34700", fg: "#fff", edge: "#d06a00" },
  manual:    { bg: "#e6e9e7", fg: "#3c4642", edge: "#9aa5a0" },
  full:      { bg: "#fdecea", fg: "#a02519", edge: "#e8a39a" },
  limit:     { bg: "#efe4fa", fg: "#5b2a86", edge: "#b48ad6" },
  limitm:    { bg: "#efe4fa", fg: "#5b2a86", edge: "#b48ad6" },
  // Not posted = a lesson Auto-Book will book once the studio posts it: gold outline, Will book family (12 Dec 2026).
  unpub:     { bg: "transparent", fg: "var(--gold-t)", edge: "#d0b45a" },
  attended:  { bg: "#d6f0e3", fg: "#1f5e43", edge: "#2fa774" },
  ended:     { bg: "#e7ebe8", fg: "#3d4743", edge: "#9aa6a2" },
  latecancel:{ bg: "#fbe8d4", fg: "#7a4300", edge: "#d6a948" },
  cancelled: { bg: "#eef1ef", fg: "#4b5560", edge: "#c3cac6" },
  noshow:    { bg: "#fdecea", fg: "#a02519", edge: "#e8a39a" },
};
const ruleName = (tg) => tg.classFilter || (tg.info && tg.info.className) || t("anyClass");
const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
function regsByKey() {
  const m = new Map();
  ((S.st && S.st.registrations && S.st.registrations.items) || []).forEach(r => {
    if (r.startAt == null) return;
    const p = studioParts(r.startAt);
    m.set(p.date + " " + p.time, Object.assign({ _date: p.date, _time: p.time }, r));
  });
  return m;
}
function windowHours() { const w = S.st && S.st.studioWindow; return (w && w.hours != null) ? w.hours : 72; }
function muscleFor(date, time, className, startAt) {
  const L = S.muscle && S.muscle.ok && S.muscle.lessons; if (!L || !window.MusclePanel) return null;
  const l = L.find(x => (startAt != null && x.startAt === startAt && sameName(x.className, className)) || (x.date === date && x.time === time && sameName(x.className, className)));
  if (!l) return null;
  muscleFor.cache = muscleFor.cache || {};
  if (!(l.key in muscleFor.cache)) muscleFor.cache[l.key] = MusclePanel.parse(l.text, l.date);
  return muscleFor.cache[l.key];
}
// Weekly-rule dates past the plan's horizon (Month view further ahead).
function projectedRuleDates(tg, from, to) {
  const out = [];
  if (tg.mode !== "weekly") return out;
  let d = from;
  while (wdOf(d) !== Number(tg.weekday)) d = addDays(d, 1);
  for (; d <= to; d = addDays(d, 7)) out.push(d);
  return out;
}
const HSTAT = { attended: "attended", lateCancel: "latecancel", cancelled: "cancelled", noShow: "noshow" };

// A lesson has ended an hour after it starts (the length Health uses too).
const LESSON_MS = 60 * 60e3;
const hasEnded = (date, time) => studioMs(date, time) + LESSON_MS <= Date.now();

function endedToday() { const d = todayStr(); return d + ":" + ((buildLessons(d, d)[d]) || []).filter(L => L.ended).length; }

/** All lessons from..to (studio dates), grouped by date. Lessons that already
 *  ended carry ended: true; the Agenda leaves them out (they belong to History),
 *  Month shows them as what happened. */
function buildLessons(from, to) {
  const out = {};
  const add = (L) => { (out[L.date] = out[L.date] || []).push(L); };
  const today = todayStr();
  const regs = regsByKey();
  const used = new Set();
  const targets = ((S.st && S.st.targets) || []).filter(x => x.mode === "weekly" || x.mode === "date");
  const plan = S.plan || {};
  const planEnd = plan.nextPeriodEnd || plan.periodEnd || today;
  const autoOff = cfg().autoBook === false;

  targets.forEach(tg => {
    const info = tg.info || {};
    const occ = ((plan.byRule && plan.byRule[tg.id]) || []).slice();
    const have = new Set(occ.map(o => o.date));
    if (tg.mode === "date" && tg.date && !have.has(tg.date)) occ.push({ date: tg.date, time: tg.time, status: info.status === "booked" ? "booked" : "scheduled" });
    if (tg.mode === "weekly" && tg.recurrence !== "once") {
      // Paused rules (and dates beyond the plan) are not in the plan: draw them too.
      const start = tg.enabled ? addDays(planEnd, 1) : today;
      projectedRuleDates(tg, start > from ? start : from, to).forEach(d => { if (!have.has(d) && d >= today) occ.push({ date: d, time: tg.time, status: tg.enabled ? "scheduled" : "paused", projected: true }); });
    } else if (tg.mode === "weekly" && tg.recurrence === "once" && info.resolvedDate && !have.has(info.resolvedDate)) {
      occ.push({ date: info.resolvedDate, time: tg.time, status: tg.enabled ? (info.status === "booked" ? "booked" : "scheduled") : "paused" });
    }
    occ.forEach(o => {
      if (o.date < from || o.date > to) return;
      const time = (o.time || tg.time || "").slice(0, 5);
      const reg = regs.get(o.date + " " + time);
      let st = { booked: "booked", skipped: "skipped", limit: "limitm", daily: "limit", paused: "paused" }[o.status] || "will";
      if (!tg.enabled) st = "paused";
      if (reg) { st = "booked"; used.add(o.date + " " + time); }
      // Booked by this phone a moment ago: the rule knows before BoostApp's list is re-read.
      else if ((tg.bookedDates || []).includes(o.date) || (tg.lastResult && tg.lastResult.date === o.date && tg.lastResult.kind === "booked")) st = "booked";
      if (st === "will" && o.date === info.resolvedDate) {
        if (info.status === "open") st = "open";
        else if (info.status === "full") st = "full";
        else if (info.status === "not-found" && info.movedTo && info.movedTo.length) st = "moved";
        else if (info.status === "waiting" && info.notPublished) st = "unpub";
        else if (info.status === "booked") st = "booked";
      }
      if (st === "will" && tg.lastResult && tg.lastResult.date === o.date && tg.lastResult.kind === "waitlisted") st = "waiting";
      if (st === "will" && autoOff) st = "manual";
      // Window already open and still not booked (missed, or full at the open): offer Book now.
      if (st === "will" && ((o.date === info.resolvedDate && info.openAt) || (studioMs(o.date, time) - windowHours() * 3600e3)) <= Date.now()) st = "open";
      const over = o.date < today || hasEnded(o.date, time);
      if (over && st !== "booked") return;            // a lesson you didn't book is simply gone
      if (over) st = "ended";
      add({ ended: over,
        key: tg.id + "|" + o.date, date: o.date, time, startAt: reg ? reg.startAt : studioMs(o.date, time),
        className: (reg && reg.className) || ruleName(tg), teacher: (reg && reg.teacher) || info.teacher || null,
        state: st, rule: tg, reg, occ: o, weekly: tg.mode === "weekly" && tg.recurrence !== "once",
        classId: (reg && reg.classId) || (o.date === info.resolvedDate ? info.classId : null),
        info: o.date === info.resolvedDate ? info : null,
      });
    });
  });
  // Booked on BoostApp, not one of your slots.
  regs.forEach((r, k) => {
    if (used.has(k) || r._date < from || r._date > to) return;
    const over = r._date < today || hasEnded(r._date, r._time);
    add({ key: "reg|" + k, date: r._date, time: r._time, startAt: r.startAt, className: r.className || r.text || t("lesson"),
          teacher: r.teacher || null, state: over ? "ended" : "onboost", ended: over, reg: r, weekly: false, classId: r.classId || null });
  });
  // Past days in Month: what actually happened (History).
  if (S.history && from <= today) {
    S.history.forEach(r => {
      if (!r.date || r.date < from || r.date > today || r.date > to) return;
      const time = String(r.time || "").slice(0, 5);
      if (r.date === today && !hasEnded(r.date, time)) return;
      const st = HSTAT[r.status] || "cancelled";
      const same = (out[r.date] || []).find(x => x.time === time);
      if (same) { if (same.ended) { same.state = st; same.past = true; } return; }   // History knows what happened
      add({ key: "h|" + r.date + time, date: r.date, time, className: r.className, teacher: r.teacher || null, state: st, past: true, ended: true });
    });
  }
  Object.values(out).forEach(a => a.sort((x, y) => x.time.localeCompare(y.time)));
  return out;
}

function lessonInfoLine(L) {
  const tg = L.rule, info = L.info || {};
  switch (L.state) {
    case "booked": return (L.reg && L.reg.cancellation) || t("i_booked");
    case "will": {
      const openAt = info.openAt || (L.startAt - windowHours() * 3600e3);
      const p = studioParts(openAt);
      return openAt <= Date.now() ? t("i_willOpen") : t("i_will", { wd: wdShort(p.date), date: dm(p.date), time: p.time });
    }
    case "manual": {
      const openAt = info.openAt || (L.startAt - windowHours() * 3600e3);
      const p = studioParts(openAt);
      return openAt <= Date.now() ? t("i_manualOpen") : t("i_manual", { wd: wdShort(p.date), date: dm(p.date), time: p.time });
    }
    case "waiting": return t("i_waiting");
    case "paused": return t("i_paused");
    case "onboost": return (L.reg && L.reg.cancellation) || t("i_onboost");
    case "open": return info.registered != null && info.capacity != null ? t("i_openN", { r: info.registered, c: info.capacity }) : t("i_open");
    case "skipped": return t("i_skipped");
    case "moved": { const m = (info.movedTo || [])[0] || {}; return t("i_moved", { cls: L.className, to: m.time || "?", from: L.time }); }
    case "full": return info.registered != null ? t("i_fullN", { c: info.capacity || info.registered }) : t("i_full");
    case "limit": return t("i_limit", { n: (S.plan && S.plan.dailyMax) || 1 });
    case "limitm": return t("i_limitm");
    case "unpub": { const p = studioParts(info.openAt || (L.startAt - windowHours() * 3600e3)); return t("i_unpub", { wd: wdShort(p.date), date: dm(p.date) }); }
    case "ended": return t("i_ended");
    case "attended": return t("h_attended");
    case "latecancel": return t("h_lateCancel");
    case "cancelled": return t("h_cancelled");
    case "noshow": return t("h_noShow");
  }
  return "";
}

// ============================================================ screens
function logo(cls) { return `<span class="logo ${cls || ""}">${ICON.bolt}</span>`; }

function renderWelcome() {
  S.screen = "welcome";
  const app = $("#app");
  app.innerHTML = "";
  const el = h(`<div class="screen anim-lift">
    <div class="welcome">${logo("xl")}<h1>Auto-Book</h1>
      <p style="font-size:calc(16px * var(--fs));color:var(--text2)">${esc(t("w_lead"))}</p>
      <p style="font-size:calc(13px * var(--fs));color:var(--muted)">${esc(t("w_small"))}</p></div>
    <div class="foot">${ls.get("setupDone", 0) ? "" : onbDots(1)}<button class="btn big primary go">${esc(t("w_signin"))}</button>
      <div class="langs">${["en", "he", "uk", "ar", "ru"].map(l => `<button data-l="${l}" class="${l === LANG ? "on" : ""}">${esc(LANGNAME[l])}</button>`).join(" · ")}</div></div>
  </div>`);
  app.appendChild(el);
  $(".go", el).onclick = signIn;
  on(el, "[data-l]", "click", async (e, b) => { await send({ cmd: "updateConfig", config: { lang: b.dataset.l } }); await reloadState(); renderWelcome(); });
}
function signIn() {
  if (CHROME) { K.signIn(); toast(t("signInChrome")); return; }
  if (K) K.signIn(t("si_banner"), t("close"), document.dir, t("si_smsCopied"));
  else toast("Sign-in opens BoostApp's page in the app.");
}

// ---- phone setup ---------------------------------------------------------------
const SETUP = [["notifications", "su_notif", "su_notif_why", "su_allow"], ["alarms", "su_alarm", "su_alarm_why", "su_turnon"], ["battery", "su_batt", "su_batt_why", "su_fix"]];
function setupState() { try { return K ? JSON.parse(K.phoneSetup()) : { notifications: true, alarms: false, battery: false }; } catch (e) { return {}; } }
// Phones whose makers stop background apps beyond Android's own battery rules
// (dontkillmyapp.com). Testers beyond Pixels, 8 Dec 2026: one extra step for them.
const OEMS = { samsung: "Samsung", xiaomi: "Xiaomi", redmi: "Xiaomi", poco: "Xiaomi", oneplus: "OnePlus", huawei: "Huawei", honor: "Honor", oppo: "Oppo", realme: "Realme", vivo: "Vivo", motorola: "Motorola", asus: "Asus", nokia: "Nokia", hmd: "Nokia", sony: "Sony", meizu: "Meizu", tecno: "Tecno", infinix: "Infinix" };
function oemInfo() {
  const m = String((S.app && S.app.device) || "").split(" ")[0].toLowerCase();
  const name = OEMS[m]; if (!name) return null;
  const slug = { Samsung: "samsung", Xiaomi: "xiaomi", OnePlus: "oneplus", Huawei: "huawei", Honor: "honor", Oppo: "oppo", Realme: "realme", Vivo: "vivo", Motorola: "motorola", Asus: "asus", Nokia: "nokia", Sony: "sony", Meizu: "meizu", Tecno: "tecno", Infinix: "infinix" }[name];
  return { name, url: "https://dontkillmyapp.com/" + slug };
}
function renderSetupInto(host) {
  if (!host) return;
  const st = setupState(), oem = oemInfo();
  const left = SETUP.filter(([k]) => !st[k]).length;
  host.innerHTML = `
    <div class="list">${SETUP.map(([k, l, w, c]) => `<div class="li"><div class="grow"><div class="lbl">${esc(t(l))}</div><div class="why">${esc(t(w))}</div></div>
      ${st[k] ? `<span class="ok-tick">${ICON.check}${esc(t("on"))}</span>` : `<button class="btn pos" data-fix="${k}">${esc(t(c))}</button>`}</div>`).join("")}</div>
    <p class="muted" style="font-size:calc(12.5px * var(--fs));line-height:1.45;margin:12px 2px 0">${esc(left ? t(left === 1 ? "su_left1" : "su_leftN", { n: left }) : t("su_all"))}</p>
    ${oem ? `<div class="box2" style="margin-top:12px"><b>${esc(t("su_oemT", { brand: oem.name }))}</b><div style="margin-top:4px">${esc(t("su_oemB", { brand: oem.name }))}</div>
      <button class="btn soft" style="margin-top:10px" data-oem="${esc(oem.url)}">${esc(t("su_oemBtn"))}</button></div>` : ""}
    `;
  on(host, "[data-fix]", "click", (e, b) => { if (K) K.fix(b.dataset.fix); });
  on(host, "[data-oem]", "click", (e, b) => { if (K) K.openUrl(b.dataset.oem); else window.open(b.dataset.oem); });
}
function renderSetupScreen() {
  S.screen = "setup";
  const app = $("#app"); app.innerHTML = "";
  const el = h(`<div class="screen anim-x"><div class="scroll"><div style="padding:calc(var(--safe-top) + 32px) 20px 16px;display:flex;flex-direction:column;gap:14px">
      <div class="page-h" style="font-size:calc(22px * var(--fs))">${logo()}${esc(t("su_title"))}</div>
      <p style="margin:0;color:var(--text2);line-height:1.45;font-size:calc(14px * var(--fs))">${esc(t("su_lead"))}</p>
      <div class="host"></div>
      <div class="box2" style="display:flex;align-items:center;gap:12px"><div style="flex:1"><div style="font-weight:600;font-size:calc(14px * var(--fs))">${esc(t("su_import"))}</div>
        <div class="muted" style="font-size:calc(12.5px * var(--fs));margin-top:2px">${esc(t("su_import_why"))}</div></div><button class="btn soft imp">${esc(t("import"))}</button></div>
    </div></div>
    <div class="foot" style="padding-top:8px">${onbDots(2)}<button class="btn big primary cont">${esc(t("continue"))}</button></div></div>`);
  app.appendChild(el);
  S.setupHost = $(".host", el);
  renderSetupInto(S.setupHost);
  $(".imp", el).onclick = importFlow;
  $(".cont", el).onclick = () => { ls.set("setupDone", Date.now()); startMain(); };
}

// ---- main shell ------------------------------------------------------------------
async function startMain() {
  S.screen = "main";
  // Tab pages of an earlier main screen (before Sign out, or a language switch)
  // are gone from the page: build them again instead of drawing into detached
  // elements (blank tabs after signing back in), and reload the lessons.
  const again = Object.keys(pages).length > 0;
  for (const k of Object.keys(pages)) delete pages[k];
  if (again) S.plan = null;
  const app = $("#app"); app.innerHTML = "";
  app.appendChild(h(`<div class="screen" id="main">
    <div id="pages" style="position:absolute;inset:0"></div>
    <nav class="bar" role="tablist">
      <button data-tab="lessons" role="tab"><span class="ic">${ICON.cal}</span><span class="l">${esc(t("tab_lessons"))}</span></button>
      <button data-tab="sub" role="tab"><span class="ic">${ICON.ticket}</span><span class="l">${esc(t("tab_sub"))}</span></button>
      <button data-tab="history" role="tab"><span class="ic">${ICON.chart}</span><span class="l">${esc(t("tab_history"))}</span></button>
      <button data-tab="settings" role="tab"><span class="ic">${ICON.gear}</span><span class="l">${esc(t("tab_settings"))}</span></button>
    </nav></div>`));
  on($("#main"), "nav.bar [data-tab]", "click", (e, b) => showTab(b.dataset.tab));
  showTab(S.tab || "lessons", true);
  if (!S.plan) { await loadLessons(); renderCurrentTab(); }
  // First time on this phone: pull everything fresh from BoostApp.
  const syncedAt = S.st && S.st.registrations && S.st.registrations.syncedAt;
  if (!syncedAt || Date.now() - syncedAt > 30 * 60e3) refreshAll(true);
  if (!startMain.once) {
    startMain.once = true; afterMainStart();
    if (typeof seasonStart === "function") seasonStart();
    // After-lesson review (review.js): open the one the notification asked for, list the rest.
    if (typeof loadReviews === "function") { checkOpenReview(); loadReviews().then(renderCurrentTab); }
    checkInvite();
    if (typeof storyStart === "function") storyStart();
    // A lesson that ends while the app is open leaves the Agenda without a refresh.
    let endedNow = endedToday();
    // The same minute tick brings back a review whose "Remind me later" time has passed.
    const tick = () => { const n = endedToday(); if (n !== endedNow) { endedNow = n; if (S.screen === "main" && S.tab === "lessons" && !document.querySelector(".sheet")) renderTab("lessons"); }
      if (!document.hidden) reviewLive(); };
    setInterval(tick, 60e3);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  }
}
const pages = {};
function showTab(tab, first) {
  const prev = S.tab, order = ["lessons", "sub", "history", "settings"];
  const pillFrom = !first && prev !== tab && Motion.rectOf($("nav.bar button.on .ic"));
  S.tab = tab;
  document.querySelectorAll("nav.bar [data-tab]").forEach(b => { b.classList.toggle("on", b.dataset.tab === tab); b.setAttribute("aria-selected", b.dataset.tab === tab); });
  const host = $("#pages");
  Object.keys(pages).forEach(k => { pages[k].hidden = k !== tab; });
  if (!pages[tab]) { pages[tab] = h(`<div class="tabpage"></div>`); host.appendChild(pages[tab]); renderTab(tab); }
  else if (tab !== "history") renderTab(tab);
  else if (prev !== tab && typeof historyShown === "function") historyShown(pages[tab]);
  if (!first && prev !== tab) {
    const p = pages[tab];
    if (Motion.on()) { Motion.pill(pillFrom, $("nav.bar button.on .ic")); Motion.tab(pages[prev], p, order.indexOf(tab) - order.indexOf(prev) > 0 ? 1 : -1); }
    else { p.classList.remove("enter"); void p.offsetWidth; p.classList.add("enter"); }
  }
  if (K && K.statusBarLight) K.statusBarLight(document.documentElement.dataset.theme !== "dark");
  syncBack();
}
function renderTab(tab) {
  const p = pages[tab]; if (!p) return;
  if (tab === "lessons") renderLessons(p);
  else if (tab === "history") renderHistory(p);
  else if (tab === "sub") renderSubscription(p);
  else if (tab === "settings") renderSettings(p);
}
function renderCurrentTab() { if (S.screen === "main") renderTab(S.tab); }

// ---- header shared by My lessons -------------------------------------------------
function initials(name) { return String(name || "").trim().split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase(); }
function headerHtml() {
  const c = (S.st && S.st.client) || {}, a = (S.st && S.st.auth) || {};
  const out = a.loggedIn === false;
  const dot = a.loggedIn == null ? "wait" : out ? "bad" : "ok";
  const auto = cfg().autoBook !== false;
  // Top bar option B (signed 7 Dec 2026): one status under the name answers
  // "is Auto-Book OK?": signed in + when it last checked BoostApp. Green =
  // fresh, amber = older than 2 h, red = signed out. Tapping it refreshes (or
  // signs in). The Auto-book switch stays on the right.
  return `<header class="top"><div class="top-row">
      <div class="who"><span class="avatar">${c.photo ? `<img alt="" referrerpolicy="no-referrer" src="${esc(c.photo)}">` : esc(initials(c.name))}</span>
        <div class="who2"><b class="nm">${esc(c.name || "Auto-Book")}</b>${hdrStatusHtml()}</div></div>
      ${CHROME && !FULLPAGE ? `<button class="iconbtn" id="fullBtn" title="${esc(t("fullPage"))}" aria-label="${esc(t("fullPage"))}"><svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>` : ""}
      <button class="switch ${auto ? "on" : ""}" id="autoSw" role="switch" aria-checked="${auto}">${esc(t("autobook"))}<span class="track"></span></button></div></header>`;
}
const lastChecked = () => Math.max((S.sync && S.sync.at) || 0, (S.st && S.st.registrations && S.st.registrations.syncedAt) || 0);
const STALE_MS = 2 * 3600e3;
function hdrStatus() {
  const a = (S.st && S.st.auth) || {};
  if (S.refreshing) return { cls: "", lead: `<span class="spin"></span>`, text: t("hdrBusy") };
  if (a.loggedIn === false) return { cls: "bad", lead: `<span class="dot bad"></span>`, text: t("hdrOut") };
  if (a.loggedIn == null && !lastChecked()) return { cls: "", lead: `<span class="dot wait"></span>`, text: t("checking") };
  const at = lastChecked(), old = !at || Date.now() - at > STALE_MS;
  return old ? { cls: "old", lead: `<span class="dot old"></span>`, text: t("hdrOld", { ago: ago(at) }) }
    : { cls: "", lead: `<span class="dot ok"></span>`, text: t("hdrOk", { ago: ago(at) }) };
}
// id stays "refreshBtn" (the QA runner never taps it; the harness waits on its spinner).
function hdrStatusHtml() {
  const s = hdrStatus();
  return `<button class="hst ${s.cls}" id="refreshBtn" ${S.refreshing ? "disabled" : ""} aria-label="${esc(s.text)}">${s.lead}<span class="tx">${esc(s.text)}</span></button>`;
}
function bannersHtml() {
  const a = (S.st && S.st.auth) || {};
  let b = "";
  if (a.loggedIn === false) b += `<div class="banner bad anim-lift"><span class="grow"><b>${esc(t("so_title"))}</b><br>${esc(t("so_body"))}</span><button class="btn-x" id="soBtn">${esc(t("signin"))}</button></div>`;
  if (cfg().autoBook === false) b += `<div class="banner warn">${esc(t("autoOffBanner"))}</div>`;
  if (S.changes.length) {
    b += `<div class="banner chg"><div class="chg-head"><b>${esc(t("chg_title"))}</b><button class="btn-x" id="chgOk">${esc(t("gotIt"))}</button></div>
      ${S.changes.slice(-6).map(c => `<div class="chg-line">${esc(changeLine(c))}</div>`).join("")}</div>`;
  }
  if (S.stage1 && !ls.get("stage1Seen", false)) b += `<div class="banner stage"><span class="grow">${esc(t("stage1"))}</span><button class="btn-x" id="stageOk" style="background:var(--soft)">${esc(t("gotIt"))}</button></div>`;
  return b;
}
function changeLine(c) {
  const day = T.wd[c.weekday] || "";
  if (c.kind === "moved") return t("chgMoved", { day, cls: c.className, from: c.from, to: c.to });
  if (c.kind === "added") return t("chgAdded", { day, cls: c.className, time: c.to });
  if (c.kind === "removed") return t("chgRemoved", { day, cls: c.className, time: c.from });
  if (c.kind === "renamed") return t("chgRenamed", { from: c.from, cls: c.className });
  return t("chgTeacher", { day, cls: c.className, time: c.to, from: c.from, to: c.teacher });
}
function wireStatus() {
  const b = $("#refreshBtn"); if (!b) return;
  b.onclick = () => (((S.st && S.st.auth) || {}).loggedIn === false ? signIn() : refreshAll(true));
}
function wireHeader(p) {
  const sw = $("#autoSw", p);
  if (sw) sw.onclick = async () => {
    const next = !(cfg().autoBook !== false);
    sw.classList.toggle("on", next); sw.setAttribute("aria-checked", next);
    await send({ cmd: "updateConfig", config: { autoBook: next } });
    await reloadState(); renderLessons(p);
    toast(next ? t("autoOnToast") : t("autoOffToast"));
  };
  const so = $("#soBtn", p); if (so) so.onclick = signIn;
  const fb = $("#fullBtn", p); if (fb) fb.onclick = () => K.openFull();
  wireStatus();
  const ok = $("#chgOk", p); if (ok) ok.onclick = async () => { await send({ cmd: "dismissScheduleChanges" }); S.changes = []; renderLessons(p); };
  const st = $("#stageOk", p); if (st) st.onclick = () => { ls.set("stage1Seen", true); renderLessons(p); };
  if (typeof wireReviewBanners === "function") wireReviewBanners(p);
  if (typeof wireStoryFloat === "function") wireStoryFloat(p);
}

// ---- My lessons ------------------------------------------------------------------------
function renderLessons(p) {
  const keepScroll = $(".scroll", p) ? $(".scroll", p).scrollTop : 0;
  const wasView = renderLessons.view, flip = wasView === S.view && S.view === "agenda" ? Motion.keep(p, ".card, .dayh") : null, segFrom = wasView && wasView !== S.view && Motion.rectOf($(".seg button.on", p));
  renderLessons.view = S.view;
  p.innerHTML = headerHtml() + bannersHtml() + `
    <div class="row-ctl"><div class="seg" role="tablist"><button data-v="agenda" class="${S.view === "agenda" ? "on" : ""}">${esc(t("agenda"))}</button><button data-v="month" class="${S.view === "month" ? "on" : ""}">${esc(t("month"))}</button></div>
      <span class="tb-acts"><button class="btn soft small" id="slotsBtn" aria-label="${esc(t("weeklySlotsN", { n: weeklyRules().length }))}">${ICON.repeat.replace('class="i"', 'class="i" style="width:16px;height:16px"')}<span>${esc(t("slotsShort"))}</span><span class="cnt">${weeklyRules().length}</span></button>
      <button class="btn soft small icon" id="inviteBtn" aria-label="${esc(ivT("sendTitle"))}">${ICON.share}</button></span></div>
    <div class="scroll" id="lessonsScroll"><div class="ptr"></div><div class="pad" id="lessonsBody"></div></div>
    <button class="fab" id="fab">${ICON.plus.replace('class="i"', 'class="i" style="width:16px;height:16px;stroke-width:2.5"')}${esc(t("addLesson"))}</button>${typeof reviewFloatHtml === "function" ? reviewFloatHtml() || storyFloatHtml() : ""}`;   // one balloon at a time, the log first
  wireHeader(p);
  // A new view starts at its top (Month's title and arrows), not at the old view's scroll.
  on(p, ".seg [data-v]", "click", (e, b) => { if (S.view === b.dataset.v) return; S.view = b.dataset.v; ls.set("view", S.view); $(".scroll", p).scrollTop = 0; renderLessons(p); });
  $("#slotsBtn", p).onclick = openSlots;
  $("#inviteBtn", p).onclick = () => openInviteCompose();
  $("#fab", p).onclick = () => openAdd();
  const body = $("#lessonsBody", p);
  if (S.view === "agenda") renderAgenda(body); else renderMonth(body);
  if (!Motion.on()) body.firstElementChild && body.firstElementChild.classList.add("anim-lift");
  $(".scroll", p).scrollTop = keepScroll;
  if (flip) flip(p);
  else if (segFrom) { Motion.pill(segFrom, $(".seg button.on", p)); Motion.shared([], [body], S.view === "month" ? 1 : -1); }
  pullToRefresh($(".scroll", p));
}
// Repaints only the header status (refresh start/end, and once a minute for "n min ago").
function renderLessonsChrome() {
  const b = $("#refreshBtn"); if (!b) return;
  const w = document.createElement("div"); w.innerHTML = hdrStatusHtml();
  b.replaceWith(w.firstElementChild); wireStatus();
}
setInterval(() => { if (!S.refreshing) renderLessonsChrome(); }, 60e3);
const weeklyRules = () => ((S.st && S.st.targets) || []).filter(x => x.mode === "weekly" || x.mode === "date");

function renderAgenda(body) {
  const today = todayStr(), to = addDays(today, 13);
  const wrap = h(`<div></div>`);
  // Last check + refresh live in the header status (top bar option B, 7 Dec 2026).
  if (S.loading) { wrap.insertAdjacentHTML("beforeend", `<div class="dayh"><span>&nbsp;</span></div><div class="skel"></div><div class="skel"></div><div class="skel"></div>`); body.appendChild(wrap); return; }
  const by = buildLessons(today, to);
  let any = false;
  for (let d = today; d <= to; d = addDays(d, 1)) {
    const list = (by[d] || []).filter(L => !L.ended);
    if (!list.length && d !== today) continue;
    any = any || list.length > 0;
    const label = d === today ? t("today") + " · " + dm(d) : d === addDays(today, 1) ? t("tomorrow") + " · " + dm(d) : wdName(d) + " " + dm(d);
    // An empty today is one line: "TODAY · 6/12 · No lessons".
    const none = list.length ? "" : ` <span class="none">· ${esc(t((by[d] || []).length ? "noneLeftToday" : "noneToday"))}</span>`;
    wrap.appendChild(h(`<div class="dayh"><span>${esc(label)}${none}</span>${typeof seasonMarkHtml === "function" ? seasonMarkHtml(d) : ""}</div>`));
    list.forEach(L => wrap.appendChild(cardEl(L)));
  }
  if (!any) wrap.appendChild(h(`<div class="empty">${esc(weeklyRules().length ? t("agendaEmpty") : t("agendaEmptyNoSlots"))}</div>`));
  body.appendChild(wrap);
}
// Agenda card, option B (signed 6 Dec 2026): technical details only, then
// Participants (with count), Lesson info and ⋯. The plan text lives behind
// Lesson info; Cancel, Skip, Make weekly and the rest live behind ⋯.
function cardEl(L) {
  const s = STYLE[L.state] || STYLE.will;
  const el = h(`<div class="card${L.state === "skipped" ? " skr" : ""}" data-k="${esc(L.date + " " + L.time + " " + L.className)}" style="--edge:${s.edge}">
    <button class="cbody">
      <span class="t"><span>${esc(L.time + " " + String(L.className).toUpperCase())}</span><span class="pill" style="background:${s.bg};color:${s.fg}">${esc(t("st_" + L.state))}</span></span>
      ${L.teacher ? `<span class="meta">${ICON.user}<bdi>${esc(L.teacher)}</bdi></span>` : ""}
      <span class="meta">${ICON.clock}<bdi>${esc(lessonInfoLine(L))}</bdi></span>
      ${L.weekly ? `<span class="meta">${ICON.repeat}<span>${esc(recurLine(L))}</span></span>` : ""}
      ${L.rule && L.rule.friend != null ? `<span class="meta friend">${ICON.people}<span>${esc(L.rule.friend ? ivT("withFriend", { n: L.rule.friend }) : ivT("withAnon"))}</span></span>` : ""}
    </button>
    <div class="cacts">
      <button class="cbtn ppl">${ICON.people}<span class="n">${esc(t("participants"))}</span></button>
      <button class="cbtn inf">${ICON.doc}<span>${esc(t("lessonInfo"))}</span></button>
      <button class="cbtn more" aria-label="${esc(t("moreActions"))}">${ICON.more}</button>
    </div></div>`);
  if (!L.past) countFor(L).then(info => {
    if (!info || !el.isConnected) return;
    const reg = info.registered != null ? info.registered : (info.participants || []).length;
    $(".ppl .n", el).textContent = info.registered_max != null ? reg + "/" + info.registered_max : String(reg);
    $(".ppl", el).setAttribute("aria-label", t("participants") + " " + $(".ppl .n", el).textContent);
  });
  // Weekly repeat (signed 14 Dec 2026): today's booked lesson shows last time → today per lift.
  if (!L.ended && L.date === todayStr() && (L.state === "booked" || L.state === "onboost") && typeof repeatLine === "function") repeatLine(L, el);
  $(".cbody", el).onclick = () => openLesson(L, null, "info");
  $(".inf", el).onclick = () => openLesson(L, null, "info");
  $(".more", el).onclick = () => openLesson(L, null, "more");
  $(".ppl", el).onclick = () => openParticipants(L, openLesson(L, null, "more"));
  return el;
}
// Weekly cards: "Every Tuesday 19:00". One-time cards have no line (Philip,
// 6-7 Dec 2026: less text in the Agenda; the counts and the ⛔ left the card,
// the dates the plan doesn't cover show in Lesson info instead).
function recurLine(L) {
  if (!L.weekly) return t("oneTime");
  return t("everyAt", { wd: wdName(L.date), time: L.time });
}
// Later dates of this weekly slot that the subscription won't cover.
function blockedDates(L) {
  const occ = (L.rule && S.plan && S.plan.byRule && S.plan.byRule[L.rule.id]) || [];
  return occ.filter(o => (o.status === "limit" || o.status === "daily") && o.date >= L.date).map(o => o.date).sort();
}
// Participant counts for the cards, two studio calls at a time.
const countQueue = [];
let countBusy = 0;
function countFor(L) {
  return new Promise(res => { countQueue.push([L, res]); pumpCounts(); });
}
function pumpCounts() {
  while (countBusy < 2 && countQueue.length) {
    const [L, res] = countQueue.shift(); countBusy++;
    classInfo(L).then(r => res(r), () => res(null)).finally(() => { countBusy--; pumpCounts(); });
  }
}
// ---- lesson plans (the description posted with each lesson) ----------------------------
const planCache = new Map();
const planQueue = [];
let planBusy = 0;
function planFor(L) {
  const k = L.date + " " + L.time + " " + L.className;
  if (planCache.has(k)) return planCache.get(k);
  const ml = muscleFor(L.date, L.time, L.className, L.startAt);
  const cap = ml && S.muscle.lessons.find(x => x.date === L.date && x.time === L.time && sameName(x.className, L.className));
  const pr = cap ? Promise.resolve({ ok: true, published: true, text: cap.text, headerDate: null })
    : new Promise(res => { planQueue.push([{ cmd: "lessonPlan", date: L.date, time: L.time, className: L.className, classId: L.classId || null }, res]); pumpPlans(); });
  pr.then(p => { if (!p || !p.ok) planCache.delete(k); });
  planCache.set(k, pr);
  return pr;
}
function pumpPlans() {
  while (planBusy < 2 && planQueue.length) {
    const [msg, res] = planQueue.shift(); planBusy++;
    send(msg).then(r => res(r), () => res(null)).finally(() => { planBusy--; pumpPlans(); });
  }
}
function planMuscles(L, p) {
  if (!p || !p.text || !window.MusclePanel) return null;
  planMuscles.c = planMuscles.c || new Map();
  const k = L.date + "|" + p.text.length + "|" + p.text.slice(0, 40);
  if (!planMuscles.c.has(k)) planMuscles.c.set(k, MusclePanel.parse(p.text, p.headerDate || L.date));
  return planMuscles.c.get(k);
}
const bodySex = () => (S.muscle && S.muscle.body && S.muscle.body.sex) || "neutral";

// Agenda and Month both pull to refresh (14 Dec 2026). A sideways swipe on the
// Month grid changes the month instead, so a gesture that starts sideways never pulls.
function pullToRefresh(sc) {
  const ptr = $(".ptr", sc); if (!ptr) return;
  let y0 = null, x0 = 0, dy = 0;
  sc.addEventListener("touchstart", e => { y0 = sc.scrollTop <= 0 ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; }, { passive: true });
  sc.addEventListener("touchmove", e => {
    if (y0 == null) return;
    const dx = Math.abs(e.touches[0].clientX - x0), ny = e.touches[0].clientY - y0;
    if (!dy && dx > 6 && dx > ny) { y0 = null; ptr.style.height = "0"; return; }
    dy = Math.max(0, ny);
    if (dy > 0) { ptr.classList.add("pulling"); ptr.style.height = Math.min(70, dy * 0.5) + "px"; ptr.textContent = dy * 0.5 > 56 ? t("releaseToRefresh") : t("pullToRefresh"); }
  }, { passive: true });
  sc.addEventListener("touchend", () => {
    if (y0 == null) return;
    ptr.classList.remove("pulling");
    if (dy * 0.5 > 56) { ptr.innerHTML = `<span class="spin"></span>`; ptr.style.height = "40px"; refreshAll(true).finally(() => { ptr.style.height = "0"; }); }
    else ptr.style.height = "0";
    y0 = null;
  });
}

// ---- Month -----------------------------------------------------------------------------
function renderMonth(body) {
  const today = todayStr();
  if (!S.month) S.month = today.slice(0, 7);
  const [y, m] = S.month.split("-").map(Number);
  const first = `${y}-${pad(m)}-01`;
  const startGrid = addDays(first, -wdOf(first));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${y}-${pad(m)}-${pad(lastDay)}`;
  const endGrid = addDays(last, 6 - wdOf(last));
  if (startGrid <= today && S.history == null) loadHistory().then(() => { if (S.view === "month" && S.tab === "lessons") renderTab("lessons"); });
  const by = buildLessons(startGrid, endGrid);
  const chgWd = new Set(S.changes.map(c => c.weekday));
  const title = new Intl.DateTimeFormat(LOCALE(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
  const wrap = h(`<div>
    <div class="mhead"><span class="mtl"><b>${esc(title)}</b>${monthCount(by, today, first, last)}</span><span class="mnav"><button class="iconbtn" data-mv="-1" aria-label="${esc(t("prevMonth"))}">${ICON.left}</button><button class="iconbtn" data-mv="1" aria-label="${esc(t("nextMonth"))}">${ICON.right}</button></span></div>
    <div class="mgrid-wrap"><div class="mgrid">
      ${T.wds.map(w => `<div class="wdh">${esc(w)}</div>`).join("")}
    </div></div>
    <div class="dayl"></div></div>`);
  // Month A (approved 3 Dec 2026): the grid marks days with colour bars; the
  // chosen day's lessons are listed underneath at full size.
  // Skipped dates (option A, 12 Dec 2026): a striped bar, and a striped edge with
  // the name crossed out on rows and Agenda cards (.sk / .skr in app.css), so a
  // date that won't happen never looks like the grey "Not posted" lesson.
  if (!S.mSel || S.mSel.slice(0, 7) !== S.month) S.mSel = today.slice(0, 7) === S.month ? today : first;
  const grid = $(".mgrid", wrap);
  for (let d = startGrid; d <= endGrid; d = addDays(d, 1)) {
    const list = by[d] || [];
    const isChg = d >= today && chgWd.has(wdOf(d)) && d <= addDays(today, 21);
    const cell = h(`<button class="cell ${d.slice(0, 7) !== S.month ? "other" : ""} ${d === today ? "today" : ""} ${d === S.mSel ? "sel" : ""} ${typeof seasonCellClass === "function" ? seasonCellClass(d) : ""}" data-d="${d}" aria-label="${esc(wdName(d) + " " + dm(d))}">
      <span class="n">${+d.slice(8)}${isChg ? `<span class="cd"></span>` : ""}</span>
      <span class="bars">${list.slice(0, 3).map(L => { const s = STYLE[L.state] || STYLE.will; return L.state === "open" || L.state === "unpub" ? `<i style="box-shadow:inset 0 0 0 2px ${s.edge}"></i>` : L.state === "skipped" ? `<i class="sk"></i>` : `<i style="background:${s.edge}"></i>`; }).join("")}</span>
    </button>`);
    grid.appendChild(cell);
  }
  const drawDay = () => {
    const d = S.mSel, list = by[d] || [], box = $(".dayl", wrap);
    box.innerHTML = `<div class="dayl-h"><span>${esc((d === today ? t("today") + " · " : "") + wdName(d) + " " + dm(d))}${typeof seasonMarkHtml === "function" ? seasonMarkHtml(d) : ""}</span><button class="btn soft small" data-sched>${esc(t("daySchedule"))}</button></div>`;
    if (!list.length) box.appendChild(h(`<div class="none">${esc(t("mNone"))}</div>`));
    list.forEach(L => {
      const s = STYLE[L.state] || STYLE.will;
      const row = h(`<button class="row${L.state === "skipped" ? " skr" : ""}" style="--edge:${s.edge}"><span class="grow"><b>${esc(L.time + " " + String(L.className).toUpperCase())}</b><span class="m">${esc([L.teacher, L.weekly ? t("everyWd", { wd: wdName(d) }) : ""].filter(Boolean).join(" · "))}</span></span><span class="pill" style="background:${s.bg};color:${s.fg}">${esc(t("st_" + L.state))}</span></button>`);
      row.onclick = () => openLesson(L);
      box.appendChild(row);
    });
    $("[data-sched]", box).onclick = () => openDay(d);
  };
  drawDay();
  body.appendChild(wrap);
  on(wrap, "[data-mv]", "click", (e, b) => moveMonth(+b.dataset.mv));
  on(wrap, ".cell", "click", (e, c) => {
    if (c.dataset.d === S.mSel) { openDay(c.dataset.d); return; }
    const later = c.dataset.d > S.mSel ? 1 : -1;
    S.mSel = c.dataset.d;
    grid.querySelectorAll(".cell.sel").forEach(x => x.classList.remove("sel")); c.classList.add("sel");
    drawDay(); Motion.rowsIn($(".dayl", wrap), later);
  });
  swipeMonths($(".mgrid-wrap", wrap), grid);
}
// "12 lessons ahead · 3 skipped" under the month name (12 Dec 2026): counts from today to the
// month's end, so a skipped date or a lesson the plan can't cover is never counted as a lesson.
const NOT_HAPPENING = new Set(["skipped", "paused", "limit", "limitm", "full", "ended"]);
function monthCount(by, today, first, last) {
  let n = 0, k = 0;
  for (let d = first > today ? first : today; d <= last; d = addDays(d, 1))
    (by[d] || []).forEach(L => { if (L.ended || L.past) return; if (L.state === "skipped") k++; else if (!NOT_HAPPENING.has(L.state)) n++; });
  if (!n && !k) return "";
  return `<small class="mcnt">${esc([n === 1 ? t("mAhead1") : t("mAhead", { n }), k ? t("mSkipped", { n: k }) : ""].filter(Boolean).join(" · "))}</small>`;
}
function moveMonth(n) {
  const [y, m] = S.month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  S.month = d.toISOString().slice(0, 7);
  renderTab("lessons");
  const g = $(".mgrid"); if (g && !reduced()) { g.style.setProperty("--dir", (document.dir === "rtl" ? -1 : 1) * n); g.classList.add("anim-x"); }
}
function swipeMonths(area, grid) {
  let x0 = null, y0 = 0, dx = 0, lock = null;
  area.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; lock = null; }, { passive: true });
  area.addEventListener("touchmove", e => {
    if (x0 == null) return;
    dx = e.touches[0].clientX - x0; const dy = e.touches[0].clientY - y0;
    if (!lock) lock = Math.abs(dx) > Math.abs(dy) + 6 ? "x" : (Math.abs(dy) > 10 ? "y" : null);
    if (lock === "x") { grid.style.transition = "none"; grid.style.transform = `translateX(${dx}px)`; grid.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / 600)); }
  }, { passive: true });
  area.addEventListener("touchend", () => {
    if (x0 == null) return;
    const rtl = document.dir === "rtl";
    if (lock === "x" && Math.abs(dx) > 60) { moveMonth((dx < 0) !== rtl ? 1 : -1); }
    else { grid.style.transition = "transform .2s var(--ease-out), opacity .2s"; grid.style.transform = ""; grid.style.opacity = ""; }
    x0 = null;
  });
}
async function loadHistory() {
  if (S.history) return S.history;
  if (loadHistory.p) return loadHistory.p;
  // Saved history first (instant); only when nothing is saved yet, wait for BoostApp.
  loadHistory.p = (async () => {
    const saved = await send({ cmd: "getHistory", cachedOnly: true }).catch(() => null);
    if (saved && Array.isArray(saved.records) && saved.records.length) {
      // Then the newest from BoostApp in the background; redraw only if something changed.
      const sig = (rs) => rs.map(r => `${r.date}|${r.time}|${r.className}|${r.status}`).join(";");
      send({ cmd: "getHistory" }).then(r => {
        if (!r || !Array.isArray(r.records) || !S.history || sig(r.records) === sig(S.history)) return;
        S.history = r.records;
        if (S.tab !== "history") renderCurrentTab();
      }).catch(() => {});
      return saved.records;
    }
    const r = await send({ cmd: "getHistory" }).catch(() => null);
    return (r && r.records) || [];
  })().then(recs => { S.history = recs; loadHistory.p = null; return recs; });
  return loadHistory.p;
}

// ---- Lesson sheet --------------------------------------------------------------------
function openLesson(L, layer, mode) {
  mode = mode || "all"; // "info": plan only · "more": actions only · "all": both (Month)
  const s = STYLE[L.state] || STYLE.will;
  const el = h(`<div>
    <div class="sh-t"><b>${esc(L.time + " " + L.className)}</b><span class="pill" style="background:${s.bg};color:${s.fg}">${esc(t("st_" + L.state))}</span></div>
    <div class="sh-sub">${esc(wdName(L.date) + " " + dm(L.date) + (L.teacher ? " · " + L.teacher : ""))}</div>
    <div class="sh-sub" style="margin-bottom:6px">${esc(lessonInfoLine(L))}</div>
    ${L.weekly && blockedDates(L).length ? `<div class="warnbox" style="margin:4px 0 8px">⛔ ${esc(t("slotBlocked", { dates: blockedDates(L).map(dm).join(", ") }))}</div>` : ""}
    <div class="mus"></div><div class="acts"></div></div>`);
  if (!L.past && mode !== "more") {
    const m = $(".mus", el);
    m.innerHTML = `<div class="sect">${esc(t("musclesAndPlan"))}</div><div class="skel" style="height:56px"></div>`;
    planFor(L).then(p => {
      if (!p || !p.ok) { m.innerHTML = `<div class="sect">${esc(t("lessonPlan"))}</div><div class="note">${esc(t("couldNotLoad"))}</div>`; return; }
      if (!p.text) { m.innerHTML = `<div class="sect">${esc(t("lessonPlan"))}</div><div class="note">${esc(t(p.published ? "planEmpty" : "planWithLesson"))}</div>`; return; }
      const pm = planMuscles(L, p);
      m.innerHTML = `<div class="sect">${esc(t(pm ? "musclesAndPlan" : "lessonPlan"))}</div>`;
      if (p.headerDate && p.headerDate !== L.date) m.appendChild(h(`<div class="note">${esc(t("planDated", { date: dm(p.headerDate) }))}</div>`));
      if (pm) { const host = h(`<div></div>`); m.appendChild(host); MusclePanel.panel(host, pm, { sex: bodySex(), compact: true, list: false, style: (S.muscle && S.muscle.mapStyle) || "classic" }); }
      // The studio's own description (formatted, with its links) is the plan.
      const desc = h(`<div class="desc plan-desc"></div>`);
      desc.textContent = p.text;
      m.appendChild(desc);
      classInfo(L).then(info => {
        if (!info || !info.description || !desc.isConnected) return;
        desc.innerHTML = sanitizeHtml(info.description);
        desc.querySelectorAll("a").forEach(a => a.addEventListener("click", e => { e.preventDefault(); openLink(a.href, a.textContent); }));
      });
    });
  }
  const acts = mode === "info" ? [] : lessonActions(L).filter(a => !(mode === "more" && a.count));
  const box = $(".acts", el);
  acts.forEach(a => {
    const b = h(`<button class="act ${a.danger ? "danger" : ""}"><span class="grow"><span class="lb">${esc(a.label)}</span>${a.sub ? `<span class="sub">${esc(a.sub)}</span>` : ""}</span>${a.val ? `<span class="val">${esc(a.val)}</span>` : ""}</button>`);
    if (a.count) classInfo(L).then(info => { const v = $(".val", b); if (!v) return; if (!info) { v.remove(); return; }
      const reg = info.registered != null ? info.registered : (info.participants || []).length; v.textContent = info.registered_max != null ? reg + "/" + info.registered_max : String(reg); });
    b.onclick = () => a.run(sheet, b);
    box.appendChild(b);
  });
  const sheet = layer || openSheet(el);
  if (layer) layer.set(el);
  return sheet;
}
function lessonActions(L) {
  const tg = L.rule, info = L.info || {};
  const A = {
    participants: { label: t("participants"), sub: "", val: "…", count: true, run: (sh) => openParticipants(L, sh) },
    info: { label: t("lessonInfo"), sub: t("lessonInfoSub"), run: (sh) => openInfo(L, sh) },
    slots: { label: t("weeklySlots"), sub: t("slotsSub"), run: (sh) => { sh.close(); openSlots(); } },
    once: { label: t("onlyOnce"), sub: t("onlyOnceSub", { date: dm(L.date) }), run: (sh) => act(sh, { cmd: "setRecurrence", id: tg.id, recurrence: "once" }, t("onlyOnceToast", { cls: L.className, date: dm(L.date), wd: wdName(L.date) })) },
    remove: { label: t("removeSlot"), sub: t("everyWd", { wd: wdName(L.date) }), danger: true, run: async (sh) => {
      if (!(await confirmSheet(t("removeQ"), t("everyAt", { wd: wdName(L.date), time: L.time }) + " · " + L.className, t("remove"), true))) return;
      act(sh, { cmd: "removeTarget", id: tg.id }, t("removedToast", { cls: L.className, wd: wdName(L.date) })); } },
    cancelSite: { label: t("cancelOnSite"), sub: t("cancelOnSiteSub"), danger: true, run: () => { if (K) K.openUrl(SITE + "/Home.php?GetUrl=" + encodeURIComponent(cfg().getUrl || "")); } },
    cancel: { label: t("cancelLesson"), sub: "", danger: true, run: async (sh, b) => {
      if (!(await confirmSheet(t("cancelQ"), L.time + " " + L.className + " · " + wdName(L.date) + " " + dm(L.date), t("cancelLesson"), true))) return;
      busy(b); const r = await send({ cmd: "cancelRegistration", actId: L.reg.bookingActId });
      if (r && r.ok) { sh.close(); toast(t("cancelledToast")); refreshAll(false); } else { unbusy(b); toast("⚠️ " + ((r && r.msg) || t("failed"))); } } },
    skip: { label: t("skipDate"), sub: t("skipDateSub"), run: (sh) => act(sh, { cmd: "skipDate", id: tg.id, date: L.date }, t("skippedToast", { wd: wdShort(L.date), date: dm(L.date) })) },
    unskip: { label: t("unskip"), sub: t("unskipSub"), run: (sh) => act(sh, { cmd: "unskipDate", id: tg.id, date: L.date }, t("unskippedToast", { wd: wdShort(L.date), date: dm(L.date) })) },
    resume: { label: t("resumeSlot"), sub: t("everyWd", { wd: wdName(L.date) }), run: (sh) => act(sh, { cmd: "toggleTarget", id: tg.id, enabled: true }, t("resumedToast")) },
    move: { label: t("moveRule", { time: ((info.movedTo || [])[0] || {}).time || "" }), sub: ((info.movedTo || [])[0] || {}).teacher || "", run: (sh) => act(sh, { cmd: "moveTarget", id: tg.id, time: ((info.movedTo || [])[0] || {}).time }, t("movedToast", { wd: wdName(L.date), cls: L.className, time: ((info.movedTo || [])[0] || {}).time })) },
    book: { label: t("bookNow"), sub: info.status === "open" ? t("regOpen") : "", run: async (sh, b) => {
      busy(b); const r = await send({ cmd: "bookNow", id: tg.id });
      sh.close();
      if (r && r.ok) seasonToast(t("bookedToast", { cls: L.className, date: dm(L.date), time: L.time }));
      else if (r && r.kind === "waitlisted") toast(t("waitlistToast"));
      else if (r && r.kind === "limit") toast(t("limitToast"));
      else toast("⚠️ " + ((r && r.msg) || t("failed")));
      refreshAll(false); } },
    invite: { label: ivT("sendTitle"), sub: "", run: (sh) => { sh.close(); openInviteCompose({ date: L.date, time: L.time, className: L.className, classId: L.classId || null }); } },
    repeat: { label: typeof rp === "function" ? rp("todayPlan") : "", sub: typeof rp === "function" ? rp("todayPlanSub") : "", run: (sh) => { sh.close(); openTodayPlan(L); } },
    log: { label: t("logWorkout"), sub: t("logWorkoutSub"), run: async (sh, b) => {
      busy(b); const r = await send({ cmd: "workoutStart", date: L.date, time: L.time, className: L.className, startAt: L.startAt || null });
      sh.close();
      if (r && r.ok && typeof openReview === "function") openReview(r.key); else toast("⚠️ " + t("failed")); } },
    weekly: { label: t("makeWeekly"), sub: t("everyWd", { wd: wdName(L.date) }), run: (sh) => (tg && tg.recurrence === "once")
      ? act(sh, { cmd: "setRecurrence", id: tg.id, recurrence: "weekly" }, t("weeklyToast", { cls: L.className, wd: wdName(L.date), time: L.time }))
      : act(sh, { cmd: "addSlot", slot: { weekday: wdOf(L.date), time: L.time, className: L.className } }, t("weeklyToast", { cls: L.className, wd: wdName(L.date), time: L.time })) },
  };
  const canCancel = L.reg && L.reg.bookingActId;
  const weeklyRule = tg && tg.mode === "weekly";
  const list = {
    booked: ["participants", L.weekly ? "once" : null, tg ? "slots" : null, canCancel ? "cancel" : "cancelSite"],
    will: ["skip", L.weekly ? "once" : null, "slots", weeklyRule ? "remove" : null],
    manual: [info.status === "open" ? "book" : null, "skip", "slots"],
    full: ["slots"],
    limit: ["skip", "slots"],
    limitm: ["slots"],
    unpub: ["skip", L.weekly ? "once" : null, "slots", weeklyRule ? "remove" : null],
    skipped: ["unskip"],
    paused: ["resume", "slots"],
    waiting: ["slots"],
    onboost: ["participants", "weekly", canCancel ? "cancel" : "cancelSite"],
    open: ["book", L.weekly ? null : "weekly", "participants"],
    moved: ["move", "slots"],
    ended: [recent(L.date) ? "log" : null, "participants"],
    attended: [recent(L.date) ? "log" : null],
  }[L.state] || ["participants"];
  if (!L.ended && !L.past && L.state !== "skipped") list.push("invite");
  if (!L.ended && L.date === todayStr() && (L.state === "booked" || L.state === "onboost") && typeof openTodayPlan === "function") list.unshift("repeat");
  return list.filter(Boolean).map(k => A[k]).filter(a => !(a === A.participants || a === A.info) || true);
}
// A lesson of the last week can still get its workout logged (Lesson › Log workout).
function recent(date) { const d = (Date.now() - new Date(date + "T12:00:00").getTime()) / 864e5; return d >= -1 && d <= 7; }
function busy(b) { if (!b) return; b.disabled = true; b.dataset.label = b.innerHTML; b.insertAdjacentHTML("beforeend", `<span class="spin"></span>`); }
function unbusy(b) { if (!b) return; b.disabled = false; if (b.dataset.label) b.innerHTML = b.dataset.label; }
async function act(sheet, msg, okText) {
  const r = await send(msg);
  if (sheet) sheet.close();
  if (r && r.error) { toast("⚠️ " + r.error); return r; }
  if (msg.cmd === "addSlot" && r && r.added) toast(addedToast(r.added, okText)); else toast(okText);
  S.schedule = null;
  await refreshAll(false);
  return r;
}
function addedToast(a, fallback) {
  if (a.kind === "already") return t("alreadyToast");
  if (a.status === "full") return t("fullToast");
  let m = fallback;
  if (a.status === "waiting" && a.openAt) { const p = studioParts(a.openAt); m += " " + t("opensToast", { wd: wdShort(p.date), date: dm(p.date), time: p.time }); }
  if (a.sameDayWarning) m += " " + t("dayNote", { n: a.dailyLimit || 1 });
  return m;
}

// ---- Participants + Lesson info (inside the lesson sheet, with a back link) -------------
const infoCache = new Map();
async function classInfo(L) {
  let id = L.classId;
  if (!id) { // find the class at the studio that day
    const d = await dayClasses(L.date);
    const c = (d.classes || []).find(c => c.time === L.time && sameName(c.className, L.className)) || (d.classes || []).find(c => c.time === L.time);
    id = c && c.classId;
  }
  L.unpublished = !id;          // the studio hasn't put this lesson up yet
  if (!id) return null;
  if (infoCache.has(id)) return infoCache.get(id);
  const r = await send({ cmd: "classInfo", classId: id });
  const v = r && r.ok ? r.info : null;
  if (v) infoCache.set(id, v);
  return v;
}
function subPage(L, sheet, title, o = {}) {
  const el = h(`<div><button class="back">${backArrow()} ${esc(o.backLabel || (L.time + " " + L.className))}</button><div class="sh-t"><b>${esc(title)}</b><span class="right muted"></span></div><div class="content"><div class="skel" style="margin-top:12px"></div></div></div>`);
  $(".back", el).onclick = () => o.back ? o.back() : openLesson(L, sheet);
  sheet.set(el);
  return el;
}
async function openParticipants(L, sheet, o = {}) {
  const el = subPage(L, sheet, t("participants"), o);
  if (o.back) $(".sh-t", el).insertAdjacentHTML("afterend", `<div class="sh-sub">${esc(wdName(L.date) + " " + dm(L.date) + " · " + L.time + " " + L.className + (L.teacher ? " · " + L.teacher : ""))}</div>`);
  const info = await classInfo(L);
  const c = $(".content", el);
  if (!info) { c.innerHTML = `<p class="muted">${esc(t(L.unpublished ? "pplNotYet" : "couldNotLoad"))}</p>`; return; }
  const parts = info.participants || [], max = info.registered_max, reg = info.registered != null ? info.registered : parts.length;
  $(".right", el).textContent = t("registeredN", { r: reg, m: max != null ? max : "?" });
  const COLORS = ["#c9f3df", "#fde7c2", "#dbe9fb", "#f6d6e4", "#e6e0fa", "#d8f0f0"];
  c.innerHTML = `<div class="meter"><i style="width:${max ? Math.min(100, reg / max * 100) : 0}%"></i></div>
    ${parts.length ? `<div class="names">${parts.map((p, i) => `<button type="button" data-p="${i}"><span class="ini" style="background:${COLORS[i % COLORS.length]}">${esc(initials(p.name))}${photoUrl(p.image) ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${esc(photoUrl(p.image))}">` : ""}</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</span></button>`).join("")}</div>`
      : `<p class="muted">${esc(t("noNames"))}</p>`}
    ${(info.waitings || []).length ? `<div class="sect">${esc(t("waitlistN", { n: info.waitings.length }))}</div><div style="color:var(--text2)">${info.waitings.map((w, i) => esc((i + 1) + ". " + w.name)).join(" · ")}</div>` : ""}
    ${o.book && !(max != null && reg >= max) ? `<button class="btn primary big pbook" style="margin-top:14px">${esc(t("bookNow"))}</button>` : ""}
    <p class="muted small" style="margin:12px 0 0">${esc(t("namesNote"))}</p>`;
  if ($(".pbook", c)) $(".pbook", c).onclick = (e) => o.book(e.currentTarget);
  c.querySelectorAll(".names [data-p]").forEach(b => { b.onclick = () => openPerson(L, parts[+b.dataset.p], COLORS[+b.dataset.p % COLORS.length]); });
  if (parts.length) send({ cmd: "together" });   // read ahead, so a tapped card has its numbers sooner
  // A photo that fails to load leaves the initials underneath.
  c.querySelectorAll(".names .ini img").forEach(im => im.addEventListener("error", () => im.remove(), { once: true }));
}
// Participant photos (21 Dec 2026): getClassInfo's registered_list carries an
// `image` for members who uploaded one in BoostApp (about 1 in 10), e.g.
// https://app.boostapp.co.il/camera/uploads/small/<id>.jpg, 200×200, no sign-in
// needed. Only BoostApp's own https URLs are shown; anyone else keeps initials.
function photoUrl(u) {
  try { const x = new URL(String(u || "")); return x.protocol === "https:" && /(^|\.)boostapp\.co\.il$/.test(x.hostname) ? x.href : ""; }
  catch (e) { return ""; }
}
// Participant card (25 Dec 2026): tap a name for the bigger photo and the lessons
// you were both in. BoostApp keeps the same photo at 500×500 under /large/; the
// list's small one shows first and stays if there is no large one.
function openPerson(L, p, color) {
  const small = photoUrl(p.image), big = small.replace("/uploads/small/", "/uploads/large/");
  const mine = p.name && p.name === ((S.st && S.st.client) || {}).name;
  const day = (x) => `${wdShort(x.date)} ${dm(x.date)} · ${x.time} ${x.className}`;
  const el = h(`<div><div class="pc-pic" style="background:${color}"><span>${esc(initials(p.name))}</span>${small ? `<img alt="" referrerpolicy="no-referrer" src="${esc(small)}">` : ""}
      <button class="pc-x" aria-label="${esc(t("close"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    <div class="pc-b"><h2><bdi>${esc(p.name)}</bdi></h2><div class="pc-sub">${esc(day(L))}</div><div class="pc-tg" role="status"></div></div></div>`);
  const back = document.activeElement;
  const layer = openSheet(el, { onClose: () => { if (back && back.isConnected) back.focus({ preventScroll: true }); } });
  layer.el.classList.add("pcard"); layer.el.setAttribute("aria-label", p.name || t("participants")); layer.el.tabIndex = -1;
  layer.el.previousElementSibling.classList.add("pcard-scrim");
  layer.el.focus({ preventScroll: true });
  $(".pc-x", el).onclick = () => layer.close();
  const im = $(".pc-pic img", el);
  if (im) {
    im.addEventListener("error", () => im.remove(), { once: true });
    if (big !== small) { const hi = new Image(); hi.referrerPolicy = "no-referrer"; hi.onload = () => { im.src = big; }; hi.src = big; }
  }
  const box = $(".pc-tg", el);
  if (mine) { box.innerHTML = `<p class="pc-note">${esc(t("pc_you"))}</p>`; return layer; }
  if (p.id == null) return layer;
  box.innerHTML = `<div class="skel" style="height:56px"></div>`;
  send({ cmd: "together", memberId: p.id, date: L.date, time: L.time }).then(r => {
    if (!el.isConnected) return;
    const note = (k, v) => `<p class="pc-note">${esc(t(k, v))}</p>`;
    if (!r || !r.ok || (!r.checked && r.failed)) { box.innerHTML = note("couldNotLoad"); return; }
    const row = (k, x) => x ? `<div class="pc-row"><span>${esc(t(k))}</span><b>${esc(day(x))}</b></div>` : "";
    const rows = row("pc_last", r.last) + row("pc_next", r.next), top = r.types.length ? r.types[0].n : 1;
    box.innerHTML = (r.n ? `<div class="pc-n"><b>${r.n}</b><span>${esc(t(r.n === 1 ? "pc_one" : "pc_many"))}<small>${esc(t("pc_since", { date: dm(r.since) + "/" + r.since.slice(2, 4) }))}</small></span></div>
        ${r.n > 1 ? `<div class="pc-ty">${r.types.slice(0, 4).map(x => `<span dir="auto">${esc(x.name)}</span><i><u style="width:${Math.round(x.n / top * 100)}%"></u></i><b>${x.n}</b>`).join("")}</div>` : ""}`
      : r.checked ? note("pc_none", { date: dm(r.since) + "/" + r.since.slice(2, 4) }) : note("pc_empty"))
      + (rows ? `<div class="pc-rows">${rows}</div>` : "")
      + (r.failed ? note("pc_part") : "") + `<p class="pc-why">${esc(t("pc_why"))}</p>`;
  });
  return layer;
}
function sanitizeHtml(html) {
  const doc = document.implementation.createHTMLDocument("");
  doc.body.innerHTML = html || "";
  doc.querySelectorAll("script, style, iframe, object, embed, form").forEach(n => n.remove());
  doc.querySelectorAll("*").forEach(n => {
    [...n.attributes].forEach(a => { if (/^on/i.test(a.name) || (a.name === "href" && /^\s*javascript:/i.test(a.value))) n.removeAttribute(a.name); });
    if (n.style) ["color", "background", "background-color", "font-family", "font-size"].forEach(p => n.style.removeProperty(p));
  });
  return doc.body.innerHTML;
}
// ---- YouTube demos: floating mini-player (option B, signed 6 Dec 2026) ----------------
// Links in a lesson's description that point at a YouTube video play in a small
// window that floats over the app (drag it, enlarge it, close it) instead of
// leaving for YouTube. youtube-nocookie.com embed. When the owner forbids
// embedding (player error 101/150/153), the window says so and offers YouTube.
function ytInfo(u) {
  try {
    const x = new URL(u), host = x.hostname.replace(/^(www|m)\./, "");
    let id = null;
    if (host === "youtu.be") id = x.pathname.slice(1).split("/")[0];
    else if (/^(youtube\.com|youtube-nocookie\.com|music\.youtube\.com)$/.test(host)) {
      if (x.pathname === "/watch") id = x.searchParams.get("v");
      else { const m = /^\/(?:shorts|embed|live|v)\/([\w-]+)/.exec(x.pathname); if (m) id = m[1]; }
    }
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    const t = x.searchParams.get("t") || x.searchParams.get("start") || "";
    const tm = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
    const start = tm ? (+(tm[1] || 0)) * 3600 + (+(tm[2] || 0)) * 60 + (+(tm[3] || 0)) : 0;
    return { id, start };
  } catch (e) { return null; }
}
function openLink(href, label) {
  const yt = ytInfo(href);
  if (yt) { miniPlayer(yt, href, label); return; }
  if (K) K.openUrl(href); else window.open(href, "_blank");
}
let mini = null;
function miniPlayer(yt, href, label) {
  if (mini) mini.close();
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.id)}?autoplay=1&playsinline=1&fs=0&rel=0&modestbranding=1&enablejsapi=1${yt.start ? "&start=" + yt.start : ""}&origin=${encodeURIComponent(location.origin)}`;
  const el = h(`<div class="ytmini" role="dialog" aria-label="${esc(t("ytVideo"))}">
    <div class="ytbar"><span class="ytgrip" aria-hidden="true"></span><span class="yttitle">${esc(/^\s*(https?:|www\.)/i.test(label || "") || !String(label || "").trim() ? t("ytVideo") : String(label).trim().slice(0, 60))}</span>
      <button class="ytb" data-y="big" aria-label="${esc(t("ytBigger"))}">${YTI.big}</button>
      <button class="ytb" data-y="close" aria-label="${esc(t("ytClose"))}">${YTI.x}</button></div>
    <div class="ytvid"><iframe src="${esc(src)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" title="${esc(t("ytVideo"))}"></iframe>
      <div class="ytblock" hidden><span>${esc(t("ytBlocked"))}</span><button class="btn primary small" data-y="yt">${esc(t("ytOpen"))}</button></div></div></div>`);
  document.body.appendChild(el);
  const fr = $("iframe", el), block = $(".ytblock", el);
  let big = false, pos = null; // pos = {x, y} of the small window's top-left, px
  const W = () => window.innerWidth, Hh = () => window.innerHeight;
  const safeTop = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-top")) || 0;
  const safeBot = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-bottom")) || 0;
  const place = () => {
    el.classList.toggle("big", big);
    $("[data-y=big]", el).innerHTML = big ? YTI.small : YTI.big;
    $("[data-y=big]", el).setAttribute("aria-label", t(big ? "ytSmaller" : "ytBigger"));
    if (big) { el.style.left = "0px"; el.style.top = safeTop() + "px"; return; }
    const w = Math.min(260, W() * 0.66), hgt = w * 9 / 16 + 40;
    if (!pos) pos = { x: W() - w - 12, y: Hh() - hgt - 84 - safeBot() };
    pos.x = Math.max(8, Math.min(pos.x, W() - w - 8)); pos.y = Math.max(safeTop() + 8, Math.min(pos.y, Hh() - hgt - 8 - safeBot()));
    el.style.left = pos.x + "px"; el.style.top = pos.y + "px";
  };
  // Drag by the bar; on release it settles at the nearest side.
  const bar = $(".ytbar", el);
  let d = null;
  bar.addEventListener("pointerdown", e => { if (big || e.target.closest("button")) return; d = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y }; bar.setPointerCapture(e.pointerId); el.classList.add("drag"); });
  bar.addEventListener("pointermove", e => { if (!d) return; pos = { x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y }; place(); });
  const end = () => { if (!d) return; d = null; el.classList.remove("drag"); const w = Math.min(260, W() * 0.66); pos.x = pos.x + w / 2 < W() / 2 ? 12 : W() - w - 12; place(); };
  bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end);
  // Player errors arrive through the embed's postMessage API.
  const onMsg = (e) => {
    let host = ""; try { host = new URL(e.origin).hostname; } catch (x) { return; }
    if (e.source !== fr.contentWindow || !/youtube(-nocookie)?\.com$/.test(host)) return;
    let m = e.data; try { if (typeof m === "string") m = JSON.parse(m); } catch (x) { return; }
    if (m && m.event === "onError") { fr.style.visibility = "hidden"; block.hidden = false; }
  };
  window.addEventListener("message", onMsg);
  fr.addEventListener("load", () => { try { fr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); } catch (e) {} });
  const onResize = () => place();
  window.addEventListener("resize", onResize);
  on(el, "[data-y]", "click", (e, b) => {
    const a = b.dataset.y;
    if (a === "close") mini.close();
    else if (a === "big") { big = !big; place(); }
    else if (a === "yt") { mini.close(); if (K) K.openUrl(href); else window.open(href, "_blank"); }
  });
  mini = { close() { window.removeEventListener("message", onMsg); window.removeEventListener("resize", onResize); el.remove(); mini = null; } };
  place();
}
const YTI = {
  big: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  small: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};
async function openInfo(L, sheet) {
  const el = subPage(L, sheet, t("lessonInfo"));
  const info = await classInfo(L);
  const c = $(".content", el);
  c.innerHTML = `<div class="sh-sub" style="margin:4px 0 10px">${esc(wdName(L.date) + " " + dm(L.date) + " · " + L.time + (L.teacher ? " · " + L.teacher : ""))}</div>
    <div class="sect">${esc(t("fromStudio"))}</div>
    <div class="desc">${info && info.description ? sanitizeHtml(info.description) : esc(t("noDetails"))}</div>
    ${L.reg && L.reg.cancellation ? `<div class="sect">${esc(t("cancelling"))}</div><div style="color:var(--text2);line-height:1.45">${esc(L.reg.cancellation)}</div>` : ""}`;
  c.querySelectorAll(".desc a").forEach(a => a.addEventListener("click", e => { e.preventDefault(); openLink(a.href, a.textContent); }));
}

// ---- Day sheet: the studio's classes on any day -------------------------------------
const dayCache = new Map();
async function dayClasses(date) {
  if (dayCache.has(date)) return dayCache.get(date);
  const r = await send({ cmd: "getDayClasses", date });
  const v = r && r.ok ? r : { classes: [], source: "expected" };
  dayCache.set(date, v);
  return v;
}
async function openDay(date) {
  const el = h(`<div><div class="dayh" style="margin-top:0"><span>${esc(wdName(date) + " " + dm(date))}${typeof seasonMarkHtml === "function" ? seasonMarkHtml(date) : ""}</span><span class="src" style="letter-spacing:0;font-weight:600"></span></div>
    <div class="exp"></div><div class="box rows"><div class="skel" style="margin:10px 0"></div><div class="skel" style="margin:10px 0"></div></div></div>`);
  const sheet = openSheet(el);
  const d = await dayClasses(date);
  const src = $(".src", el);
  src.textContent = d.source === "published" ? t("published") : t("expected");
  src.style.color = d.source === "published" ? "var(--link)" : "var(--chg-tag)";
  if (d.source !== "published") $(".exp", el).innerHTML = `<p class="muted" style="margin:0 2px 8px;font-size:calc(12px * var(--fs));line-height:1.4">${esc(t("expectedNote"))}</p>`;
  const mine = buildLessons(date, date)[date] || [];
  const chg = S.changes.filter(c => c.weekday === wdOf(date));
  const rows = $(".rows", el);
  if (!(d.classes || []).length) { rows.outerHTML = `<p class="muted" style="margin:0 2px">${esc(t("noClassesDay"))}</p>`; return; }
  // Studios can run several classes at the same hour (Training Harmony: six
  // coaches at 07:00 on a Saturday). Group them by hour, then fold classes of
  // the same kind into one row with the coaches inside (option A, 12 Dec 2026).
  // One Weekly/Once per group is honest: a rule is weekday + hour + class and
  // books whichever of them BoostApp lists first; it never picks a coach.
  const hours = [];
  d.classes.forEach(c => {
    let hr = hours.find(x => x.time === c.time);
    if (!hr) hours.push(hr = { time: c.time, groups: [] });
    let g = hr.groups.find(x => sameName(x.className, c.className));
    if (!g) hr.groups.push(g = { className: c.className, items: [] });
    g.items.push(c);
  });
  const parallel = hours.some(x => x.groups.length > 1 || x.groups.some(g => g.items.length > 1));
  const sum = (g, k) => g.items.reduce((a, c) => a + (c[k] != null ? c[k] : NaN), 0);
  const rowFor = (time, g) => {
    const c = g.items[0], many = g.items.length > 1;
    const L = mine.find(x => x.time === time && sameName(x.className, g.className)) || mine.find(x => x.time === time && x.state !== "onboost" && !x.rule?.classFilter);
    const tag = chg.find(x => (x.to === time || x.from === time) && sameName(x.className, g.className));
    const s = L && (STYLE[L.state] || STYLE.will);
    const started = studioMs(date, time) <= Date.now();   // already under way or over: only "every week" makes sense
    const r0 = sum(g, "registered"), c0 = sum(g, "capacity");
    const meta = many ? (isFinite(r0) && c0 ? t("grpSum", { n: g.items.length, r: r0, c: c0 }) : t("grpN", { n: g.items.length }))
      : [c.teacher, c.registered != null && c.capacity ? t("regShort", { r: c.registered, c: c.capacity }) : ""].filter(Boolean).join(" · ");
    const nm = parallel ? g.className : time + " " + g.className;
    const info = `<span class="nm">${many ? `<span class="chev" aria-hidden="true"></span>` : ""}${esc(nm)}</span><span class="sm">${esc(meta)}</span>${tag ? `<span class="chgtag">${esc(changeLine(tag))}</span>` : ""}`;
    const r = h(`<div class="${many ? "lgrp" : ""}"><div class="lrow">${many ? `<button class="grow lgrp-t" aria-expanded="false">${info}</button>` : `<div class="grow">${info}</div>`}
      ${L ? `<button class="pill mine" style="background:${s.bg};color:${s.fg};min-height:30px;padding:0 10px">${esc(t("st_" + L.state))}</button>`
          : (date >= todayStr() ? `<button class="btn pos small wk">${esc(t("weekly"))}</button>${started ? "" : `<button class="btn soft small once">${esc(t("once"))}</button>`}` : "")}</div>
      ${many ? `<div class="lsub" hidden>${g.items.map(x => `<div><span>${esc(x.teacher || "")}</span><span>${x.registered != null && x.capacity ? esc(t("regShort", { r: x.registered, c: x.capacity })) : ""}</span></div>`).join("")}</div>` : ""}</div>`);
    if (many) {
      const tb = $(".lgrp-t", r), sub = $(".lsub", r);
      tb.onclick = () => { const o = tb.getAttribute("aria-expanded") !== "true"; Motion.fold(sub, o); r.classList.toggle("open", o); tb.setAttribute("aria-expanded", String(o)); };
    }
    if (L) $(".mine", r).onclick = () => openLesson(L, sheet);
    else if (date >= todayStr()) {
      $(".wk", r).onclick = () => act(sheet, { cmd: "addSlot", slot: { weekday: wdOf(date), time, className: g.className } }, t("weeklyToast", { cls: g.className, wd: wdName(date), time }));
      if (!started) $(".once", r).onclick = () => act(sheet, { cmd: "addSlot", slot: { weekday: wdOf(date), time, className: g.className, date } }, t("onceToast", { cls: g.className, date: dm(date), time }));
    }
    return r;
  };
  if (!parallel) {
    rows.innerHTML = "";
    hours.forEach(hr => rows.appendChild(rowFor(hr.time, hr.groups[0])));
    return;
  }
  const wrapEl = h(`<div class="dsched"></div>`);
  hours.forEach(hr => {
    const n = hr.groups.reduce((a, g) => a + g.items.length, 0);
    wrapEl.appendChild(h(`<div class="hh"><b>${esc(hr.time)}</b>${n > 1 ? `<span>${esc(t("atOnce", { n }))}</span>` : ""}</div>`));
    const box = h(`<div class="box"></div>`);
    hr.groups.forEach(g => box.appendChild(rowFor(hr.time, g)));
    wrapEl.appendChild(box);
  });
  rows.replaceWith(wrapEl);
}

// ---- Add a lesson (from the studio's weekly timetable) ------------------------------
// Option A (signed 7 Dec 2026): lessons already inside the registration window
// show a count chip (green, amber when 1-2 spots are left, red when full) that
// opens Participants, and Book now replaces Once. Full lessons offer Weekly
// only (the app never joins a waitlist). Later lessons say when they open.
async function openAdd(prevSheet) {
  const el = h(`<div><div class="sh-t"><b>${esc(t("addTitle"))}</b></div><div class="sh-sub" style="margin-bottom:6px">${esc(t("addSub"))}</div>
    <div class="infobox">${esc(windowLine())}</div><div class="list-body"><div class="skel" style="margin-top:10px"></div><div class="skel"></div></div></div>`);
  let sheet;
  if (prevSheet) { sheet = prevSheet; sheet.set(el); } else sheet = openSheet(el);
  if (!S.schedule) S.schedule = await send({ cmd: "getSchedule" });
  const slots = (S.schedule && S.schedule.slots) || [];
  const targets = (S.schedule && S.schedule.targets) || [];
  const box = $(".list-body", el);
  if (!slots.length) { box.innerHTML = `<p class="muted">${esc(t("noSchedule"))}</p>`; return; }
  const today = todayStr();
  // Today's lessons that already started show up a week later instead (day 8).
  const nowP = studioParts(Date.now());
  const startedToday = (s) => s.time <= nowP.time;
  const win = windowHours() * 3600e3;
  const isOpen = (date, time) => studioMs(date, time) - win <= Date.now();
  const regs = regsByKey();
  // Counts for the open days: one studio call per day (cached with the day sheet).
  const days = [];
  for (let i = 0; i < 8; i++) {
    const date = addDays(today, i), wd = wdOf(date);
    const day = slots.filter(s => s.weekday === wd && (i === 0 ? !startedToday(s) : i === 7 ? startedToday(s) : true));
    if (day.length) days.push({ i, date, wd, day });
  }
  await Promise.all(days.filter(d => d.day.some(s => isOpen(d.date, s.time))).map(d => dayClasses(d.date).then(v => { d.pub = v; }).catch(() => {})));
  if (!el.isConnected) return;
  box.innerHTML = "";
  days.forEach(({ i, date, wd, day, pub }) => {
    // Each day is its own framed card; its header stays pinned while you scroll that day (tester feedback, 9 Dec).
    const rel = i === 0 ? t("today") : i === 1 ? t("tomorrow") : "";
    const card = h(`<div class="adday"><div class="adday-h"><b>${esc(rel || wdName(date))}</b><span>${esc((rel ? wdName(date) + " · " : "") + dm(date))}</span><em>${esc(t(day.length === 1 ? "st_lessons1" : "st_lessonsN", { n: day.length }))}</em></div><div class="adday-b"></div></div>`);
    box.appendChild(card);
    const cbody = $(".adday-b", card);
    day.forEach(s => {
      const has = targets.some(x => x.mode === "weekly" && Number(x.weekday) === wd && x.time === s.time && sameName(x.classFilter, s.className));
      const open = isOpen(date, s.time);
      const c = open && pub && pub.source === "published" ? ((pub.classes || []).find(c => c.time === s.time && sameName(c.className, s.className)) || null) : null;
      const booked = open && regs.has(date + " " + s.time);
      const full = !!(c && c.capacity != null && c.registered != null && c.registered >= c.capacity);
      const left = c && c.capacity != null && c.registered != null ? c.capacity - c.registered : null;
      let chip = "";
      if (c && c.registered != null && !booked) {
        const n = c.capacity != null ? c.registered + "/" + c.capacity : String(c.registered);
        chip = `<button class="addcnt ${full ? "full" : left != null && left <= 2 ? "few" : ""}" aria-label="${esc(t("participants") + " " + n)}">${ICON.people}<span>${esc((full ? t("st_full") + " " : "") + n)}</span></button>`;
      }
      let when = "";
      if (!open && S.st && S.st.studioWindow && S.st.studioWindow.hours != null) {
        const op = studioParts(studioMs(date, s.time) - win);
        when = `<span class="opens">· ${esc(t("addOpens", { wd: wdShort(op.date), time: op.time }))}</span>`;
      } else if (open && i === 0) {
        const mins = Math.round((studioMs(date, s.time) - Date.now()) / 60000);
        if (mins <= 60) when = `<span class="soon">· ${esc(t("addInMin", { n: Math.max(1, mins) }))}</span>`;
      }
      const wkBtn = has ? `<span class="ok-tick">${ICON.check}${esc(t("weekly"))}</span>` : `<button class="btn pos small wk">${esc(t("weekly"))}</button>`;
      const right = booked ? `<span class="ok-tick">${ICON.check}${esc(t("st_booked"))}</span>`
        : open ? wkBtn + (full ? "" : `<button class="btn primary small bk">${esc(t("bookNow"))}</button>`)
        : has ? wkBtn : wkBtn + `<button class="btn soft small once">${esc(t("once"))}</button>`;
      const row = h(`<div class="lrow"><div class="grow"><div class="nm">${esc(s.time + " " + s.className)}</div><div class="sm addsm">${chip}<bdi>${esc(s.teacher || "")}</bdi>${when}</div></div>${right}</div>`);
      const L = { date, time: s.time, className: s.className, teacher: s.teacher || null, classId: c ? c.classId : null };
      if ($(".addcnt", row)) $(".addcnt", row).onclick = () => openParticipants(L, sheet, { back: () => openAdd(sheet), backLabel: t("addTitle"), book: !full && !booked ? (b) => addBookNow(sheet, b, wd, s, date) : null });
      if ($(".wk", row)) $(".wk", row).onclick = () => act(sheet, { cmd: "addSlot", slot: { weekday: wd, time: s.time, className: s.className } }, t("weeklyToast", { cls: s.className, wd: wdName(date), time: s.time }));
      // "Once" adds this date; the engine books it when registration opens.
      if ($(".once", row)) $(".once", row).onclick = () => act(sheet, { cmd: "addSlot", slot: { weekday: wd, time: s.time, className: s.className, date } }, t("onceToast", { cls: s.className, date: dm(date), time: s.time }));
      if ($(".bk", row)) $(".bk", row).onclick = (e) => addBookNow(sheet, e.currentTarget, wd, s, date);
      cbody.appendChild(row);
    });
  });
}
// Book now from Add lesson: add a one-time slot for that date, then book it on
// the spot (also with Auto-book off). addSlot already books when Auto-book is on.
async function addBookNow(sheet, b, wd, s, date) {
  busy(b);
  const r = await send({ cmd: "addSlot", slot: { weekday: wd, time: s.time, className: s.className, date } });
  const a = r && r.added;
  let res = a && a.booked ? { ok: true } : a && a.kind && a.kind !== "already" ? { ok: false, kind: a.kind, msg: a.msg } : null;
  if (!res) {
    const tg = (r && r.targets || []).find(x => x.mode === "date" && x.date === date && x.time === s.time && sameName(x.classFilter, s.className));
    res = tg ? await send({ cmd: "bookNow", id: tg.id }) : { ok: false, msg: (r && r.error) || t("failed") };
  }
  sheet.close();
  if (res && res.ok) seasonToast(t("bookedToast", { cls: s.className, date: dm(date), time: s.time }));
  else if (res && res.kind === "waitlisted") toast(t("waitlistToast"));
  else if (res && res.kind === "limit") toast(t("limitToast"));
  else toast("⚠️ " + ((res && res.msg) || t("failed")));
  S.schedule = null; infoCache.clear(); dayCache.delete(date);
  refreshAll(false);
}
function windowLine() {
  const w = S.st && S.st.studioWindow;
  if (!w || w.hours == null) return t("winUnknown");
  if (w.mixed) return t("winMixed", { min: w.min, max: w.max });
  return t("winKnown", { h: w.hours });
}

// Settings › Auto-book subtitle: one line that also says when registration opens
// (the separate "Registration window" row was merged into it, test build 42).
function autoWhyLine() {
  const w = S.st && S.st.studioWindow;
  if (!w || w.hours == null) return t("autoWhy");
  if (w.mixed) return t("autoWhyMixed", { min: w.min, max: w.max });
  return t("autoWhyH", { h: w.hours });
}

// ---- Weekly slots --------------------------------------------------------------------
function openSlots() {
  const sheet = openSheet(slotsEl());
  function slotsEl() {
    const rules = weeklyRules().slice().sort((a, b) => ((a.mode === "weekly" ? +a.weekday : wdOf(a.date)) - (b.mode === "weekly" ? +b.weekday : wdOf(b.date))) || String(a.time).localeCompare(String(b.time)));
    const el = h(`<div><div class="sh-t"><b>${esc(t("weeklySlots"))}</b></div><div class="sh-sub" style="margin-bottom:8px">${esc(t("slotsLead"))}</div><div class="rows"></div></div>`);
    const rows = $(".rows", el);
    if (!rules.length) rows.innerHTML = `<p class="muted">${esc(t("noSlots"))}</p>`;
    rules.forEach(tg => {
      const wdn = tg.mode === "weekly" ? T.wd[+tg.weekday] : wdName(tg.date);
      const label = (tg.mode === "weekly" && tg.recurrence !== "once") ? t("everyAt", { wd: wdn, time: tg.time }) : t("onceOn", { date: tg.mode === "date" ? dm(tg.date) : wdn, time: tg.time });
      const r = h(`<div class="lrow"><div class="grow"><div class="nm">${esc(ruleName(tg))}</div><div class="sm">${esc(label + ((tg.info && tg.info.teacher) ? " · " + tg.info.teacher : ""))}</div></div>
        <button class="switch ${tg.enabled ? "on" : ""}" role="switch" aria-checked="${!!tg.enabled}" aria-label="${esc(t("pauseResume"))}"><span class="track"></span></button>
        <button class="iconbtn rm" style="color:var(--danger)" aria-label="${esc(t("removeSlot"))}">${ICON.trash}</button></div>`);
      $(".switch", r).onclick = async (e) => {
        const sw = e.currentTarget; const next = !tg.enabled; sw.classList.toggle("on", next); tg.enabled = next;
        await send({ cmd: "toggleTarget", id: tg.id, enabled: next });
        toast(next ? t("resumedToast") : t("pausedToast"));
        refreshAll(false);
      };
      $(".rm", r).onclick = async () => {
        if (!(await confirmSheet(t("removeQ"), ruleName(tg) + " · " + label, t("remove"), true))) return;
        await send({ cmd: "removeTarget", id: tg.id });
        toast(t("removedShort")); await refreshAll(false); sheet.set(slotsEl());
      };
      rows.appendChild(r);
    });
    return el;
  }
}


// ============================================================ invite a friend
// Signed 7 Dec 2026. Screens: ext/invite-ui.js (shared with the extension);
// words: ext/invite-i18n.js; link + message: ext/invite.js.
const ivLang = () => (InviteWords.LANGS.includes(cfg().lang) ? cfg().lang : "en");
const ivT = (k, v) => InviteWords.words(ivLang())(k, v);
function openInviteCompose(lesson) {
  const host = h(`<div><div class="sh-t"><b>${esc(ivT("sendTitle"))}</b></div><div class="ivhost"></div></div>`);
  openSheet(host);
  InviteUI.compose($(".ivhost", host), {
    send, lang: ivLang(), lesson: lesson || null, canNative: !!(K && K.shareText),
    share: async (kind, text, url, subj, btn, copied) => {
      if (kind === "native" && K && K.shareText) K.shareText(text, subj);
      else if (kind === "copy") {
        if (K && K.copyText) K.copyText(text); else { try { await navigator.clipboard.writeText(text); } catch (e) {} }
        toast(copied);
      }
    }
  });
}
function checkInvite() {
  const k = K && K.takeInvite ? K.takeInvite() : "";
  if (k) openInviteReceive(k);
}
function openInviteReceive(link) {
  const host = h(`<div><div class="sh-t"><b>${esc(ivT("recvTitle"))}</b></div><div class="ivhost"></div></div>`);
  const sheet = openSheet(host);
  InviteUI.receive($(".ivhost", host), { send, lang: ivLang(), link,
    onClose: () => sheet.close(),
    onAdded: () => { S.schedule = null; refreshAll(false); } });
}

// ============================================================ Subscription
function renderSubscription(p) {
  const keepScroll = $(".scroll", p) ? $(".scroll", p).scrollTop : 0;
  const sub = (S.st && S.st.subscription) || null, plan = S.plan || {};
  const items = (sub && sub.items) || [];
  const monthly = items.find(s => s.monthly) || null;
  const bonus = items.filter(s => !s.monthly && !s.isFrozen);
  const frozen = items.find(s => s.isFrozen);
  let html = `<header class="top"><div class="top-row"><div class="brand">${logo()}${esc(t("tab_sub"))}</div></div></header><div class="scroll"><div class="pad" style="padding-top:14px;display:flex;flex-direction:column;gap:12px">`;
  if (!items.length) {
    html += `<div class="empty">${esc(signedIn() ? t("noSubscription") : t("signInFirst"))}</div>`;
  } else {
    const today = todayStr();
    // Rule occurrences still to come this period (booked ones come from registrations below).
    const occ = [];
    Object.keys(plan.byRule || {}).forEach(id => {
      const tg = weeklyRules().find(x => x.id === id);
      (plan.byRule[id] || []).forEach(o => { if (o.period !== "next" && o.date >= today && o.status !== "booked") occ.push(Object.assign({ tg }, o)); });
    });
    // A lesson that is already registered is a Booked row, even when its rule hasn't recorded
    // the date as booked yet (booked by hand, on the laptop, or before the rule's sync).
    const regKeys = regsByKey();
    for (let i = occ.length - 1; i >= 0; i--) if (regKeys.has(occ[i].date + " " + occ[i].time)) occ.splice(i, 1);
    occ.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    // Lesson ladder (signed 7 Dec 2026, option B): every credit of the period gets a number.
    // Used first (lessons that took a credit, then lessons booked ahead), then planned ones by date.
    const max = monthly ? monthly.monthly.max : null, rem = monthly ? monthly.monthly.remaining : null;
    const total = max != null ? max + bonus.length : null;
    const used = max != null ? Math.max(0, max - rem) : 0;
    const inPeriod = (d) => (!plan.periodStart || d >= plan.periodStart) && (!plan.periodEnd || d <= plan.periodEnd);
    const booked = ((S.st.registrations && S.st.registrations.items) || []).filter(r => r.startAt != null)
      .map(r => { const sp = studioParts(r.startAt); return { date: sp.date, time: sp.time, name: r.className || "" }; })
      .filter(r => r.date >= today && inPeriod(r.date)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    if (S.history == null) loadHistory().then(() => { if (S.tab === "sub") renderTab("sub"); });
    const TOOK = { attended: "st_attended", lateCancel: "st_latecancel", noShow: "st_noshow" };
    const pastN = Math.max(0, used - booked.length);
    const pastRecs = (S.history || []).filter(r => TOOK[r.status] && r.date < today && inPeriod(r.date))
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(pastN ? -pastN : 0, pastN ? undefined : 0);
    const ladder = []; let n = 0;
    const unknownPast = Math.max(0, pastN - pastRecs.length);
    n += unknownPast;
    pastRecs.forEach(r => ladder.push({ kind: "past", n: ++n, date: r.date, time: r.time || "", name: r.className || "", st: t(TOOK[r.status]) }));
    booked.forEach(r => ladder.push({ kind: "booked", n: ++n, date: r.date, time: r.time, name: r.name, st: t("st_booked") }));
    const planned = [], over = [];
    occ.forEach(o => {
      const row = { o, date: o.date, time: o.time, name: o.tg ? ruleName(o.tg) : "" };
      // Covered or not is counted here, from the numbers above: the plan's own statuses can be
      // one off when it counted a registered lesson as planned too.
      if (o.status === "scheduled" || o.status === "limit") {
        row.n = ++n;
        if (total == null || n <= total) { row.kind = "plan"; planned.push(row); } else { row.kind = "over"; over.push(row); }
      }
      else { row.kind = o.status === "skipped" ? "skip" : "day"; planned.push(row); }
    });
    const nPlan = planned.filter(r => r.kind === "plan").length;
    const free = total != null ? Math.max(0, total - n + over.length) : 0;
    const last = planned.filter(r => r.kind === "plan").pop() || ladder[ladder.length - 1];
    const sel = S.subSel || null;
    const nAtt = pastN;
    const when = (r) => wdShort(r.date) + " " + dm(r.date) + (r.time ? " · " + r.time : "");
    const row = (r, i) => {
      const cls = { past: "ld-past", booked: "ld-bk", plan: "ld-pl", over: "ld-ov", skip: "ld-sk", day: "ld-sk" }[r.kind];
      // Skipped / day-limit rows: an icon, not a word, in the 40 px column (option A, 13 Dec 2026:
      // the word ran into the class name). The word stays for screen readers.
      const num = r.n != null ? `<b>${r.n}</b><small>${esc(r.kind === "over" ? t("ladExtra") : t("ladOf", { m: total }))}</small>` : `<span class="ld-x" role="img" aria-label="${esc(r.kind === "skip" ? t("st_skipped") : t("st_limit"))}">${ICON.skip}</span>`;
      let right = "";
      if (r.kind === "booked") right = `<span class="ld-chip">${esc(r.st)}</span>`;
      else if (r.kind === "past") right = `<span class="st">${esc(r.st)}</span>`;
      else if (r.kind === "over") right = `<span class="st">${esc(t("ladNotBooked"))}</span>`;
      else if (r.kind === "day") right = `<span class="st">${esc(t("st_limit"))}</span>`;
      else if (r.o && r.o.tg) right = `<button class="btn soft small" data-i="${i}">${esc(r.kind === "skip" ? t("unskip") : t("skip"))}</button>`;
      return `<div class="ldr ${cls}${r.kind === "skip" ? " skr" : ""}${r.n != null && r.n === sel ? " on" : ""}"${r.n != null ? ` data-n="${r.n}"` : ""}><div class="ld-n">${num}</div><div class="grow"><div class="ld-w">${esc(when(r))}</div><div class="ld-c">${esc(r.name)}</div></div>${right}</div>`;
    };
    if (monthly) {
      const cells = [];
      for (let k = 1; k <= total; k++) {
        const kind = k <= nAtt ? "att" : k <= used ? "bk" : k <= used + nPlan ? "pl" : "fr";
        cells.push(`<button class="ld-cell ${kind}${sel === k ? " on" : ""}" data-cell="${k}" aria-label="${esc(t("ladCell", { n: k }))}">${k}</button>`);
      }
      if (over.length) cells.push(`<button class="ld-cell ov${sel === over[0].n ? " on" : ""}" data-cell="${over[0].n}" aria-label="${esc(t("ladCell", { n: over[0].n }))}">${over.length > 1 ? "+" + over.length : over[0].n}</button>`);
      const cols = cells.length <= 16 ? cells.length : Math.ceil(cells.length / 2);
      html += `<div class="box2 anim-lift">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><span style="font-weight:700;font-size:calc(16px * var(--fs))">${esc(monthly.name || monthly.title || t("subDefault"))} ${bonus.length ? `<span class="chip-gift">🎁 ${esc(t("bonusN", { n: bonus.length }))}</span>` : ""}</span>
          <span class="muted small">${monthly.endDate ? esc(t("validUntil", { d: fullDate(monthly.endDate) })) : esc(monthly.renewText || "")}</span></div>
        ${frozen ? `<div class="frozen">❄️ <b>${esc(t("frozenT"))}</b> ${esc(t("frozenB"))}</div>` : ""}
        <div style="display:flex;align-items:baseline;gap:6px;margin-top:12px"><span class="big-n">${esc(rem)}</span><span style="color:var(--text2)">${esc(t("ofLeft", { m: max }))}${bonus.length ? " · " + esc(t("bonusN", { n: bonus.length })) : ""}</span></div>
        <div class="ld-strip" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${cells.join("")}</div>
        <div class="legend"><span><i class="ld-k att"></i>${esc(t("lgAtt", { n: nAtt }))}</span><span><i class="ld-k bk"></i>${esc(t("lgBooked", { n: booked.length }))}</span><span><i class="ld-k pl"></i>${esc(t("lgPlanned", { n: nPlan }))}</span>${free ? `<span><i class="ld-k fr"></i>${esc(t("lgFree", { n: free }))}</span>` : ""}</div>
        ${over.length && last ? `<div class="ld-overbox">${esc(t("ladRunOut", { m: total, date: wdShort(last.date) + " " + dm(last.date) }))}</div>` : ""}
        ${plan.leftover > 0 ? `<div class="warnbox">${esc(t("leftoverWarn", { n: plan.leftover, date: plan.periodEnd ? dm(plan.periodEnd) : "" }))}</div>` : ""}
        ${rem === 0 && !over.length ? `<div class="warnbox">${esc(t("balanceUsed"))}</div>` : ""}
      </div>`;
    }
    const head = (label, range, extra) => `<div class="ld-head${extra || ""}"><span class="sect" style="margin:0">${esc(label)}</span><span class="muted" style="font-size:calc(11px * var(--fs))">${esc(range)}</span></div>`;
    const span = (a, b) => a === b ? String(a) : a + "–" + b;
    if (used) {
      const open = !!S.subPastOpen;
      const shown = ladder.filter(r => r.kind === "past");
      html += head(t("ladUsed"), span(1, used)) + `<div class="list" style="padding:2px 14px">`;
      if (open && unknownPast) html += `<div class="ldr ld-past"><div class="ld-n"><b>${unknownPast === 1 ? 1 : "1–" + unknownPast}</b></div><div class="grow"><div class="ld-c">${esc(t("ladEarlier", { n: unknownPast }))}</div></div></div>`;
      if (open) html += shown.map(r => row(r)).join("");
      if (pastN) html += `<button class="ld-more" id="ladPast">${esc(open ? t("ladHidePast") : t("ladShowPast", { n: pastN }))}</button>`;
      html += ladder.filter(r => r.kind === "booked").map(r => row(r)).join("") + `</div>`;
    }
    if (planned.length) {
      const nums = planned.filter(r => r.n != null).map(r => r.n);
      html += head(t("ladPlanned"), nums.length ? span(nums[0], nums[nums.length - 1]) : t("projection")) +
        `<div class="list" style="padding:2px 14px">${planned.map((r, i) => row(r, i)).join("")}</div>`;
    }
    if (over.length) {
      html += head(t("ladOver"), t("ladBeyond", { m: total }), " ov") + `<div class="list ld-over" style="padding:2px 14px">${over.map(r => row(r)).join("")}</div>`;
    }
    bonus.forEach(b => {
      html += `<div class="box2"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(b.name || b.title || t("subDefault"))}</b><span class="chip-gift">${esc(t("bonusTag"))}</span></div>
        <div class="muted small" style="margin-top:4px">${esc([b.renewText, b.endDate ? t("validUntil", { d: fullDate(b.endDate) }) : ""].filter(Boolean).join(" · "))}</div></div>`;
    });
    html += `<p class="muted small" style="margin:0 2px">${esc(t("syncedAgo", { ago: ago(sub.syncedAt) }))}</p>`;
    p.innerHTML = html + `</div></div>`;
    { const sc = $(".scroll", p); if (sc) sc.scrollTop = keepScroll; }
    // One delegated handler, replaced on every render (on() would stack a listener per render).
    p.onclick = async (e) => {
      const x = (sel) => { const el = e.target.closest(sel); return el && p.contains(el) ? el : null; };
      let b;
      if (x("#ladPast")) {
        S.subPastOpen = !S.subPastOpen;
        const past = () => p.querySelectorAll(".ldr.ld-past");
        if (S.subPastOpen) { renderTab("sub"); Motion.rows(past(), true); } else Motion.rows(past(), false, () => renderTab("sub"));
        return;
      }
      if ((b = x("[data-cell]"))) {
        const k = +b.dataset.cell;
        S.subSel = S.subSel === k ? null : k;
        if (S.subSel != null && S.subSel <= pastN) S.subPastOpen = true;
        renderTab("sub");
        const r = S.subSel != null && p.querySelector(`.ldr[data-n="${S.subSel}"]`);
        if (r) r.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
      if ((b = x("[data-i]"))) {
        const o = planned[+b.dataset.i].o;
        busy(b);
        await send({ cmd: o.status === "skipped" ? "unskipDate" : "skipDate", id: o.tg.id, date: o.date });
        toast(o.status === "skipped" ? t("unskippedToast", { wd: wdShort(o.date), date: dm(o.date) }) : t("skippedToast", { wd: wdShort(o.date), date: dm(o.date) }));
        S.subSel = null;
        S.plan = await send({ cmd: "getPlan" }); renderTab("sub");
      }
    };
    return;
  }
  p.innerHTML = html + `</div></div>`;
}

// History: history-app.js

// ============================================================ Settings
// Regrouped 15 Dec 2026 from Philip's design (artifact "Auto-Book settings redesign"):
// profile line, Auto-book card, AROUND EACH LESSON timeline, IN CLASS, APP,
// YOUR DATA tiles, a folding Setup group, HELP tiles, then Sign out and the build.
// On the phone a "needs a fix" banner leads when Phone setup has steps left.
// Kept ids (#autoRow, #setupRow, #fbRow, #calRow, #impRow, #faqRow, …) are used by
// the ui-harness and the QA runner. Seasonal themes add their own block through
// renderSeasonalSettings(slot, p) if that function exists.
function renderSettings(p) {
  const c = cfg(), st = S.st || {}, client = st.client || {}, auth = st.auth || {};
  const su = setupState(); const setupLeft = CHROME ? 0 : SETUP.filter(([k]) => !su[k]).length;
  const upd = S.update;
  const mine = S.app.build || 0;
  const autoOn = c.autoBook !== false, revOn = reviewOn(), liveOn = !CHROME && revOn && c.liveLesson !== false, hasRp = typeof rp === "function";
  const needsFix = !CHROME && setupLeft > 0;
  const sw = (on) => `<span class="switch ${on ? "on" : ""}"><span class="track"></span></span>`;
  const w = st.studioWindow;
  const chips = [];
  if (w && w.hours != null) chips.push(w.mixed ? t("st_chipOpensMixed", { min: w.min, max: w.max }) : t("st_chipOpens", { h: w.hours }));
  chips.push(Number(c.dailyLimitOverride) > 0 ? t("bk_limitN", { n: Number(c.dailyLimitOverride) }) : t("st_chipLimitPlan", { n: planLimit() }));
  if (CHROME) chips.push(t("st_chipPoll", { m: Number(c.pollMinutes) || 1 }));
  const wnKey = whatsNewKey();
  const wnDot = ls.get("wnOpened", "") !== wnKey;
  const setupOpen = !!S.setupOpen || needsFix;
  const signedOut = auth.loggedIn === false || !client.clientId;
  const privacyUrl = `https://philusha1983.github.io/boostapp/${CHROME ? (LANG === "he" ? "privacy-he.html" : "privacy.html") : (LANG === "he" ? "privacy-app-he.html" : "privacy-app.html")}`;
  const KB_DOTS = ["#f2a5c0", "#2f6fd6", "#f5d32a", "#7b4fc4", "#2e9b4e", "#f08a24", "#d63a2f", "#8c9196"];
  p.innerHTML = `<header class="top"><div class="top-row"><div class="brand">${logo()}${esc(t("tab_settings"))}</div></div></header>
  <div class="scroll"><div class="pad st-pad">
    ${CHROME ? (upd && upd.newer ? `<div class="box2 anim-lift" style="display:flex;align-items:center;gap:12px;background:var(--info-bg);border-color:var(--line)"><div style="flex:1"><b>${esc(t("updExtT", { v: upd.latest }))}</b><div class="muted small">${esc(t("updExtB", { v: S.app.version || "" }))}</div></div><button class="btn primary" id="updBtn">${esc(t("updExtGet"))}</button></div>` : "")
    : upd && upd.build && upd.build > mine ? `<div class="box2 anim-lift" style="display:flex;align-items:center;gap:12px;background:var(--info-bg);border-color:var(--line)"><div style="flex:1"><b>${esc(t("updT", { n: upd.build }))}</b><div class="muted small">${esc(t("updB", { n: mine }))}</div></div><button class="btn primary" id="updBtn">${esc(t("install"))}</button></div>` : ""}
    ${needsFix ? `<div class="st-fix" role="alert">${ICON.warn}<div class="grow"><b>${esc(t("st_fixT"))}</b><div>${esc(t("st_fixB"))}</div></div><button class="st-fixbtn" id="fixBtn">${esc(t("su_fix"))}</button></div>` : ""}
    <div class="st-me"><span class="avatar st-av">${client.photo ? `<img alt="" referrerpolicy="no-referrer" src="${esc(client.photo)}">` : esc(initials(client.name))}</span>
      <div class="grow"><bdi class="st-name">${esc(client.name || t("notSignedIn"))}</bdi><div class="why"><span class="dot ${auth.loggedIn === false ? "bad" : auth.loggedIn ? "ok" : "wait"}"></span> ${esc(auth.loggedIn === false ? t("signedOut") : auth.loggedIn ? t("st_connected") : t("checking"))}</div></div>
      ${signedOut ? `<button class="btn pos" id="siBtn">${esc(t("signin"))}</button>` : ""}</div>
    <section class="st-hero ${needsFix && autoOn ? "dim" : ""}">
      <button class="st-herorow" id="autoRow" role="switch" aria-checked="${autoOn}"><div class="grow"><div class="st-h">${esc(t("autobook"))}</div><div class="why">${esc(needsFix && autoOn ? t("st_heroFix") : t("st_heroWhy"))}</div></div>${sw(autoOn)}</button>
      <div class="st-chips">${chips.map(x => `<button class="st-chip" data-bk="1" aria-label="${esc(x + " · " + t(CHROME ? "bk_row" : "bk_limit"))}">${esc(x)}</button>`).join("")}</div>
    </section>
    <section><h2 class="sect st-sect">${esc(t("st_around"))}</h2>
      <div class="list st-tl">
        ${hasRp ? `<button class="st-tli ${revOn ? "" : "off"}" id="repeatRow" role="switch" aria-checked="${revOn && c.repeatReminder !== false}" ${revOn ? "" : 'aria-disabled="true"'}><span class="st-when">${minsLabel("st_before", "−5")}</span><span class="st-rail"><i></i></span><div class="grow"><div class="lbl">${esc(t("st_weights"))}</div>${revOn ? "" : `<div class="why">${esc(t("st_weightsNeeds"))}</div>`}</div>${sw(revOn && c.repeatReminder !== false)}</button>` : ""}
        ${CHROME ? `<div class="st-tli st-lesson"><span class="st-when"></span><span class="st-rail"><i class="sq"></i></span><div class="grow"><div class="lbl">${esc(t("lesson"))}</div></div></div>`
          : `<button class="st-tli st-lesson ${revOn ? "" : "off"}" id="liveRow" role="switch" aria-checked="${liveOn}" ${revOn ? "" : 'aria-disabled="true"'}><span class="st-when"></span><span class="st-rail"><i class="sq"></i></span><div class="grow"><div class="lbl">${esc(t("st_live"))}</div><div class="why">${esc(revOn ? t(liveOn ? (c.liveAuto === true ? "st_liveWhyAuto" : "st_liveWhyTap") : "st_liveOff") : t("st_weightsNeeds"))}</div></div>${sw(liveOn)}</button>
        ${liveOn ? `<button class="st-tli st-lesson" id="liveAutoRow" role="switch" aria-checked="${c.liveAuto === true}"><span class="st-when"></span><span class="st-rail"><i></i></span><div class="grow"><div class="lbl">${esc(t("st_liveAuto"))}</div></div>${sw(c.liveAuto === true)}</button>` : ""}`}
        <button class="st-tli" id="reviewRow" role="switch" aria-checked="${revOn}"><span class="st-when">${minsLabel("st_after", "+75")}</span><span class="st-rail end"><i></i></span><div class="grow"><div class="lbl">${esc(t("st_ask"))}</div><div class="why">${esc(t(CHROME ? (revOn ? "st_askChromeOn" : "st_askChromeOff") : (revOn ? "st_askPhoneOn" : "st_askPhoneOff")))}</div></div>${sw(revOn)}</button>
      </div></section>
    ${hasRp ? `<section><h2 class="sect st-sect">${esc(t("st_inClass"))}</h2>
      <div class="list"><button class="li" id="kbRow" role="switch" aria-checked="${c.kbColors !== false}"><div class="grow"><div class="lbl">${esc(rp("kb_row"))}</div>${c.kbColors !== false ? `<div class="st-kb" role="img" aria-label="${esc(rp("kb_why"))}">${KB_DOTS.map(x => `<i style="background:${x}"></i>`).join("")}</div>` : `<div class="why">${esc(t("st_kbOff"))}</div>`}</div>${sw(c.kbColors !== false)}</button></div></section>` : ""}
    <section><h2 class="sect st-sect">${esc(t("st_app"))}</h2>
      <div class="list st-app">
        ${isBeta() ? `<button class="li" id="fbRow"><span class="st-ic">${ICON.chart}</span><div class="grow"><div class="lbl">${esc(t("healthRow"))}</div><div class="why">${esc(t("fb_betaLater"))}</div></div>${ICON.chev}</button>`
          : `<button class="li" id="calRow"><span class="st-ic">${ICON.cal}</span><div class="grow"><div class="lbl">${esc(t("st_calendar"))}</div><div class="why calline">${esc(t("loading"))}</div></div>${ICON.chev}</button>
        <button class="li" id="fbRow"><span class="st-ic">${ICON.chart}</span><div class="grow"><div class="lbl">${esc(t("fitbitRow"))}</div><div class="why fbline">${esc(t("loading"))}</div></div>${ICON.chev}</button>`}
        <div class="st-two"><button id="langRow"><span class="why">${esc(t("language"))}</span><span class="lbl">${esc(LANGNAME[LANG])}</span></button><button id="themeRow"><span class="why">${esc(t("theme"))}</span><span class="lbl">${esc(t("theme_" + (c.theme || "system")))}</span></button></div>
        <div id="seasonalSlot"></div>
      </div></section>
    <section><h2 class="sect st-sect">${esc(t("st_data"))}</h2>
      <div class="st-tiles"><button class="st-tile" id="expRow">${ICON.download}<span>${esc(t("st_backup"))}</span></button><button class="st-tile" id="reloadHist">${ICON.refresh}<span>${esc(t("reloadHistory"))}</span></button></div></section>
    <section class="list st-setup">
      <button class="st-sethead" id="setupToggle" aria-expanded="${setupOpen}" aria-controls="setupBody"><span class="st-setic ${needsFix ? "bad" : ""}">${needsFix ? "!" : ICON.check}</span><div class="grow lbl">${esc(t("st_setup"))}</div><span class="val">${esc(needsFix ? t(setupLeft === 1 ? "su_left1s" : "su_leftNs", { n: setupLeft }) : t("su_alls"))}</span><span class="st-fold ${setupOpen ? "open" : ""}">${ICON.chev}</span></button>
      <div id="setupBody" ${setupOpen ? "" : "hidden"}>
        ${CHROME ? `<button class="li st-sub" id="bkRow2"><div class="grow"><div class="lbl">${esc(t("bk_row"))}</div><div class="why">${esc(bookingLine())}</div></div>${ICON.chev}</button>`
          : `<button class="li st-sub" id="setupRow"><div class="grow"><div class="lbl">${esc(t("phoneSetup"))}</div><div class="why">${esc(setupLeft ? t(setupLeft === 1 ? "su_left1s" : "su_leftNs", { n: setupLeft }) : t("su_alls"))}</div></div>${setupLeft ? `<span class="dot bad"></span>` : `<span class="ok-tick">${ICON.check}</span>`}${ICON.chev}</button>
        <button class="li st-sub" id="bkRow2"><div class="grow"><div class="lbl">${esc(t("bk_limit"))}</div><div class="why">${esc(limitLine())}</div></div>${ICON.chev}</button>`}
        <button class="li st-sub" id="impRow"><div class="grow"><div class="lbl">${esc(t("importExt"))}</div><div class="why">${esc(t("importWhy"))}</div></div>${ICON.chev}</button>
        <button class="li st-sub" id="tourRow"><div class="grow"><div class="lbl">${esc(t("tour_replay"))}</div></div>${ICON.chev}</button>
      </div></section>
    <section><h2 class="sect st-sect">${esc(t("help"))}</h2>
      <div class="st-tiles st-help"><button class="st-tile" id="newRow"><span>${esc(t("whatsNew"))}</span>${wnDot ? `<i class="st-new" aria-label="${esc(t("st_new"))}"></i>` : ""}</button><button class="st-tile" id="faqRow"><span>${esc(t("st_qa"))}</span></button><button class="st-tile" id="reportRow"><span>${esc(t("st_feedback"))}</span></button><button class="st-tile" data-url="${privacyUrl}"><span>${esc(t("privacy"))}</span></button></div></section>
    <div class="st-foot">${signedOut ? "" : `<button class="st-out" id="soBtn2">${esc(t("signOut"))}</button>`}
      <p class="muted small">${CHROME ? `Auto-Book ${esc(S.app.version || "")} · Chrome<br>${esc(t("unofficialExt"))}` : `Auto-Book ${isBeta() ? esc(t("betaN", { n: S.app.beta || "" })) + " · " : ""}${esc(t("buildN", { n: mine }))} · ${esc(S.app.device || "")}<br>${esc(t("unofficial"))}`}</p></div>
  </div></div>`;
  const $p = (s) => $(s, p);
  const flip = async (patch, msg) => { await send({ cmd: "updateConfig", config: patch }); await reloadState(); renderSettings(p); if (msg) toast(msg); };
  if ($p("#siBtn")) $p("#siBtn").onclick = signIn;
  if ($p("#soBtn2")) $p("#soBtn2").onclick = async () => {
    if (!(await confirmSheet(t("signOutQ"), t("signOutB"), t("signOut"), true))) return;
    await send({ cmd: "signOut" }); await reloadState(); renderWelcome();
  };
  const openSetup = () => { const l = openPush(t("phoneSetup"), t("tab_settings"), (host) => { S.setupHost = host; renderSetupInto(host); }); l.onClose = () => { S.setupHost = null; renderTab("settings"); }; };
  $p("#autoRow").onclick = () => { const next = !autoOn; flip({ autoBook: next }, next ? t("autoOnToast") : t("autoOffToast")); };
  $p("#bkRow2").onclick = () => openBooking(p);
  on(p, "[data-bk]", "click", () => openBooking(p));
  if ($p("#repeatRow")) $p("#repeatRow").onclick = () => { if (!revOn) { toast(t("st_weightsNeeds")); return; } flip({ repeatReminder: c.repeatReminder === false }); };
  if ($p("#kbRow")) $p("#kbRow").onclick = () => flip({ kbColors: c.kbColors === false });
  // Live lesson card (signed 15 Dec 2026, phone): on unless switched off; Start by itself is opt-in.
  if ($p("#liveRow")) $p("#liveRow").onclick = () => { if (!revOn) { toast(t("st_weightsNeeds")); return; } flip({ liveLesson: c.liveLesson === false }); };
  if ($p("#liveAutoRow")) $p("#liveAutoRow").onclick = () => flip({ liveAuto: c.liveAuto !== true });
  $p("#reviewRow").onclick = () => { const next = !revOn; flip({ workoutReview: next }, t(next ? "rv_onToast" : "rv_offToast")); };
  if ($p("#setupRow")) $p("#setupRow").onclick = openSetup;
  if ($p("#fixBtn")) $p("#fixBtn").onclick = openSetup;
  $p("#setupToggle").onclick = (e) => {
    const b = e.currentTarget, o = b.getAttribute("aria-expanded") !== "true"; S.setupOpen = o;
    b.setAttribute("aria-expanded", String(o)); $(".st-fold", b).classList.toggle("open", o); Motion.fold($p("#setupBody"), o);
  };
  $p("#fbRow").onclick = openFitbit;
  if ($p("#calRow")) $p("#calRow").onclick = openCalendar;
  $p("#langRow").onclick = () => pickSheet(t("language"), ["en", "he", "uk", "ar", "ru"].map(l => [l, LANGNAME[l]]), LANG, async (v) => { await send({ cmd: "updateConfig", config: { lang: v } }); await reloadState(); startMain(); showTab("settings"); });
  $p("#themeRow").onclick = () => pickSheet(t("theme"), ["system", "light", "dark"].map(v => [v, t("theme_" + v)]), c.theme || "system", (v) => flip({ theme: v }));
  $p("#impRow").onclick = importFlow;
  $p("#expRow").onclick = exportFlow;
  $p("#reloadHist").onclick = async (e) => { const b = e.currentTarget; busy(b); await send({ cmd: "getHistory", fresh: true }); S.history = null; unbusy(b); toast(t("historyReloaded")); };
  $p("#newRow").onclick = () => { const d = $p(".st-new"); if (d) d.remove(); openWhatsNew(); };
  $p("#faqRow").onclick = () => openHelp("faq");
  $p("#reportRow").onclick = () => openHelp("form");
  $p("#tourRow").onclick = () => { showTab("lessons"); setTimeout(startTour, reduced() ? 50 : 350); };
  on(p, "[data-url]", "click", (e, b) => { if (K) K.openUrl(b.dataset.url); else window.open(b.dataset.url); });
  if ($p("#updBtn")) $p("#updBtn").onclick = () => { if (CHROME) { K.installUpdate(upd.url); return; } if (K) K.installUpdate(upd.apkUrl, upd.build); toast(t("downloading")); };
  if (!isBeta()) {
    send({ cmd: "fitbitStatus" }).then(s => { const el = $p(".fbline"); if (el && s) el.textContent = fbLine(s) || t("fb_not"); });
    send({ cmd: "calStatus" }).then(s => { const el = $p(".calline"); if (el && s) el.textContent = calRowLine(s); });
  }
  if (typeof renderSeasonalSettings === "function") { try { renderSeasonalSettings($p("#seasonalSlot"), p); } catch (e) { console.warn("seasonal settings", e); } }
  if (!S.update) send({ cmd: "phoneUpdateCheck" }).then(u => { if (u && u.ok) { S.update = u; if (S.tab === "settings" && (u.newer || u.build > mine)) renderSettings(p); } });
}
// "−5 min" / "+75 min" on the Settings timeline: the signed number keeps its order in Hebrew/Arabic.
function minsLabel(key, v) { return esc(t(key, { v: "\u0001" })).replace("\u0001", `<bdi dir="ltr">${v}</bdi>`); }
// What's new tile dot: shown until What's new has been opened on this build / version.
function whatsNewKey() { return CHROME ? String(S.app.version || "") : String(isBeta() ? "b" + (S.app.beta || 0) : (S.app.build || 0)); }
// ---- Booking details: Chrome's "Booking on this computer", the phone's "Daily limit" (signed 14 Dec 2026) ----
// The review asks on one device: the phone unless switched off, Chrome only if switched on.
function reviewOn() { const v = cfg().workoutReview; return CHROME ? v === true : v !== false; }
function planLimit() {
  const items = (S.st && S.st.subscription && S.st.subscription.items) || [];
  let max = 0; items.forEach(x => { const d = x.daily && x.daily.max; if (typeof d === "number") max = Math.max(max, d); });
  return max || 1;
}
function limitLine() { const o = Number(cfg().dailyLimitOverride) || 0; return o > 0 ? t("bk_limitN", { n: o }) : t("bk_limitPlan", { n: planLimit() }); }
function bookingLine() { const c = cfg(); return t("bk_line", { m: Number(c.pollMinutes) || 1, s: Number(c.snipeWindowMin) || 5 }) + " · " + limitLine(); }
function openBooking(p) {
  const c = cfg(), o = Number(c.dailyLimitOverride) || 0;
  const sel = (id, opts, cur) => `<select id="${id}" style="min-height:44px;border:1px solid var(--line);border-radius:9px;background:var(--card);color:var(--text);padding:0 8px">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const limitRow = `<div class="li stack"><div class="grow"><label class="lbl" for="bkLimit">${esc(t("bk_limit"))}</label><div class="why">${esc(t("bk_limitWhy", { n: planLimit() }))}</div></div>
      ${sel("bkLimit", [[0, t("bk_limitPlan", { n: planLimit() })], [1, t("bk_limitN", { n: 1 })], [2, t("bk_limitN", { n: 2 })], [3, t("bk_limitN", { n: 3 })]], o)}</div>`;
  const chromeRows = CHROME ? `<div class="li stack"><div class="grow"><label class="lbl" for="bkPoll">${esc(t("bk_poll"))}</label><div class="why">${esc(t("bk_pollWhy"))}</div></div>
      ${sel("bkPoll", [1, 2, 5, 10, 30, 60].map(m => [m, t("bk_min", { n: m })]), Number(c.pollMinutes) || 1)}</div>
    <div class="li stack"><div class="grow"><label class="lbl" for="bkLead">${esc(t("bk_lead"))}</label><div class="why">${esc(t("bk_leadWhy"))}</div></div>
      ${sel("bkLead", [1, 2, 3, 5, 10].map(m => [m, t("bk_min", { n: m })]), Number(c.snipeWindowMin) || 5)}</div>` : "";
  const studioRow = CHROME ? `<div class="li stack"><div class="grow"><label class="lbl" for="bkStudio">${esc(t("bk_studio"))}</label><div class="why">${esc(t("bk_studioWhy"))}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="bkStudio" class="inp" inputmode="numeric" style="min-height:44px;flex:1 1 7em" value="${esc(c.companyNum || "")}" aria-label="${esc(t("bk_studio"))}">
      <input id="bkToken" class="inp" style="min-height:44px;flex:2 1 10em" value="${esc(c.getUrl || "")}" aria-label="${esc(t("bk_token"))}" placeholder="${esc(t("bk_token"))}"></div></div>` : "";
  const el = h(`<div><div class="sh-t"><b>${esc(t(CHROME ? "bk_row" : "bk_limit"))}</b></div>
    <div class="sh-sub" style="margin-bottom:10px">${esc(t(CHROME ? "bk_lead_sub" : "bk_limitSub"))}</div>
    <div class="list">${chromeRows}${limitRow}${studioRow}</div></div>`);
  const s = openSheet(el);
  const save = async (patch) => { await send({ cmd: "updateConfig", config: patch }); await reloadState(); toast(t("saved")); renderSettings(p); };
  $("#bkLimit", el).onchange = (e) => save({ dailyLimitOverride: Number(e.target.value) || 0 });
  if ($("#bkPoll", el)) $("#bkPoll", el).onchange = (e) => save({ pollMinutes: Number(e.target.value) || 1 });
  if ($("#bkLead", el)) $("#bkLead", el).onchange = (e) => save({ snipeWindowMin: Number(e.target.value) || 5 });
  if ($("#bkStudio", el)) $("#bkStudio", el).onchange = (e) => { const v = e.target.value.replace(/\D/g, ""); if (v) save({ companyNum: v }); };
  if ($("#bkToken", el)) $("#bkToken", el).onchange = (e) => { const v = e.target.value.trim(); if (/^[A-Za-z0-9]{6,32}$/.test(v)) save({ getUrl: v }); else toast("⚠️ " + t("failed")); };
  return s;
}
function pickSheet(title, opts, cur, cb) {
  const el = h(`<div><div class="sh-t"><b>${esc(title)}</b></div><div style="margin-top:8px">${opts.map(([v, l]) => `<button class="act" data-v="${esc(v)}"><span class="grow">${esc(l)}</span>${v === cur ? `<span class="ok-tick">${ICON.check}</span>` : ""}</button>`).join("")}</div></div>`);
  const s = openSheet(el);
  on(el, "[data-v]", "click", (e, b) => { s.close(); if (b.dataset.v !== cur) cb(b.dataset.v); });
}
// What's new, Help and the tour: help-tour.js

// ---- Import / Export (the extension's own backup file) --------------------------------
function importFlow() {
  if (!K) { toast("Import opens Android's file picker."); return; }
  window.__abImported = async (text) => {
    if (text == null) return;
    let data; try { data = JSON.parse(text); } catch (e) { toast("⚠️ " + t("importFail")); return; }
    const r = await send({ cmd: "importState", data: data && data.data && !data.bsab_targets ? data.data : data });
    if (r && r.ok) { S.history = null; importSummary(r); await refreshAll(false); if (S.screen === "setup") renderSetupScreen(); }
    else toast("⚠️ " + t("importFail"));
  };
  K.importFile();
}
// What an import brought in. A "Move to phone" file (extension, version 2) also
// carries history, saved lesson plans and heart-rate data; an older backup only
// lessons and settings.
function importSummary(r) {
  const x = r.extra;
  const rows = [t("imp_slots", { n: r.count || 0 }), t("imp_settings")];
  if (x) {
    if (x.history) rows.push(t("imp_history", { n: x.history }));
    if (x.plans) rows.push(t("imp_plans", { n: x.plans }));
    if (x.health) rows.push(t("imp_health", { n: x.health }));
    if (x.parts) rows.push(t("imp_parts", { n: x.parts }));
    if (x.workouts) rows.push(t("imp_workouts", { n: x.workouts }));
    if (x.fitbit) rows.push(t("imp_fbset"));
    if (x.body || x.age) rows.push(t("imp_body"));
  }
  openSheet(`<div class="sh-t"><b>${esc(t("imp_doneT"))}</b></div>
    <ul class="wn-list">${rows.map(l => `<li>${esc(l)}</li>`).join("")}</ul>
    <div class="note">${esc(t(x ? "imp_fitbit" : "imp_oldFile"))}</div>`);
}
async function exportFlow() {
  // Everything but sign-in keys (Move-to-phone format, version 2), so a reinstall
  // or a new phone keeps history, plans, heart rate and the workout log (8 Dec 2026).
  const r = await send({ cmd: "exportState", full: true });
  if (!r || !r.data) { toast("⚠️ " + t("failed")); return; }
  const name = ((S.st && S.st.client && S.st.client.name) || "").replace(/[^\p{L}\p{N} -]/gu, "").trim().replace(/\s+/g, "-");
  const fn = "boost-autobook-backup" + (name ? "-" + name : "") + "-" + todayStr() + ".json";
  window.__abExported = (ok) => toast(ok ? t("exportedToast") : t("exportCancelled"));
  if (K) K.exportFile(fn, JSON.stringify(r.data, null, 2));
}

// ---- Calendar placeholders (calendar.js, signed 7 Dec 2026) ------------------------------
function calLine(s) {
  if (!s) return "";
  if (!s.connected) return s.needsReconnect ? t("cal_reconnect") : t("cal_not");
  if (!s.enabled || !s.horizonDays) return t("cal_offShort");
  const parts = [t("cal_d" + s.horizonDays)];
  if (s.lastSync && s.lastSync.at) parts.push(t("cal_last", { ago: ago(s.lastSync.at) }));
  return parts.join(" · ");
}
// One short line for the Settings row; the full problem and its fix are on the Calendar screen.
function calRowLine(s) {
  if (!s) return "";
  if (!s.connected) return calLine(s);
  const e = s.lastSync && s.lastSync.error;
  if (e) return t("cal_connected") + " · ⚠️ " + t(s.lastSync.errorCode === "api_off" ? "cal_apiOffShort" : "cal_errShort");
  return t("cal_connected") + " · " + calLine(s);
}
function calProblem(s) {
  const ls = s && s.lastSync;
  if (!s || !s.connected || !ls || !ls.error) return "";
  if (ls.errorCode === "api_off") return `<div class="box2" style="border-color:var(--warn,#e0a100)"><b>⚠️ ${esc(t("cal_apiOffT"))}</b>
      <p class="muted small" style="line-height:1.45;margin:6px 0 10px">${esc(t("cal_apiOff"))}</p>
      <button class="btn primary" style="width:100%" data-url="${esc(ls.fixUrl || "https://console.cloud.google.com/apis/library/calendar-json.googleapis.com")}">${esc(t("cal_apiOn"))}</button>
      <p class="muted small" style="line-height:1.45;margin:10px 0 0">${esc(t("cal_apiOffAfter"))}</p></div>`;
  return `<div class="box2"><b>⚠️ ${esc(t("cal_errT"))}</b><p class="muted small" style="line-height:1.45;margin:6px 0 0;overflow-wrap:anywhere">${linkify(ls.error)}</p></div>`;
}
function openCalendar() {
  openPush(t("calRow"), t("tab_settings"), async (host) => {
    const draw = async (s) => {
      s = s || await send({ cmd: "calStatus" }) || {};
      const fb = (!s.connected && !s.hasClient) ? (await send({ cmd: "fitbitStatus" }) || {}) : {};
      const on = s.enabled && s.horizonDays > 0;
      host.innerHTML = `<div class="box2"><div style="display:flex;align-items:center;gap:8px"><span class="dot ${s.connected ? "ok" : s.needsReconnect ? "bad" : ""}"></span><b>${esc(s.connected ? t("cal_connected") : s.needsReconnect ? t("cal_reconnect") : t("cal_not"))}</b></div>
          <div class="muted small" style="margin-top:6px;line-height:1.45">${esc(s.connected ? calLine(s) : t("cal_why"))}</div>
          ${s.connected ? `<div style="display:flex;gap:8px;margin-top:12px"><button class="btn primary" id="calSync">${esc(t("cal_sync"))}</button><button class="btn soft" id="calOff">${esc(t("cal_disconnect"))}</button></div>`
            : `${s.hasClient ? "" : `<p class="muted small" style="line-height:1.45;margin:10px 0 0">${esc(t("cal_needClient"))}</p>
               <div class="field"><label for="calId">${esc(t("fb_clientId"))}</label><input id="calId" autocomplete="off" value="${esc(s.clientId || fb.clientId || "")}"></div>
               <div class="field"><label for="calSecret">${esc(t("fb_secret"))}</label><input id="calSecret" type="password" autocomplete="off"></div>
               <p class="muted small" style="line-height:1.45;margin:8px 0 0">${esc(t("fb_redirect", { url: "\u2066" + (s.redirectUrl || "http://127.0.0.1:53682/") + "\u2069" }))}</p>`}
               <button class="btn primary" id="calConn" style="width:100%;margin-top:12px">${esc(s.needsReconnect ? t("fb_reconnectBtn") : t("cal_connect"))}</button>`}
        </div>
        ${calProblem(s)}
        ${s.connected ? `<div class="list">
          <button class="li" id="calOn" role="switch" aria-checked="${on}"><div class="grow"><div class="lbl">${esc(t("cal_on"))}</div><div class="why">${esc(t("cal_onWhy"))}</div></div><span class="switch ${on ? "on" : ""}"><span class="track"></span></span></button>
          <div class="li"><div class="grow"><label class="lbl" for="calAhead">${esc(t("cal_ahead"))}</label></div><select id="calAhead" ${on ? "" : "disabled"} style="min-height:40px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px">${[14, 28, 56].map(d => `<option value="${d}" ${(s.horizonDays || 14) === d ? "selected" : ""}>${esc(t("cal_d" + d))}</option>`).join("")}</select></div>
        </div>` : ""}
        <p class="muted small" style="line-height:1.45;margin:0 2px">${esc(t("cal_note"))}</p>`;
      const g = (id) => $("#" + id, host);
      host.querySelectorAll("[data-url]").forEach(b => { if (b.tagName !== "A") b.onclick = () => { if (K) K.openUrl(b.dataset.url); else window.open(b.dataset.url); }; });
      if (g("calConn")) g("calConn").onclick = async (e) => {
        busy(e.currentTarget);
        const r = await send({ cmd: "calConnect", clientId: g("calId") ? g("calId").value.trim() : "", clientSecret: g("calSecret") ? g("calSecret").value.trim() : "" });
        toast(r && r.ok ? t("cal_connected") : "⚠️ " + ((r && r.error) || t("failed")).replace(/https?:\/\/\S+/g, "").trim()); draw(r && r.status);
      };
      if (g("calOff")) g("calOff").onclick = async () => {
        if (!(await confirmSheet(t("cal_discQ"), t("cal_discB"), t("cal_disconnect"), true))) return;
        const r = await send({ cmd: "calDisconnect" }); draw(r && r.status);
      };
      if (g("calSync")) g("calSync").onclick = async (e) => { busy(e.currentTarget); const r = await send({ cmd: "calSyncNow" }); const ls = r && r.status && r.status.lastSync; toast(r && r.error ? "⚠️ " + t(ls && ls.errorCode === "api_off" ? "cal_apiOffShort" : "cal_errShort") : t("cal_synced")); draw(r && r.status); };
      if (g("calOn")) g("calOn").onclick = async () => { const r = await send({ cmd: "calSetOpts", enabled: !on, horizonDays: on ? undefined : (s.horizonDays || 14) }); draw(r && r.status); };
      if (g("calAhead")) g("calAhead").onchange = async () => { const r = await send({ cmd: "calSetOpts", horizonDays: +g("calAhead").value }); toast(t("saved")); draw(r && r.status); };
    };
    host.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
    draw();
  });
}

// Testers' beta builds (tester rollout, signed 8 Dec 2026): Fitbit and Calendar are hidden for now.
function isBeta() { return !!(S.app && S.app.channel === "beta"); }

// ---- Fitbit Air & health ----------------------------------------------------------------
function fbLine(s) {
  if (!s) return "";
  if (!s.connected) return s.needsReconnect ? t("fb_reconnect") : "";
  const parts = [t("fb_connected")];
  if (s.lastSync && s.lastSync.at) parts.push(t("fb_last", { ago: ago(s.lastSync.at), n: s.lastSync.added || 0 }));
  if (s.lastSync && s.lastSync.deferred) parts.push(t("fb_deferred", { n: s.lastSync.deferred }));
  if (s.lastSync && s.lastSync.error) parts.push("⚠️ " + s.lastSync.error);
  return parts.join(" · ");
}
function openFitbit() {
  const beta = isBeta();
  openPush(t(beta ? "healthRow" : "fitbitRow"), t("tab_settings"), async (host, layer) => {
    const draw = async (s) => {
      s = s || await send({ cmd: "fitbitStatus" }) || {};
      const body = (S.muscle && S.muscle.body) || {};
      // Beta (testers): Fitbit is hidden for now, signed 8 Dec 2026; age, body figure and map style stay.
      if (beta) s = { hrAge: s.hrAge, fittedMax: s.fittedMax };
      host.innerHTML = `${beta ? `<div class="note">${esc(t("fb_betaLater"))}</div>` : `<div class="box2"><div style="display:flex;align-items:center;gap:8px"><span class="dot ${s.connected ? "ok" : s.needsReconnect ? "bad" : ""}"></span><b>${esc(s.connected ? t("fb_connected") : s.needsReconnect ? t("fb_expired") : t("fb_not"))}</b></div>
          <div class="muted small" style="margin-top:6px;line-height:1.45;overflow-wrap:anywhere">${linkify(fbLine(s))}</div>
          ${s.connected ? `<div style="display:flex;gap:8px;margin-top:12px"><button class="btn primary" id="fbSync">${esc(t("fb_sync"))}</button><button class="btn soft" id="fbOff">${esc(t("fb_disconnect"))}</button></div>`
            : `<div class="field"><label for="fbId">${esc(t("fb_clientId"))}</label><input id="fbId" autocomplete="off" value="${esc(s.clientId || "")}"></div>
               <div class="field"><label for="fbSecret">${esc(t("fb_secret"))}</label><input id="fbSecret" type="password" autocomplete="off"></div>
               <button class="btn primary" id="fbConn" style="width:100%">${esc(s.needsReconnect ? t("fb_reconnectBtn") : t("fb_connect"))}</button>
               <p class="muted small" style="line-height:1.45;margin:10px 0 0">${esc(t("fb_redirect", { url: "\u2066" + (s.redirectUrl || "http://127.0.0.1:53682/") + "\u2069" }))}</p>`}
        </div>`}${beta ? "" : `
        ${s.connected ? `<div class="list">
          <button class="li" id="fbAuto" role="switch" aria-checked="${s.autoSync !== false}"><div class="grow"><div class="lbl">${esc(t("fb_auto"))}</div><div class="why">${esc(t("fb_autoWhy"))}</div></div><span class="switch ${s.autoSync !== false ? "on" : ""}"><span class="track"></span></span></button>
          <div class="li"><div class="grow"><label class="lbl" for="fbDur">${esc(t("fb_len"))}</label></div><select id="fbDur" style="min-height:40px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px">${[45, 50, 55, 60, 75, 90].map(m => `<option ${+(s.durationMin || 60) === m ? "selected" : ""}>${m}</option>`).join("")}</select></div>
          <div class="li"><div class="grow"><label class="lbl" for="fbSince">${esc(t("fb_since"))}</label><div class="why">${esc(t("fb_sinceWhy"))}</div></div><input id="fbSince" type="date" value="${esc(s.sinceDate || "")}" style="min-height:40px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px"></div>
        </div>` : ""}`}
        <div class="list">
          <div class="li"><div class="grow"><label class="lbl" for="hrAge">${esc(t("fb_age"))}</label><div class="why">${esc(s.fittedMax ? t("fb_fitted", { n: s.fittedMax }) : t("fb_ageWhy"))}</div></div><input id="hrAge" type="number" inputmode="numeric" min="10" max="99" value="${esc(s.hrAge || "")}" style="width:72px;min-height:40px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px"></div>
          <div class="li stack"><div class="grow"><label class="lbl" for="bodyPref">${esc(MusclePanel.t("body"))}</label><div class="why">${esc(t("bodyHintPhone"))}</div></div><select id="bodyPref" style="min-height:44px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px">${["auto", "male", "female", "neutral"].map(v => `<option value="${v}" ${(body.pref || "auto") === v ? "selected" : ""}>${esc(MusclePanel.t(v === "auto" ? "bodyAuto" : v))}</option>`).join("")}</select></div>
          <div class="li stack"><div class="grow"><label class="lbl" for="mapStyle">${esc(MusclePanel.t("mapStyle"))}</label><div class="why">${esc(MusclePanel.t("styleHint"))}</div></div><select id="mapStyle" style="min-height:44px;border:1px solid var(--line);border-radius:9px;background:var(--card);padding:0 8px">${["classic", "turn"].map(v => `<option value="${v}" ${((S.muscle && S.muscle.mapStyle) || "classic") === v ? "selected" : ""}>${esc(MusclePanel.t(v))}</option>`).join("")}</select></div>
        </div>
        ${beta ? "" : `<p class="muted small" style="line-height:1.45;margin:0 2px">${esc(t("fb_note"))}</p>`}`;
      const g = (id) => $("#" + id, host);
      if (g("fbConn")) g("fbConn").onclick = async (e) => { busy(e.currentTarget); const r = await send({ cmd: "fitbitConnect", clientId: g("fbId").value.trim(), clientSecret: g("fbSecret").value.trim() }); toast(r && r.ok ? t("fb_connected") : "⚠️ " + ((r && r.error) || t("failed"))); draw(r && r.status); };
      if (g("fbOff")) g("fbOff").onclick = async () => { const r = await send({ cmd: "fitbitDisconnect" }); draw(r && r.status); };
      if (g("fbSync")) g("fbSync").onclick = async (e) => { busy(e.currentTarget); const r = await send({ cmd: "fitbitSyncNow" }); toast(r && r.error ? "⚠️ " + r.error : t("fb_synced", { n: (r && r.added) || 0 })); draw(r && r.status); };
      const save = async () => { const r = await send({ cmd: "fitbitSetOpts", durationMin: +g("fbDur").value || 60, autoSync: g("fbAuto").classList.contains("on") || g("fbAuto").querySelector(".switch").classList.contains("on"), sinceDate: g("fbSince").value }); draw(r && r.status); };
      if (g("fbAuto")) g("fbAuto").onclick = () => { const sw = g("fbAuto").querySelector(".switch"); sw.classList.toggle("on"); save(); };
      if (g("fbDur")) g("fbDur").onchange = save;
      if (g("fbSince")) g("fbSince").onchange = save;
      g("hrAge").onchange = async () => { await send({ cmd: "setHrAge", age: +g("hrAge").value || null }); toast(t("saved")); };
      g("bodyPref").onchange = async () => { await send({ cmd: "setBodyPref", pref: g("bodyPref").value }); S.muscle = await send({ cmd: "getMuscleLessons" }); toast(t("saved")); };
      g("mapStyle").onchange = async () => { await send({ cmd: "setMapStyle", style: g("mapStyle").value }); S.muscle = await send({ cmd: "getMuscleLessons" }); toast(t("saved")); };
    };
    host.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
    draw();
  });
}

// ============================================================ boot
(async function boot() {
  try { S.app = K ? JSON.parse(K.appInfo()) : { build: 0, device: "browser" }; } catch (e) { S.app = {}; }
  window.__abChannel = S.app.channel || "test";   // read by the History frame
  if (S.app.animationsOff) document.documentElement.classList.add("no-motion");
  // Approved text size (×1.25), times the phone's Font size setting, capped so layouts hold.
  const fs = 1.25 * Math.min(1.5, Math.max(0.85, +S.app.fontScale || 1));
  document.documentElement.style.setProperty("--fs", fs.toFixed(3));
  S.view = ls.get("view", "agenda");
  if (CHROME && !ls.get("setupDone", 0)) ls.set("setupDone", Date.now());   // no phone settings in Chrome
  applyLang(guessLang());
  applyTheme("system");
  $("#app").innerHTML = `<div class="screen" style="display:grid;place-items:center"><span class="spin" style="width:28px;height:28px;color:var(--muted)"></span></div>`;
  let st = null;
  for (let i = 0; i < 40 && !st; i++) { st = await reloadState(); if (!st) await sleep(250); }
  if (!st) { $("#app").innerHTML = `<div class="empty">${esc(t("engineDown"))}</div>`; return; }
  if (!st.config.lang || !ls.get("langSet", false)) { ls.set("langSet", true); if (!st.config.lang || st.config.lang === "en") { const g = guessLang(); if (g !== "en") { await send({ cmd: "updateConfig", config: { lang: g } }); await reloadState(); } } }
  if (!(st.client && st.client.clientId)) { if (!ls.get("introSeen", 0) && !ls.get("setupDone", 0)) renderIntro(); else renderWelcome(); return; }
  if (!ls.get("setupDone", 0)) { renderSetupScreen(); return; }
  await startMain();
  // The popup sent us here for something a file dialog needs (it would close the popup).
  if (CHROME && window.AB_START === "import") { showTab("settings"); toast(t("fullImport")); }
  if (CHROME && window.AB_START === "feedback" && typeof openHelp === "function") { showTab("settings"); openHelp("form"); }
})();
