/*
 * Auto-Book - automatic registration for BoostApp group lessons.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 */
// invite.html: an invite someone sent you (#v1.… — the worker swapped the
// link's tab for this page), or ?send to share your own lessons.
"use strict";
(async () => {
  const send = (msg) => new Promise(res => chrome.runtime.sendMessage(msg, res));
  const { bsab_config } = await chrome.storage.local.get("bsab_config");
  const cfg = bsab_config || {};
  const lang = InviteWords.LANGS.includes(cfg.lang) ? cfg.lang : "en";
  const dark = cfg.theme === "dark" || (cfg.theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.lang = lang;
  document.documentElement.dir = InviteWords.rtl(lang) ? "rtl" : "ltr";
  const t = InviteWords.words(lang);
  const main = document.getElementById("main");
  const q = new URLSearchParams(location.search);
  const closeTab = () => window.close();
  if (q.has("send")) {
    document.getElementById("ttl").textContent = t("sendTitle");
    document.title = "Auto-Book · " + t("sendTitle");
    const lesson = q.get("d") ? { date: q.get("d"), time: q.get("t"), className: q.get("n") || "", classId: q.get("id") ? Number(q.get("id")) : null } : null;
    await InviteUI.compose(main, {
      send, lang, lesson, canNative: false,
      share: async (kind, text, url, subj, btn, copied) => {
        if (kind === "copy") {
          try { await navigator.clipboard.writeText(text); const was = btn.textContent; btn.textContent = copied; setTimeout(() => { btn.textContent = was; }, 1600); } catch (e) {}
        } else if (kind === "wa") chrome.tabs.create({ url: "https://wa.me/?text=" + encodeURIComponent(text) });
        else if (kind === "email") chrome.tabs.create({ url: "mailto:?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(text) });
      }
    });
  } else {
    document.getElementById("ttl").textContent = t("recvTitle");
    document.title = "Auto-Book · " + t("recvTitle");
    await InviteUI.receive(main, { send, lang, link: location.hash, onClose: closeTab });
  }
})();
