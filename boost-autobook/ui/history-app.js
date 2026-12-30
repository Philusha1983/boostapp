/*
 * Auto-Book for Android: the History tab.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Signed 3 Dec 2026 (plan "next steps", item 5, option A): two views.
 *  - Health (first): the extension's Health view, in a frame that is as tall as
 *    its content, so only the app's own list scrolls (no page-inside-a-page
 *    scrolling, which is where the scroll used to stick).
 *  - Stats: drawn here from the same saved history. The training story card, its
 *    period buttons and the tiles that follow the period are in story-ui.js
 *    (signed 23 Dec 2026); the charts below them keep their own fixed spans.
 * Share image, Export CSV, Refresh and Resync sit in one ⋯ menu.
 */
/* global S, LANG, LOCALE, t, esc, $, h, send, toast, logo, stack, syncBack, openSheet, ICON, busy, unbusy, K */
"use strict";

// Where the extension's own pages are: ../ext/ in the phone app, the folder's root in Chrome.
const EXT_BASE = window.AB_EXT_BASE || "../ext/";
const HX = { frame: null, fitObs: null, menu: null, checkedAt: 0 };

function renderHistory(p) {
  // Already built: keep the frame (and everything it shows) and just look
  // for new lessons, instead of loading the whole page again.
  if (HX.frame && p.contains(HX.frame)) { historyShown(p); return; }
  S.hview = S.hview || "health";
  p.innerHTML = `<header class="top"><div class="top-row"><div class="brand">${logo()}${esc(t("tab_history"))}</div>
      <button class="iconbtn hx-more" id="hxMore" aria-haspopup="menu" aria-label="${esc(t("h_more"))}">⋯</button></div></header>
    <div class="scroll" id="hxScroll"><div class="pad" style="padding-top:12px">
      <div class="hx-segwrap"><div class="seg hx-seg" role="tablist">
        <button role="tab" data-hv="health" class="${S.hview === "health" ? "on" : ""}">${esc(t("h_health"))}</button>
        <button role="tab" data-hv="stats" class="${S.hview === "stats" ? "on" : ""}">${esc(t("h_stats"))}</button>
        ${typeof renderWorkouts === "function" ? `<button role="tab" data-hv="workouts" class="${S.hview === "workouts" ? "on" : ""}">${esc(rp("h_tab"))}</button>` : ""}</div></div>
      <div id="hxHealth" ${S.hview === "health" ? "" : "hidden"}><iframe id="historyFrame" scrolling="no" title="${esc(t("h_health"))}" src="${EXT_BASE}history.html?phone=1&view=health&lang=${LANG}"></iframe></div>
      <div id="hxStats" ${S.hview === "stats" ? "" : "hidden"}></div>
      <div id="hxWorkouts" class="wx" ${S.hview === "workouts" ? "" : "hidden"}></div>
    </div></div>`;
  const f = HX.frame = $("#historyFrame", p);
  HX.checkedAt = Date.now();             // the frame checks for new lessons as it loads
  f.addEventListener("load", () => fitFrame(f));
  p.querySelectorAll("[data-hv]").forEach(b => b.addEventListener("click", () => setHView(p, b.dataset.hv)));
  $("#hxMore", p).addEventListener("click", (e) => { e.stopPropagation(); toggleHxMenu(p); });
  if (S.hview === "stats") renderStats(p);
  if (S.hview === "workouts") renderWorkouts($("#hxWorkouts", p));
}

// Each visit to History: saved lessons stay on screen; the page checks for new
// ones in the background (at most once a minute, so quick tab hopping and the
// app's own re-renders don't hit BoostApp again and again).
function historyShown(p) {
  if (S.hview === "stats") renderStats(p);
  if (S.hview === "workouts" && typeof renderWorkouts === "function") renderWorkouts($("#hxWorkouts", p));
  if (Date.now() - (HX.checkedAt || 0) < 60e3) return;
  const w = frameWin();
  if (w && typeof w.loadAndRender === "function") { HX.checkedAt = Date.now(); w.loadAndRender().then(syncStatsFromFrame).catch(() => {}); }
}
// The frame just fetched the newest history: Stats (and Month) use the same list.
function syncStatsFromFrame() {
  send({ cmd: "getHistory", cachedOnly: true }).then(r => {
    if (!r || !Array.isArray(r.records)) return;
    const changed = !S.history || r.records.length !== S.history.length;
    S.history = r.records;
    const p = HX.frame && HX.frame.closest(".tabpage");
    if (changed && p && S.hview === "stats" && S.tab === "history") renderStats(p);
  }).catch(() => {});
}

function setHView(p, v) {
  if (S.hview === v) return;
  const hv = ["health", "stats", "workouts"], dir = hv.indexOf(v) > hv.indexOf(S.hview) ? 1 : -1, from = Motion.rectOf($(".hx-seg button.on", p));
  S.hview = v;
  p.querySelectorAll("[data-hv]").forEach(b => b.classList.toggle("on", b.dataset.hv === v));
  $("#hxHealth", p).hidden = v !== "health";
  $("#hxStats", p).hidden = v !== "stats";
  if ($("#hxWorkouts", p)) $("#hxWorkouts", p).hidden = v !== "workouts";
  $("#hxScroll", p).scrollTop = 0;
  if (v === "stats") renderStats(p); else if (v === "workouts") renderWorkouts($("#hxWorkouts", p)); else if (HX.frame) fitFrame(HX.frame);
  Motion.pill(from, $(".hx-seg button.on", p)); Motion.shared([], [$("#hx" + v[0].toUpperCase() + v.slice(1), p)], dir);
}

// The frame takes the height of its page, so the app's list does the scrolling.
function fitFrame(f) {
  let doc; try { doc = f.contentDocument; } catch (e) { return; }
  if (!doc || !doc.documentElement) return;
  try {
    const st = doc.createElement("style");
    st.textContent = "html,body{overflow:hidden!important;height:auto!important;min-height:0!important}";
    doc.head.appendChild(st);
  } catch (e) {}
  const fit = () => {
    const el = doc.documentElement;
    const z = parseFloat(el.style.zoom) || 1;
    const main = doc.getElementById("app");
    // Newer WebViews report zoomed sizes from getBoundingClientRect, older ones don't.
    let hgt = Math.ceil(el.scrollHeight);
    if (main) { const r = main.getBoundingClientRect(); const zoomed = main.offsetHeight && r.height / main.offsetHeight > 1.05; hgt = Math.ceil(r.bottom * (zoomed ? 1 : z)) + 16; }
    if (hgt > 50 && Math.abs((parseFloat(f.style.height) || 0) - hgt) > 1) f.style.height = hgt + "px";
  };
  if (HX.fitObs) HX.fitObs.disconnect();
  HX.fitObs = new MutationObserver(() => requestAnimationFrame(fit));
  HX.fitObs.observe(doc.body, { childList: true, subtree: true, attributes: true, characterData: true });
  try { new (f.contentWindow.ResizeObserver)(() => fit()).observe(doc.body); } catch (e) {}
  fit(); setTimeout(fit, 300); setTimeout(fit, 1200);
}

function frameWin() { try { return HX.frame && HX.frame.contentWindow; } catch (e) { return null; } }

// ---- ⋯ menu ----------------------------------------------------------------
function closeHxMenu() { if (HX.menu) { HX.menu.remove(); HX.menu = null; document.removeEventListener("click", closeHxMenu); } }
function toggleHxMenu(p) {
  if (HX.menu) { closeHxMenu(); return; }
  const m = HX.menu = h(`<div class="hx-menu" role="menu">
    <button role="menuitem" data-m="dash">${esc(t("h_dash"))}</button>
    <button role="menuitem" data-m="share">${esc(t("h_share"))}</button>
    <button role="menuitem" data-m="csv">${esc(t("h_csv"))}</button>
    <button role="menuitem" data-m="refresh">${esc(t("refresh"))}</button>
    <button role="menuitem" data-m="resync">${esc(t("h_resync"))}</button></div>`);
  $("header.top", p).appendChild(m);
  m.addEventListener("click", (e) => {
    const b = e.target.closest("[data-m]"); if (!b) return;
    e.stopPropagation(); closeHxMenu(); hxAction(p, b.dataset.m);
  });
  setTimeout(() => document.addEventListener("click", closeHxMenu), 0);
}
async function hxAction(p, k) {
  const w = frameWin();
  // The extension's whole dashboard (punch card, badges, by class and teacher, Compare):
  // its own tab in Chrome, a full-screen layer on the phone (parity, signed 14 Dec 2026).
  if (k === "dash") { if (window.AB_PLATFORM === "chrome") openLink(chrome.runtime.getURL("history.html")); else openStoryLayer("dashboard"); return; }
  if (k === "csv") { if (w && w.exportCsvFile) w.exportCsvFile(); return; }
  if (k === "share") {
    const tpls = ["wrapped", "streak", "badges", "weekday"];
    const label = (v) => (w && w.t ? w.t("shareTpl_" + v) : v);
    const sh = openSheet(`<div class="sh-t"><b>${esc(t("h_share"))}</b></div><div class="list" style="margin-top:12px">${tpls.map(v => `<button class="li" data-tpl="${v}"><div class="grow"><div class="lbl">${esc(label(v))}</div></div>${ICON.chev}</button>`).join("")}</div>`);
    sh.body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tpl]"); if (!b) return;
      sh.close(); if (w && w.exportShareImage) w.exportShareImage(b.dataset.tpl);
    });
    return;
  }
  if (k === "refresh" || k === "resync") {
    toast(t(k === "refresh" ? "h_refreshing" : "h_resyncing"));
    if (k === "refresh" && w && typeof w.loadAndRender === "function") {
      HX.checkedAt = Date.now();
      await w.loadAndRender();             // saved lessons stay; new ones come in on top
      await syncStatsFromFrame();
    } else {
      const r = await send(k === "refresh" ? { cmd: "getHistory" } : { cmd: "getHistory", resetBackfill: true });
      S.history = (r && r.records) || S.history;
      try { if (w) w.location.reload(); } catch (e) {}
    }
    if (S.hview === "stats") renderStats(p);
    toast(t("historyReloaded"));
  }
}

// ---- The extension's own dashboard, full screen --------------------------------------
function openStoryLayer(view) {
  view = view === "dashboard" ? "dashboard" : "story";
  const el = h(`<div class="hx-story"><iframe title="${esc(t(view === "story" ? "h_story" : "h_dash"))}" src="${EXT_BASE}history.html?phone=1&view=${view}&lang=${LANG}"></iframe></div>`);
  document.body.appendChild(el);
  let closed = false;
  const layer = { kind: "story", el, close() { if (closed) return; closed = true; const i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); syncBack(); Motion.leave(layer); } };
  stack.push(layer); syncBack(); Motion.layerIn(layer, true);
  const f = $("iframe", el);
  f.addEventListener("load", () => {
    try {
      const w = f.contentWindow, orig = w.setView;
      // The story's Close and its last Next go back to the dashboard: here they close the layer.
      w.setView = function (v) { if (v === view || view === "dashboard") return orig.call(this, v); layer.close(); };
    } catch (e) {}
  });
}

// ---- Stats ---------------------------------------------------------------------------
function ymd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function monthName(ym, opts) { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 15).toLocaleDateString(LOCALE(), opts || { month: "long" }); }
function typeName(n) { try { return (window.ClassTypes && ClassTypes.canonical(n)) || n; } catch (e) { return n; } }

function statsData(records) {
  const now = new Date(), today = ymd(now);
  const att = records.filter(r => r.status === "attended" && r.date <= today);
  const inM = (r, m) => (r.date || "").slice(0, 7) === m;
  const count = (arr, key) => { const o = {}; arr.forEach(r => { const k = key(r); if (k) o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const recent = att.filter(r => r.date >= ymd(new Date(now.getFullYear(), now.getMonth() - 2, 1)));   // this month + 2 before
  const teachers = count(recent, r => r.teacher);
  const tod = [0, 0, 0];
  recent.forEach(r => { const hh = Number(String(r.time || "").slice(0, 2)); if (isNaN(hh)) return; tod[hh < 11 ? 0 : hh < 16 ? 1 : 2]++; });
  const wd = [0, 0, 0, 0, 0, 0, 0]; recent.forEach(r => { const d = new Date(r.date + "T12:00:00"); wd[d.getDay()]++; });
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 15); const m = ymd(d).slice(0, 7); months.push([m, att.filter(r => inM(r, m)).length]); }
  return { teachers, tod, wd, months };
}

function barRows(rows, max) {
  return rows.map(([n, v]) => `<div class="st-row"><span class="st-n">${esc(n)}</span><span class="st-bar"><i style="width:${max ? Math.round(v / max * 100) : 0}%"></i></span><span class="st-v">${v}</span></div>`).join("");
}

async function renderStats(p) {
  const box = $("#hxStats", p); if (!box) return;
  if (!S.history) { box.innerHTML = `<div class="box2 muted">${esc(t("loading"))}</div>`; await loadHistory(); if (S.hview !== "stats") return; }
  const recs = S.history || [];
  if (!recs.some(r => r.status === "attended")) { box.innerHTML = `<div class="box2"><div class="lbl">${esc(t("st_emptyT"))}</div><div class="muted small">${esc(t("st_emptyB"))}</div></div>`; return; }
  const seq = ++STY.seq, top = await storyStatsHtml();
  if (seq !== STY.seq) return;                       // a newer tap on a period button draws instead
  const D = statsData(recs);
  const wdNames = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 4 + i).toLocaleDateString(LOCALE(), { weekday: "short" }));
  const maxM = Math.max(1, ...D.months.map(m => m[1]));
  box.innerHTML = `${top}
    <div class="box2"><div class="lbl st-h">${esc(t("st_months"))}</div><div class="st-cols">${D.months.map(([m, v]) => `<div class="st-col"><span class="st-cv">${v}</span><i style="height:${Math.round(v / maxM * 100)}%"></i><span class="st-cl">${esc(monthName(m, { month: "short" }))}</span></div>`).join("")}</div></div>
    ${D.teachers.length ? `<div class="box2"><div class="lbl st-h">${esc(t("st_teachers"))}</div><div class="muted small st-sub">${esc(t("st_last3"))}</div>${barRows(D.teachers.slice(0, 6), D.teachers[0][1])}</div>` : ""}
    <div class="box2"><div class="lbl st-h">${esc(t("st_times"))}</div><div class="muted small st-sub">${esc(t("st_last3"))}</div>${barRows([[t("st_morning"), D.tod[0]], [t("st_midday"), D.tod[1]], [t("st_evening"), D.tod[2]]], Math.max(1, ...D.tod))}</div>
    <div class="box2"><div class="lbl st-h">${esc(t("st_days"))}</div><div class="muted small st-sub">${esc(t("st_last3"))}</div>${barRows(wdNames.map((n, i) => [n, D.wd[i]]), Math.max(1, ...D.wd))}</div>`;
  wireStoryStats(p, box);
}
