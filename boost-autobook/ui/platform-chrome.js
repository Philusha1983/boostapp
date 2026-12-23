/*
 * Auto-Book in Chrome: the phone app's screens (ui/), run by the extension.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * One set of screens for both (signed 14 Dec 2026). The screens talk to the
 * engine with chrome.runtime.sendMessage, which Chrome already has. What the
 * phone app does natively (window.AutoBookUi in the app: open a link, sign in,
 * save or pick a file, send screenshots) is done here the Chrome way.
 *
 * Two places the same page runs:
 *  - the toolbar popup (400 × 600, Chrome's limit), and
 *  - a tab ("full page", ⛶ in the header, or ?full=1), centred as a phone column
 *    (signed 14 Dec 2026, option A).
 * A file picker closes the popup in Chrome, so Import and screenshots open the
 * full page first.
 */
(function () {
  "use strict";
  const q = new URLSearchParams(location.search);
  // A popup has no tab of its own; anything else (a tab, ?full=1) is the full page.
  const FULL = q.get("full") === "1";
  window.AB_PLATFORM = "chrome";
  window.AB_EXT_BASE = "../";          // history.html etc. sit at the extension's root
  window.AB_FULL = FULL;
  window.AB_START = q.get("do") || "";  // full page opened for: import | feedback
  document.documentElement.classList.add(FULL ? "ab-full" : "ab-popup");

  // Popup: Chrome sizes it from the page, so give the page the popup's size.
  // Full page: the phone column, centred (sheets and the bar stay inside it).
  const st = document.createElement("style");
  st.textContent = FULL
    ? `html.ab-full body{background:var(--page-bg,var(--bg))}
       html.ab-full #app{left:50%;right:auto;width:min(480px,100vw);transform:translateX(-50%);border-inline:1px solid var(--line);box-shadow:0 0 40px rgba(0,0,0,.08)}
       html.ab-full .sheet,html.ab-full .sty,html.ab-full .scrim{left:50%;right:auto;width:min(480px,100vw);transform:translateX(-50%)}
       html.ab-full .sheet{animation:none}`
    : `html.ab-popup,html.ab-popup body{width:400px;height:600px}`;
  document.head.appendChild(st);

  const manifest = chrome.runtime.getManifest();
  const fullUrl = (extra) => chrome.runtime.getURL("ui/index.html?full=1" + (extra ? "&" + extra : ""));
  const openTab = (url) => { try { chrome.tabs.create({ url }); } catch (e) { window.open(url, "_blank"); } };

  // ---- files (full page only: a file dialog would close the popup) ----------------------
  function pickFiles(accept, multiple) {
    return new Promise((resolve) => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.accept = accept; inp.multiple = !!multiple; inp.style.display = "none";
      inp.onchange = () => { resolve(Array.from(inp.files || [])); inp.remove(); };
      inp.addEventListener("cancel", () => { resolve([]); inp.remove(); });
      document.body.appendChild(inp);
      inp.click();
    });
  }
  const readText = (f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => res(null); r.readAsText(f); });
  // A small thumbnail for the form (the file itself is sent as it is).
  function thumbOf(file) {
    return new Promise((res) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 240 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  const shots = new Map();   // id -> File, until sent or cleared

  window.AutoBookUi = {
    appInfo: () => JSON.stringify({ build: 0, version: manifest.version, device: "Chrome", channel: "chrome", beta: 0,
      // Laptop text size: the phone's ×1.25 would be too big in a 400 px popup.
      fontScale: 0.8, animationsOff: matchMedia("(prefers-reduced-motion: reduce)").matches }),
    openUrl: (u) => openTab(u),
    // Chrome signs in on BoostApp's own page; content.js picks up the session from there.
    signIn: () => openTab("https://app.boostapp.co.il/indexnew.php"),
    theme() {}, statusBarLight() {}, canGoBack() {},
    phoneSetup: () => JSON.stringify({ notifications: true, alarms: true, battery: true }),
    fix() {},
    installUpdate: (url) => openTab(url || "https://philusha1983.github.io/boostapp/"),
    openFull: (what) => { openTab(fullUrl(what ? "do=" + what : "")); if (!FULL) window.close(); },
    importFile: async () => {
      if (!FULL) { window.AutoBookUi.openFull("import"); return; }
      const [f] = await pickFiles(".json,application/json", false);
      if (window.__abImported) window.__abImported(f ? await readText(f) : null);
    },
    exportFile: (name, text) => {
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        if (window.__abExported) window.__abExported(true);
      } catch (e) { if (window.__abExported) window.__abExported(false); }
    },
    copyText: (text) => { try { navigator.clipboard.writeText(text); } catch (e) {} },
    takeInvite: () => "",
    takeOpenReview: () => { const k = q.get("review") || ""; if (k) { q.delete("review"); history.replaceState(null, "", "?" + q.toString()); } return k; },
    pickImages: async (max) => {
      if (!FULL) { window.AutoBookUi.openFull("feedback"); return; }
      const files = (await pickFiles("image/*", true)).slice(0, Math.max(0, max || 3));
      const out = [];
      for (const f of files) {
        const id = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        shots.set(id, f);
        out.push({ id, thumb: await thumbOf(f) });
      }
      if (window.__abPicked) window.__abPicked(out);
    },
    postReport: async (url, fieldsJson, fileField, idsJson) => {
      let ok = false;
      try {
        const fd = new FormData(), fields = JSON.parse(fieldsJson || "{}");
        Object.keys(fields).forEach(k => fd.append(k, fields[k]));
        JSON.parse(idsJson || "[]").forEach(id => { const f = shots.get(id); if (f) fd.append(fileField, f, f.name); });
        const r = await fetch(url, { method: "POST", body: fd, headers: { Accept: "application/json" } });
        ok = r.ok;
      } catch (e) { ok = false; }
      if (ok) shots.clear();
      if (window.__abPosted) window.__abPosted(ok);
    },
    clearShots: () => shots.clear()
  };

  // ---- events the phone app sends from Android ----------------------------------------
  // The engine saved something (a booking in the background, the hourly sync): redraw.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && window.__abEvent) window.__abEvent("changed", Object.keys(changes));
  });
  // Back to the page (the full page's tab, after signing in on BoostApp): refresh.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && window.__abEvent) window.__abEvent("resume");
  });
  // Escape closes the sheet on top, like the phone's back gesture.
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && window.__abBack && window.__abBack()) e.preventDefault();
  });
})();
