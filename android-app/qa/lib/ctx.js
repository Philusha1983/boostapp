/*
 * Auto-Book QA: what a device test case gets to work with.
 * Finders prefer the topmost control (a sheet or drill-in screen sits after
 * the page in the screen tree, and the page under it stays in the tree).
 */
"use strict";
const fs = require("fs"), path = require("path");
const A = require("./adb");

function makeCtx(outDir, log, caseId) {
  let nodes = [];
  const checks = [];
  let shotN = 0;
  const q = {
    A, t: A.t, tre: A.tre, checks, outDir,
    get nodes() { return nodes; },
    async dump() { nodes = await A.dump(); return nodes; },
    /** Bottom of the area a finger can reach above the tab bar. */
    navTop() { const tab = A.find(nodes, { label: A.t("tab_settings"), clickable: true }); return tab && tab.y1 > 1000 ? tab.y1 : A.screen().h - 120; },
    /** Top of the scrolling area on this screen (below the header, banners and Agenda | Month row). */
    topLimit() {
      const ov = q.overlay();
      const sc = !ov && (q.first({ id: "lessonsScroll" }) || q.first({ id: "hxScroll" }));
      return sc && sc.y1 > 0 ? sc.y1 + 10 : 300;
    },
    top(qr) { const all = A.findAll(nodes, qr); return all.length ? all[all.length - 1] : null; },
    first(qr) { return A.find(nodes, qr); },
    all(qr) { return A.findAll(nodes, qr); },
    has(qr) { return !!A.find(nodes, qr); },
    /** All visible text on screen, one line per control. */
    text() { return nodes.map(n => (n.text || n.desc || "").trim()).filter(Boolean).join("\n"); },
    inView(n) {
      if (!n || n.cy <= q.topLimit() || n.cy >= q.navTop() - 10) return false;
      const fab = q.first({ id: "fab" });
      return !(fab && n.id !== "fab" && n.cx >= fab.x1 && n.cx <= fab.x2 && n.cy >= fab.y1 - 20 && n.cy <= fab.y2 + 20);
    },
    /** Find (topmost), scroll it into reach, tap it. The safety guard runs on every tap. */
    async tap(qr, opts = {}) {
      await q.dump();
      let dir = 1, moves = 0, maxMoves = opts.scrolls == null ? 10 : opts.scrolls;
      for (;;) {
        const n = opts.firstMatch ? q.first(qr) : q.top(qr);
        if (n && (q.inView(n) || opts.anywhere)) { await A.tap(n, opts.settle || 1200); await q.dump(); return n; }
        if (moves >= maxMoves) break;
        if (n) dir = n.cy >= q.navTop() - 10 ? 1 : -1;
        else if (moves === Math.ceil(maxMoves / 2)) dir = -dir;      // not in the tree: look down first, then up
        if (dir > 0) await q.scrollDown(900); else await q.scrollUp(900, 3);
        moves++; await q.dump();
      }
      throw new Error("couldn't find " + describe(qr));
    },
    /** Drag inside the scrolling area of this screen (not on banners above it). */
    area() { return { y1: q.topLimit(), y2: q.navTop() }; },
    async scrollDown(settle) { await A.scrollDown(q.area(), settle); },
    async scrollUp(settle, times) { await A.scrollUp(q.area(), settle, times); },
    /** Scroll to the top in short drags (never a pull-to-refresh) until the screen stops moving. */
    async toTop() {
      let prev = null;
      for (let i = 0; i < 12; i++) {
        await q.scrollUp(500, 4); await q.dump();
        const key = q.nodes.filter(n => n.h > 0).slice(0, 60).map(n => n.text + n.y1).join("|");
        if (key === prev) return; prev = key;
      }
    },
    async back(settle) { await A.back(settle || 1100); return q.dump(); },
    async waitFor(qr, ms) { const r = await A.waitFor(qr, ms); nodes = r.nodes; return r.n; },
    /** Overlay open: anything drawn after the tab bar (sheets, drill-ins, tour). */
    overlay() {
      const i = nodes.map(n => n.text).lastIndexOf(A.t("tab_settings"));
      if (i < 0) return true;
      return nodes.slice(i + 1).some(n => (n.text || n.desc).trim() && n.w > 0 && !/toast/i.test(n.cls));
    },
    /** Back to My lessons with nothing open, from wherever the app is. */
    async home(opts = {}) {
      for (let i = 0; i < 8; i++) {
        if (!A.focused().includes(A.PKG + "/app.autobook.MainActivity")) { A.launch(); await A.sleep(3000); }
        await q.dump();
        // The first-run Phone setup screen: Continue only marks it done.
        const cont = q.top({ text: A.t("continue"), clickable: true });
        if (cont && q.has({ text: A.t("su_title") })) { await A.tap(cont, 2500); continue; }
        const onLessons = q.has({ id: "autoSw" });
        if (onLessons && !q.overlay()) {
          // My lessons always starts from the Agenda view.
          const ag = q.top({ text: A.t("agenda"), clickable: true });
          if (ag && !opts.keepView) { await A.tap(ag, 1000); await q.dump(); }
          return;
        }
        if (!q.overlay()) { const tab = q.top({ label: A.t("tab_lessons"), clickable: true }); if (tab) { await A.tap(tab, 1200); continue; } }
        await A.back(1000);
      }
      throw new Error("couldn't get back to My lessons");
    },
    async tab(key) { await q.tap({ label: A.t(key), clickable: true }, { anywhere: true, settle: 1800 }); },
    shot(name) {
      const f = path.join(outDir, (caseId ? caseId + "-" : "") + String(++shotN).padStart(2, "0") + "-" + name.replace(/[^\w.-]+/g, "_") + ".png");
      A.screenshot(f); q.lastShot = path.basename(f); return f;
    },
    check(ok, what, level = "fail", detail) {
      checks.push({ ok: !!ok, what, level, detail: detail == null ? "" : String(detail).slice(0, 400), shot: q.lastShot || null });
      log((ok ? "    ✓ " : level === "warn" ? "    ! " : "    ✗ ") + what + (ok || detail == null ? "" : " — " + String(detail).slice(0, 200)));
      return !!ok;
    },
    warn(ok, what, detail) { return q.check(ok, what, "warn", detail); },
    note(what) { checks.push({ ok: true, what, level: "note" }); log("    · " + what); },
  };
  return q;
}
function describe(qr) {
  if (typeof qr === "function") return "a matching control";
  return Object.entries(qr).map(([k, v]) => k + "=" + v).join(" ");
}
module.exports = { makeCtx };
