/*
 * Auto-Book for Android: chrome.* for the extension's background code.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * The engine page loads the extension's own background.js, plans.js, fitbit.js
 * and classtypes.js unchanged. This file stands in for the parts of the Chrome
 * extension API they use, backed by the Kotlin side (window.AutoBookEngine):
 *   storage.local  -> one JSON file on the phone (same bsab_* keys and shapes)
 *   storage.session-> memory
 *   alarms         -> Android jobs (the Kotlin side decides when they run)
 *   tabs/scripting -> hidden WebViews on app.boostapp.co.il
 *   notifications  -> Android notifications
 *   cookies        -> Android's WebView cookie store
 *   identity       -> system browser + a loopback redirect (Fitbit sign-in)
 * The page itself is served at https://app.boostapp.co.il/__autobook/engine/,
 * so the extension's same-site fetches to BoostApp carry the session cookie
 * exactly as they do in Chrome.
 */
(function () {
  "use strict";
  const K = window.AutoBookEngine;          // Kotlin bridge (synchronous calls)
  window.AB_PLATFORM = "phone";             // ui-engine.js / review-engine.js run on both platforms
  if (!K) { console.error("[Auto-Book] no engine bridge"); return; }
  const parse = (s, d) => { try { return s == null || s === "" ? d : JSON.parse(s); } catch (e) { return d; } };
  const clone = (v) => v === undefined ? undefined : JSON.parse(JSON.stringify(v));

  // ---- callbacks the Kotlin side resolves later ------------------------------
  let seq = 0;
  const pending = new Map();
  function later(start) {
    const id = "c" + (++seq);
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      try { start(id); } catch (e) { pending.delete(id); reject(e); }
    });
  }
  window.__abResolve = function (id, json) {
    const p = pending.get(id); if (!p) return;
    pending.delete(id);
    const v = parse(json, null);
    if (v && v.__error) p.reject(new Error(v.__error)); else p.resolve(v);
  };

  // ---- events ------------------------------------------------------------------
  function evt() {
    const ls = [];
    return {
      addListener(f) { if (typeof f === "function" && !ls.includes(f)) ls.push(f); },
      removeListener(f) { const i = ls.indexOf(f); if (i >= 0) ls.splice(i, 1); },
      hasListener(f) { return ls.includes(f); },
      _ls: ls
    };
  }

  // ---- storage -------------------------------------------------------------------
  // The whole store lives in memory here and every write goes straight to the
  // phone's file, so reads are instant and nothing is lost if the app is killed.
  const LOCAL = parse(K.storageAll(), {}) || {};
  const SESSION = {};
  function pick(area, keys) {
    if (keys == null) return clone(area);
    if (typeof keys === "string") keys = [keys];
    const out = {};
    if (Array.isArray(keys)) { keys.forEach(k => { if (k in area) out[k] = clone(area[k]); }); return out; }
    Object.keys(keys).forEach(k => { out[k] = (k in area) ? clone(area[k]) : clone(keys[k]); });
    return out;
  }
  // Tell the app which keys changed (debounced), so a screen that is open can
  // redraw: a booking made by the alarm in the background must show at once.
  let changedKeys = new Set(), changedTimer = null;
  function changed(keys) {
    keys.forEach(k => changedKeys.add(k));
    if (changedTimer) return;
    changedTimer = setTimeout(() => {
      changedTimer = null;
      const ks = Array.from(changedKeys); changedKeys = new Set();
      try { if (K.storageChanged) K.storageChanged(JSON.stringify(ks)); } catch (e) {}
    }, 400);
  }
  function area(store, persist) {
    return {
      get(keys, cb) { const r = pick(store, keys); if (cb) { cb(r); return; } return Promise.resolve(r); },
      set(obj, cb) {
        const patch = {};
        Object.keys(obj || {}).forEach(k => { if (obj[k] !== undefined) { store[k] = clone(obj[k]); patch[k] = store[k]; } });
        if (persist) { K.storageSet(JSON.stringify(patch)); changed(Object.keys(patch)); }
        if (cb) { cb(); return; } return Promise.resolve();
      },
      remove(keys, cb) {
        const ks = typeof keys === "string" ? [keys] : (keys || []);
        ks.forEach(k => { delete store[k]; });
        if (persist) { K.storageRemove(JSON.stringify(ks)); changed(ks); }
        if (cb) { cb(); return; } return Promise.resolve();
      },
      clear(cb) {
        Object.keys(store).forEach(k => delete store[k]);
        if (persist) { K.storageClear(); changed(["*"]); }
        if (cb) { cb(); return; } return Promise.resolve();
      },
      getBytesInUse() { return Promise.resolve(JSON.stringify(store).length); }
    };
  }
  // The UI can change storage too (Import, Sign out): reload from the file.
  window.__abReloadStorage = function () {
    const fresh = parse(K.storageAll(), {}) || {};
    Object.keys(LOCAL).forEach(k => delete LOCAL[k]);
    Object.assign(LOCAL, fresh);
  };

  // ---- runtime + messaging ---------------------------------------------------------
  const MANIFEST = parse(K.manifest(), { version: "0.0.0" });
  const onMessage = evt(), onInstalled = evt(), onStartup = evt();
  // Phone-only commands (phone-engine.js) are tried before the extension's own.
  const phoneHandlers = {};
  function deliver(msg, sender) {
    return new Promise((resolve) => {
      let done = false;
      const respond = (v) => { if (done) return; done = true; resolve(v === undefined ? null : v); };
      const h = msg && phoneHandlers[msg.cmd];
      if (h) {
        Promise.resolve().then(() => h(msg, sender)).then(respond, (e) => respond({ error: String(e && e.message || e) }));
        return;
      }
      let async = false;
      for (const l of onMessage._ls.slice()) {
        try { if (l(msg, sender || {}, respond) === true) async = true; } catch (e) { console.error(e); }
        if (done) break;
      }
      if (!async && !done) respond(null);
    });
  }
  // Kotlin -> engine: a message from the phone UI or from a hidden BoostApp page.
  window.__abDispatch = function (id, msgJson, senderJson) {
    deliver(parse(msgJson, {}), parse(senderJson, {})).then(
      (r) => K.reply(id, JSON.stringify(r === undefined ? null : r)),
      (e) => K.reply(id, JSON.stringify({ error: String(e) })));
  };

  // ---- alarms -----------------------------------------------------------------------
  const onAlarm = evt();
  const alarms = {
    create(name, info) {
      if (typeof name === "object") { info = name; name = ""; }
      info = info || {};
      const now = Date.now();
      const when = info.when != null ? Number(info.when)
        : now + (Number(info.delayInMinutes != null ? info.delayInMinutes : (info.periodInMinutes || 0)) * 60000);
      K.alarmCreate(String(name || ""), when, Number(info.periodInMinutes || 0));
      return Promise.resolve();
    },
    get(name, cb) { const a = parse(K.alarmsAll(), []).find(x => x.name === name); if (cb) cb(a); return Promise.resolve(a); },
    getAll(cb) { const a = parse(K.alarmsAll(), []); if (cb) cb(a); return Promise.resolve(a); },
    clear(name, cb) { const r = K.alarmClear(String(name || "")); if (cb) cb(r); return Promise.resolve(r); },
    clearAll(cb) { const r = K.alarmClearAll(); if (cb) cb(r); return Promise.resolve(r); },
    onAlarm
  };
  // Kotlin -> engine: an alarm is due. Resolves when every listener is done, so
  // the Android job can stay alive exactly as long as the work takes.
  window.__abFireAlarm = function (id, alarmJson) {
    const a = parse(alarmJson, {});
    Promise.all(onAlarm._ls.map(l => { try { return Promise.resolve(l(a)); } catch (e) { return Promise.resolve(); } }))
      .catch(e => console.error("[Auto-Book] alarm", a.name, e))
      .finally(() => K.reply(id, "null"));
  };

  // ---- tabs + scripting (hidden BoostApp pages) ------------------------------------
  const onUpdated = evt(), onRemoved = evt();
  window.__abTabEvent = function (kind, tabId, infoJson) {
    const info = parse(infoJson, {});
    if (kind === "updated") onUpdated._ls.slice().forEach(l => { try { l(tabId, info, Object.assign({ id: tabId }, info)); } catch (e) {} });
    if (kind === "removed") onRemoved._ls.slice().forEach(l => { try { l(tabId, {}); } catch (e) {} });
  };
  const tabs = {
    create(opts) {
      const t = parse(K.tabCreate(String((opts && opts.url) || ""), !!(opts && opts.active)), null);
      return t ? Promise.resolve(t) : Promise.reject(new Error("could not open the page"));
    },
    get(id) { const t = parse(K.tabGet(Number(id)), null); return t ? Promise.resolve(t) : Promise.reject(new Error("no tab " + id)); },
    query(q) {
      let all = parse(K.tabsAll(), []);
      const pat = q && q.url;
      if (pat) {
        const pats = Array.isArray(pat) ? pat : [pat];
        const rx = pats.map(p => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"));
        all = all.filter(t => rx.some(r => r.test(t.url || "")));
      }
      return Promise.resolve(all);
    },
    remove(id) { (Array.isArray(id) ? id : [id]).forEach(i => K.tabRemove(Number(i))); return Promise.resolve(); },
    update(id, props) { if (props && props.url) K.tabNavigate(Number(id), String(props.url)); return tabs.get(id); },
    onUpdated, onRemoved
  };
  const scripting = {
    // Same result shape as Chrome: [{ result }] or [{ error }].
    executeScript(o) {
      const tabId = o && o.target && o.target.tabId;
      const src = o && o.func ? o.func.toString() : null;
      if (!src) return Promise.reject(new Error("only func injection is supported"));
      return later(id => K.tabExec(Number(tabId), id, src, JSON.stringify(o.args || [])))
        .then(r => [r || { result: null }]);
    }
  };

  // ---- the rest ------------------------------------------------------------------------
  const notifications = {
    create(id, opts, cb) {
      if (typeof id === "object") { cb = opts; opts = id; id = ""; }
      const nid = K.notify(String(id || ""), String((opts && opts.title) || ""), String((opts && opts.message) || ""));
      if (typeof cb === "function") cb(nid);
      return Promise.resolve(nid);
    },
    clear(id) { K.notifyClear(String(id || "")); return Promise.resolve(true); },
    onClicked: evt(), onButtonClicked: evt(), onClosed: evt()
  };
  const cookies = {
    get(d) {
      const v = K.cookieGet(String(d.url || ""), String(d.name || ""));
      return Promise.resolve(v == null || v === "" ? null : { name: d.name, value: v, domain: "app.boostapp.co.il" });
    }
  };
  const REDIRECT = K.oauthRedirect();
  const identity = {
    getRedirectURL(path) { return REDIRECT + (path ? String(path).replace(/^\//, "") : ""); },
    launchWebAuthFlow(o) {
      return later(id => K.authFlow(id, String(o.url || ""), !!o.interactive)).then(r => {
        if (!r || !r.url) throw new Error((r && r.error) || "The sign-in was cancelled.");
        return r.url;
      });
    }
  };
  const noop = () => Promise.resolve();
  const action = { setBadgeText: noop, setBadgeBackgroundColor: noop, setTitle: noop, setIcon: noop };

  window.chrome = {
    runtime: {
      id: "autobook-android",
      lastError: undefined,
      getManifest: () => clone(MANIFEST),
      getURL: (p) => location.origin + "/__autobook/ext/" + String(p || "").replace(/^\//, ""),
      sendMessage: (msg, cb) => { const p = deliver(msg, {}); if (cb) p.then(cb); return p; },
      onMessage, onInstalled, onStartup,
      // phone-engine.js registers its commands here
      _phone: phoneHandlers
    },
    storage: { local: area(LOCAL, true), session: area(SESSION, false), onChanged: evt() },
    alarms, tabs, scripting, notifications, cookies, identity, action
  };
  // background.js starts with importScripts(...): the engine page loads those
  // files with <script> tags first, so here it has nothing left to do.
  window.importScripts = function () {};
})();
