/*
 * Auto-Book for Android: chrome.* for the app's screens.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * The screens talk to the engine with the extension's own messages
 * (chrome.runtime.sendMessage({cmd: ...})). This file routes them through the
 * app (window.AutoBookUi). history.html runs in a frame of the main screen and
 * borrows the main screen's channel.
 */
(function () {
  "use strict";
  const inFrame = window.parent && window.parent !== window && window.parent.__abSend;
  let send;
  if (inFrame) {
    send = (msg) => window.parent.__abSend(msg);
    // History is the extension's page with its own pixel sizes: scale it as a
    // whole to the app's text size so it matches the other tabs.
    try {
      const fs = parseFloat(getComputedStyle(window.parent.document.documentElement).getPropertyValue("--fs"));
      if (fs > 0) document.documentElement.style.zoom = String(fs);
    } catch (e) {}
  } else {
    const K = window.AutoBookUi;
    let seq = 0;
    const waits = new Map();
    window.__abReply = function (id, json) {
      const f = waits.get(id); if (!f) return;
      waits.delete(id);
      let v = null; try { v = JSON.parse(json); } catch (e) {}
      f(v);
    };
    send = (msg) => new Promise((resolve) => {
      if (!K) { resolve(null); return; }
      const id = "u" + (++seq);
      waits.set(id, resolve);
      K.send(id, JSON.stringify(msg));
    });
    window.__abSend = send;
  }
  // A WebView can't follow <a download href="blob:…">. History's CSV export and
  // share image use exactly that, so hand the bytes to Android's save dialog.
  const host = inFrame ? window.parent : window;
  function saveLink(a) {
    if (!host.AutoBookUi || !a || !a.hasAttribute("download")) return false;
    const name = a.getAttribute("download") || "auto-book";
    fetch(a.href).then(r => r.blob()).then(b => new Promise((res) => {
      const fr = new FileReader(); fr.onload = () => res([(b.type || "").split(";")[0], String(fr.result).split(",")[1] || ""]); fr.readAsDataURL(b);
    })).then(([type, b64]) => {
      if (host.toast && host.t) host.__abExported = (ok) => host.toast(ok ? a.dataset.done || host.t("exportedToast") : host.t("exportCancelled"));
      host.AutoBookUi.saveFile(name, type || "", b64);
    }).catch(() => {});
    return true;
  }
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (!saveLink(this)) origClick.call(this); };
  document.addEventListener("click", (e) => {
    const a = e.target && e.target.closest && e.target.closest("a[download]");
    if (a && saveLink(a)) e.preventDefault();
  }, true);
  const evt = () => ({ addListener() {}, removeListener() {}, hasListener() { return false; } });
  const mem = {};
  window.chrome = {
    runtime: {
      id: "autobook-android",
      sendMessage(msg, cb) { const p = send(msg); if (typeof cb === "function") p.then(cb); return p; },
      getURL(p) { return location.origin + "/ext/" + String(p || "").replace(/^\//, ""); },
      getManifest() { return { version: "android" }; },
      onMessage: evt()
    },
    tabs: {
      create(o) {
        const url = (o && o.url) || "";
        const host = inFrame ? window.parent : window;
        if (host.AutoBookUi) host.AutoBookUi.openUrl(url); else window.open(url, "_blank");
        return Promise.resolve({ id: -1, url });
      }
    },
    storage: {
      local: {
        get(k) { return Promise.resolve(typeof k === "string" ? { [k]: mem[k] } : Object.assign({}, mem)); },
        set(o) { Object.assign(mem, o); return Promise.resolve(); }
      }
    }
  };
})();
