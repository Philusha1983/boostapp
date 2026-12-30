/*
 * Auto-Book: motion between screens and for items that open and close.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * One rule: things open from where you tapped and go back there. Every call is
 * a no-op when animations are off on the phone, and the screen underneath is
 * always already in its final state, so a skipped or interrupted animation can
 * never leave the app in a half state.
 * Style "B Connected", picked by Philip 30 Dec 2026.
 */
"use strict";
const Motion = (() => {
  const EASE = "cubic-bezier(.2,.8,.2,1)", IN = "cubic-bezier(.4,0,.6,1)";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const on = () => !still.matches && !document.documentElement.classList.contains("no-motion") && !!Element.prototype.animate;
  const rtl = () => (document.documentElement.dir === "rtl" ? -1 : 1);
  const run = (el, frames, d, o) => { try { return el.animate(frames, Object.assign({ duration: d, easing: EASE }, o)); } catch (e) { return null; } };

  // ---- what was tapped last -------------------------------------------------
  const ITEM = ".card, .dayl .row, .cell, .names button, .st-tile, .st-two > button, .li, .st-tli, .lrow, .fab, .rvf, button";
  let tap = null;
  addEventListener("click", (e) => {
    const el = e.target.closest && e.target.closest(ITEM); if (!el) return;
    // A button inside an Agenda card or a list row belongs to that card or row.
    const it = el.closest(".card, .dayl .row, .lrow, .rvf") || el;
    tap = { el: it, back: !!e.target.closest(".back"), at: performance.now() };
  }, true);
  const tapped = () => (tap && performance.now() - tap.at < 900 && tap.el.isConnected ? tap : null);
  const sig = (el) => el.dataset.k || el.id || el.dataset.d || el.textContent.trim().slice(0, 60);
  // The same item after the list was drawn again.
  function again(o) {
    if (o.el.isConnected) return o.el;
    const all = [...document.getElementsByClassName(o.cls)].filter(x => sig(x) === o.sig);
    return all[0] || null;
  }
  const seen = (r) => r.width > 0 && r.bottom > 8 && r.top < innerHeight - 8;

  // ---- a layer grows out of the tapped item, and folds back into it -----------
  function frames(el, from, full) {
    const R = el.getBoundingClientRect(), C = from.getBoundingClientRect();
    if (!seen(C)) return null;
    if (el.classList.contains("pcard")) {               // participant: the face becomes the photo
      const i = from.querySelector(".ini"), f = (i || from).getBoundingClientRect(), k = f.width / R.width;
      return { small: { transformOrigin: "0 0", transform: `translate(${f.left - R.left}px, ${f.top - R.top}px) scale(${k})`, clipPath: `inset(0 0 ${Math.max(0, R.height - R.width)}px 0 round ${R.width / 2}px)` },
        big: { transformOrigin: "0 0", transform: "none", clipPath: "inset(0 0 0 0 round 22px)" }, C, R, face: true };
    }
    const rad = getComputedStyle(from).borderTopLeftRadius || "12px";
    return { small: { transform: `translateY(${C.top - R.top}px)`, clipPath: `inset(0 ${Math.max(0, R.right - C.right)}px ${Math.max(0, R.height - C.height)}px ${Math.max(0, C.left - R.left)}px round ${rad})` },
      big: { transform: "none", clipPath: full ? "inset(0 0 -80px 0 round 0px)" : "inset(-24px 0 -80px 0 round 22px)" }, C, R };
  }
  function ghost(from, C, over) {
    const g = from.cloneNode(true); g.removeAttribute("id"); g.setAttribute("aria-hidden", "true");
    const cs = getComputedStyle(from);
    Object.assign(g.style, { position: "fixed", left: C.left + "px", top: C.top + "px", right: "auto", bottom: "auto", width: C.width + "px", height: C.height + "px", margin: 0, zIndex: (parseInt(getComputedStyle(over).zIndex, 10) || 40) + 1, pointerEvents: "none", opacity: 1, animation: "none", transition: "none" });
    if (cs.backgroundColor === "rgba(0, 0, 0, 0)") g.style.background = "var(--card)";
    // Inside a copy of its parent's classes, so .dayl .row, .names button and the like keep their look.
    const box = document.createElement("div"); box.className = (from.parentElement ? from.parentElement.className : "") + " mo-ghost";
    box.style.cssText = `position:static;padding:0;margin:0;border:0;height:0;display:block`; box.appendChild(g);
    document.body.appendChild(box);
    return { g, end: () => box.remove() };
  }
  function layerIn(layer, full) {
    const el = layer.el, tp = tapped();
    if (!on()) return;
    el.style.animation = "none";
    // Wait for the caller to finish filling the layer (same task), then start before the first paint.
    layer.fresh = true;
    queueMicrotask(() => {
      layer.fresh = false;
      if (!el.isConnected) return;
      if (!full) watchHeight(layer);
      const f = tp && frames(el, tp.el, full);
      if (!f) {
        if (full) run(el, [{ transform: `translateX(${100 * rtl()}%)` }, { transform: "none" }], 300);
        else if (el.classList.contains("pcard")) run(el, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], 220);
        else run(el, [{ transform: "translateY(100%)" }, { transform: "none" }], 290);
        return;
      }
      layer.from = { el: tp.el, cls: tp.el.classList[0] || "btn", sig: sig(tp.el) };
      const d = (f.face ? 340 : 330);
      layer.a = run(el, [f.small, f.big], d);
      if (f.face) { const b = el.querySelector(".pc-b"); if (b) run(b, [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], d); }
      else {
        const inner = full ? [...el.children] : [el.querySelector(".sh-body")];
        inner.forEach(x => run(x, [{ opacity: 0 }, { opacity: 0, offset: .12 }, { opacity: 1, offset: .55 }, { opacity: 1 }], d, { easing: "linear" }));
        const g = ghost(tp.el, f.C, el);
        const a = run(g.g, [{ transform: "none", opacity: 1 }, { opacity: 0, offset: .4 }, { transform: `translateY(${f.R.top - f.C.top}px)`, opacity: 0 }], d);
        if (a) a.onfinish = a.oncancel = g.end; else g.end();
      }
      if (!tp.el.closest("nav")) { const face = f.face && tp.el.querySelector(".ini"); layer.hid = face || tp.el; layer.hid.style.opacity = "0"; }
    });
  }
  // Returns how long the layer needs before it can be removed.
  function layerOut(layer, full, wait) {
    const el = layer.el; if (!on()) { show(layer); return wait; }
    if (layer.ro) layer.ro.disconnect();
    if (layer.hAnim) layer.hAnim.cancel();
    if (!full) run(el.previousElementSibling, [{ opacity: 1 }, { opacity: 0 }], 230, { fill: "forwards", easing: "linear" });
    const cur = el.style.getPropertyValue(full ? "--back" : "--drag") || "0px";
    const to = layer.from && !layer.flung && again(layer.from);
    if (layer.a) layer.a.cancel();
    const f = to && frames(el, to, full);
    el.style.animation = "none";
    const start = full ? `translateX(${cur})` : `translateY(${cur})`;
    if (!f) {
      show(layer, true);
      const d = (full ? 240 : 210);
      if (el.classList.contains("pcard")) run(el, [{ opacity: 1, transform: start }, { opacity: 0, transform: start + " scale(.96)" }], d, { easing: IN, fill: "forwards" });
      else run(el, [{ transform: start }, { transform: full ? `translateX(${100 * rtl()}%)` : "translateY(calc(100% + 40px))" }], d, { easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" });
      return d;
    }
    const d = (f.face ? 260 : 270);
    if (to !== layer.hid && !f.face) { show(layer); layer.hid = to; }
    if (!f.face) { layer.hid = to; to.style.opacity = "0"; }
    run(el, [Object.assign({}, f.big, { transform: start }), f.small], d, { easing: "cubic-bezier(.3,0,.1,1)", fill: "forwards" });
    if (!f.face) {
      const inner = full ? [...el.children] : [el.querySelector(".sh-body")];
      inner.forEach(x => run(x, [{ opacity: 1 }, { opacity: 0, offset: .6 }, { opacity: 0 }], d, { easing: "linear", fill: "forwards" }));
      const g = ghost(to, f.C, el); g.g.style.opacity = 0;
      const a = run(g.g, [{ transform: `translateY(${f.R.top - f.C.top}px)`, opacity: 0 }, { opacity: 0, offset: .5 }, { transform: "none", opacity: 1 }], d, { easing: "cubic-bezier(.3,0,.1,1)", fill: "forwards" });
      setTimeout(g.end, d + 20);
    }
    setTimeout(() => show(layer), d);
    return d;
  }
  // Close for full-screen layers that draw themselves (gym view, monthly story, dashboard).
  function leave(layer) {
    const el = layer.el, cur = el.style.transform.match(/translateX\(([-\d.]+)px\)/);
    if (!on()) { show(layer); el.remove(); return; }
    el.style.setProperty("--back", (cur ? cur[1] : 0) + "px"); el.style.transform = ""; el.style.pointerEvents = "none";
    setTimeout(() => el.remove(), layerOut(layer, true, 0));
  }
  function show(layer, fade) {
    const x = layer.hid; if (!x) return; layer.hid = null; x.style.opacity = "";
    if (fade) run(x, [{ opacity: 0 }, { opacity: 1 }], 200);
  }

  // ---- a sheet follows its content's height (plan arrives, next page, a group opens)
  function watchHeight(layer) {
    const el = layer.el; if (!window.ResizeObserver || el.classList.contains("pcard")) return;
    let last = el.offsetHeight;
    layer.ro = new ResizeObserver(() => {
      if (!el.isConnected) return;
      const now = layer.hAnim && layer.hAnim.playState === "running" ? el.offsetHeight : last;
      if (layer.hAnim) { layer.hAnim.cancel(); layer.hAnim = null; }
      const h = el.offsetHeight; last = h;
      if (folding || !on() || Math.abs(h - now) < 6) return;
      layer.hAnim = run(el, [{ height: now + "px" }, { height: h + "px" }], 260);
    });
    layer.ro.observe(layer.body);
  }
  // Going deeper inside a sheet: the old page leaves the way the new one comes in.
  function pageOut(layer) {
    if (!on() || layer.fresh || !layer.body.firstChild) return null;
    const el = layer.el, body = layer.body, tp = tapped();
    const dir = (tp && tp.back ? -1 : 1) * rtl();
    const box = document.createElement("div"); box.setAttribute("aria-hidden", "true");
    const w = body.clientWidth, top = body.offsetTop - el.scrollTop;
    box.style.cssText = `position:absolute;pointer-events:none;left:${body.offsetLeft}px;top:${top}px;width:${w}px;`;
    while (body.firstChild) box.appendChild(body.firstChild);
    return () => {
      el.appendChild(box);
      const a = run(box, [{ transform: "none", opacity: 1 }, { opacity: 0, offset: .5 }, { transform: `translateX(${-60 * dir}px)`, opacity: 0 }], 260);
      if (a) a.onfinish = a.oncancel = () => box.remove(); else box.remove();
      run(body, [{ transform: `translateX(${60 * dir}px)`, opacity: 0 }, { opacity: 0, offset: .15 }, { transform: "none", opacity: 1 }], 300);
    };
  }

  // ---- tabs, Agenda/Month, the pill under the chosen one ---------------------------
  const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
  function pill(from, to) {
    if (!on() || !from || !to) return;
    const R = to.getBoundingClientRect(); if (!from.width || !R.width) return;
    const cs = getComputedStyle(to), p = document.createElement("i");
    p.style.cssText = `position:fixed;left:${R.left}px;top:${R.top}px;width:${R.width}px;height:${R.height}px;border-radius:${cs.borderTopLeftRadius};background:${cs.backgroundColor};pointer-events:none;z-index:0`;
    to.parentElement.insertBefore(p, to.parentElement.firstChild);
    const pos = getComputedStyle(to).position; if (pos === "static") to.style.position = "relative";
    to.style.transition = "none"; to.style.backgroundColor = "transparent";
    const a = run(p, [{ transform: `translate(${from.left - R.left}px, ${from.top - R.top}px) scaleX(${from.width / R.width})`, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], 280);
    const end = () => { p.remove(); to.style.backgroundColor = ""; to.style.position = ""; requestAnimationFrame(() => { to.style.transition = ""; }); };
    if (a) a.onfinish = a.oncancel = end; else end();
  }
  const parts = (page) => [...page.children].flatMap(x => x.tagName === "HEADER" ? [...x.children].filter(c => !c.classList.contains("ssn-fx")) : [x]);
  // dir 1 = the new page is further along (comes from the end side), -1 = back.
  function shared(oldEls, newEls, dir) {
    if (!on()) return;
    const x = 40 * dir * rtl();
    oldEls.forEach(el => run(el, [{ transform: "none", opacity: 1 }, { transform: `translateX(${-x}px)`, opacity: 0 }], 100, { easing: IN, fill: "forwards" }));
    newEls.forEach(el => run(el, [{ transform: `translateX(${x}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 250, { delay: (oldEls.length ? 85 : 0), fill: "backwards" }));
  }
  let shown = null;                                      // the tab that must end up on screen
  const settle = (page) => { parts(page).forEach(e => e.getAnimations().forEach(a => a.cancel())); page.style.pointerEvents = ""; page.style.zIndex = ""; };
  function tab(oldPage, page, dir) {
    if (!on() || !oldPage) return;
    shown = page; settle(page);                          // it may still be on its way out from the last tap
    oldPage.hidden = false; oldPage.style.pointerEvents = "none"; oldPage.style.zIndex = 1;
    shared(parts(oldPage), parts(page), dir);
    setTimeout(() => { if (oldPage !== shown) { settle(oldPage); oldPage.hidden = true; } }, 112);
  }
  // The lessons under the month grid after another day is tapped.
  function rowsIn(box, dir) {
    if (!on()) return;
    [...box.children].forEach((el, i) => run(el, [{ transform: `translateX(${28 * dir * rtl()}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 230, { delay: (i * 30), fill: "backwards" }));
  }

  // ---- open and close in place ----------------------------------------------------
  let folding = 0;
  function fold(el, open, done) {
    if (!on()) { el.hidden = !open; if (done) done(); return; }
    if (el.mo) el.mo.cancel();
    el.hidden = false; folding++;
    const h = el.offsetHeight; el.style.overflow = "hidden";
    const kids = [...el.children].slice(0, 12);
    if (open) kids.forEach((k, i) => run(k, [{ transform: "translateY(-8px)", opacity: 0 }, { transform: "none", opacity: 1 }], 200, { delay: (30 + i * 22), fill: "backwards" }));
    const shut = { height: "0px", paddingTop: 0, paddingBottom: 0, opacity: open ? 1 : 0 }, full = { height: h + "px", opacity: 1 };
    const a = el.mo = run(el, open ? [shut, full] : [full, shut], open ? 260 : 200);
    let ended = false;
    const end = () => { if (ended) return; ended = true; folding--; if (el.mo === a) { el.style.overflow = ""; el.mo = null; el.hidden = !open; if (done) done(); } };
    if (a) { a.onfinish = end; a.oncancel = end; } else end();
  }
  // New content in an open item: its height moves to the new size instead of jumping.
  function grow(el, draw) {
    const h0 = el.mo ? el.getBoundingClientRect().height : el.offsetHeight;
    draw(); if (!on() || el.hidden) return;
    if (el.mo) { el.mo.oncancel = null; el.mo.onfinish = null; el.mo.cancel(); folding--; }
    const h = el.offsetHeight; el.style.overflow = "hidden"; folding++;
    const a = el.mo = run(el, [{ height: h0 + "px" }, { height: h + "px" }], 260);
    const end = () => { folding--; if (el.mo === a) { el.style.overflow = ""; el.mo = null; } };
    if (a) { a.onfinish = end; a.oncancel = end; } else end();
  }
  // Rows added to or taken out of a list (no wrapper around them).
  function rows(list, open, done) {
    list = [...list]; if (!on() || !list.length) { if (done) done(); return; }
    let left = list.length; folding++;
    list.forEach((el) => {
      const h = el.offsetHeight, a0 = { height: "0px", minHeight: "0px", paddingTop: 0, paddingBottom: 0, opacity: 0 }, a1 = { height: h + "px", opacity: 1 }; el.style.overflow = "hidden";
      const a = run(el, open ? [a0, a1] : [a1, a0], open ? 280 : 210, { fill: open ? "none" : "forwards" });
      const end = () => { el.style.overflow = ""; if (!--left) { folding--; if (done) done(); } };
      if (a) a.onfinish = end; else end();
    });
  }
  // The questions in Help: <details> with a moving height.
  addEventListener("click", (e) => {
    const s = e.target.closest && e.target.closest("details > summary"); if (!s || !on()) return;
    const d = s.parentElement, body = s.nextElementSibling; if (!body) return;
    e.preventDefault();
    if (d.open && !body.mo) fold(body, false, () => { d.open = false; body.hidden = false; }); else { d.open = true; fold(body, true); }
  });

  // ---- a list drawn again: items slide to their new place --------------------------
  function keep(root, sel) {
    if (!on() || !root) return null;
    const was = new Map(); root.querySelectorAll(sel).forEach(el => { const r = el.getBoundingClientRect(); if (seen(r)) was.set(sig(el), r.top); });
    return (now) => {
      if (!was.size) return;
      now.querySelectorAll(sel).forEach(el => {
        const r = el.getBoundingClientRect(); if (!seen(r)) return;
        const y = was.get(sig(el));
        if (y == null) run(el, [{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], 240);
        else if (Math.abs(y - r.top) > 1) run(el, [{ transform: `translateY(${y - r.top}px)` }, { transform: "none" }], 280);
      });
    };
  }
  return { on, layerIn, layerOut, pageOut, pill, rectOf, tab, shared, rowsIn, fold, grow, rows, keep, show, leave };
})();
