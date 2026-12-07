/*
 * Auto-Book - automatic registration for BoostApp group lessons.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 */
// The two Invite screens, drawn the same in the extension (invite.html) and
// the Android app (a sheet). Each host passes:
//   send(msg) → Promise   the engine's {cmd} messages
//   lang                  the member's own app language (screen words)
//   share(kind, text, url) for the compose screen: "copy" | "native" | "wa" | "email"
// Needs invite.js (Invite) and invite-i18n.js (InviteWords).
(function (root) {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CSS = `
  .iv{display:flex;flex-direction:column;gap:12px}
  .iv .iv-studio{background:var(--chip-on);color:var(--chip-on-text);border-radius:12px;padding:10px 14px;font-weight:500}
  .iv .iv-studio.bad{background:var(--danger-bg);color:var(--danger-text)}
  .iv .iv-list{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:2px 14px}
  .iv .iv-row{display:flex;align-items:flex-start;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
  .iv .iv-row:last-child{border-bottom:0}
  .iv .iv-row input{width:20px;height:20px;margin-top:2px;accent-color:#00a87a;flex:none}
  .iv .iv-row .g{flex:1;min-width:0}
  .iv .iv-nm{font-weight:500;unicode-bidi:plaintext}
  .iv .iv-pill{display:inline-block;font-size:.85em;padding:2px 8px;border-radius:10px;margin-top:3px;background:var(--chip-on);color:var(--chip-on-text)}
  .iv .iv-pill.w{background:var(--warn-bg);color:var(--warn-text)}
  .iv .iv-pill.b{background:var(--danger-bg);color:var(--danger-text)}
  .iv .iv-chips{display:flex;flex-wrap:wrap;gap:6px}
  .iv .iv-chips button{border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:18px;padding:7px 12px;font:inherit;font-size:.9em;cursor:pointer;min-height:38px}
  .iv .iv-chips button[aria-pressed=true]{background:var(--chip-on);color:var(--chip-on-text);border-color:var(--accent);font-weight:500}
  .iv .iv-btn{display:block;width:100%;border:0;border-radius:24px;padding:12px;font:inherit;font-weight:600;cursor:pointer;min-height:46px;background:var(--accent);color:var(--accent-text);text-align:center}
  .iv .iv-btn.s{background:transparent;border:1px solid var(--line);color:var(--text);font-weight:500}
  .iv .iv-btn:disabled{opacity:.5;cursor:default}
  .iv .iv-btns{display:flex;gap:8px;flex-wrap:wrap}.iv .iv-btns .iv-btn{flex:1 1 120px;width:auto}
  .iv .iv-note{font-size:.85em;color:var(--muted)}
  .iv .iv-warn{background:var(--warn-bg);color:var(--warn-text);border-radius:12px;padding:10px 14px;font-size:.9em}
  .iv label.iv-l{display:block;font-size:.9em;color:var(--muted);margin-bottom:4px}
  .iv input.iv-in{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px;font:inherit;font-size:16px;background:var(--card);color:var(--text)}
  .iv textarea{width:100%;min-height:180px;border:1px dashed var(--line);border-radius:12px;padding:10px;font:inherit;font-size:.9em;background:var(--card);color:var(--text);resize:vertical;unicode-bidi:plaintext}
  .iv .iv-sect{font-size:.85em;color:var(--muted);font-weight:500;margin-top:4px}`;
  function style() {
    if (typeof document === "undefined" || document.getElementById("iv-css")) return;
    const s = document.createElement("style"); s.id = "iv-css"; s.textContent = CSS; document.head.appendChild(s);
  }
  // Studio time, in the reader's language: "Tue 8 Dec, 11:00".
  function when(ms, lang) {
    try { return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jerusalem" }).format(new Date(ms)); }
    catch (e) { return new Date(ms).toISOString().slice(0, 16).replace("T", " "); }
  }
  function statusPill(r, t, lang) {
    switch (r.status) {
      case "open": { const free = (r.capacity != null && r.registered != null) ? r.capacity - r.registered : null; return ["", free != null ? t("st_open", { n: free }) : t("st_open0")]; }
      case "full": return ["b", t("st_full")];
      case "wait": return ["w", r.openAt ? t("st_wait", { when: "\u2068" + when(r.openAt, lang) + "\u2069" }) : t("st_waitU")];
      case "mine": return ["", t("st_mine")];
      case "past": return ["b", t("st_past")];
      case "gone": return ["b", t("st_gone")];
      case "moved": return ["w", t("st_moved", { time: r.movedTo })];
      default: return ["", t("st_slot")];
    }
  }
  const pickable = (s) => s === "open" || s === "wait" || s === "moved" || s === "slot";

  // ---- receive ---------------------------------------------------------------
  // opts: { send, lang, link, onClose }
  async function receive(host, opts) {
    style();
    const t = InviteWords.words(opts.lang), lang = opts.lang;
    host.innerHTML = `<div class="iv"><p class="iv-note">${esc(t("checking"))}</p></div>`;
    const box = host.firstElementChild;
    const r = await opts.send({ cmd: "inviteCheck", link: opts.link }).catch(() => null);
    if (!r || !r.ok) { box.innerHTML = `<div class="iv-studio bad">${esc(t("broken"))}</div>`; return { ok: false }; }
    const p = r.p;
    const from = p.f ? t("fromNamed", { n: p.f }) : t("fromAnon");
    const lessonLine = (x) => Invite.dayLabel(x.date, lang) + " · " + x.time + " " + x.className;
    const weeklyLine = (x) => t("lpWeekly", { wd: Invite.weekdayLabel(x.weekday, lang) }) + " · " + x.time + " " + x.className;
    if (!r.sameStudio) {
      box.innerHTML = `<div class="iv-studio bad">${esc(p.s.n ? t("otherT", { s: p.s.n }) : t("otherAnon"))}</div>
        <p style="margin:0">${esc(t("otherB"))}</p>
        <div class="iv-list">${p.l.map(x => `<div class="iv-row"><div class="g"><div class="iv-nm">${esc(Invite.dayLabel(x[0], lang) + " · " + x[1] + " " + x[3])}</div></div></div>`).join("")}
          ${p.w.map(x => `<div class="iv-row"><div class="g"><div class="iv-nm">${esc(t("lpWeekly", { wd: Invite.weekdayLabel(x[0], lang) }) + " · " + x[1] + " " + x[3])}</div></div></div>`).join("")}</div>
        <p class="iv-note">${esc(t("otherNote"))}</p>
        <button class="iv-btn s" data-a="close">${esc(t("close"))}</button>`;
      box.querySelector("[data-a=close]").onclick = () => opts.onClose && opts.onClose();
      return { ok: true, sameStudio: false };
    }
    const rows = [...r.lessons.map((x, i) => ({ k: "l", i, x, label: lessonLine(x) })), ...r.weekly.map((x, i) => ({ k: "w", i, x, label: weeklyLine(x) }))];
    const any = rows.some(o => pickable(o.x.status));
    box.innerHTML = `<div class="iv-studio">${esc(p.s.n ? t("yourStudio", { s: p.s.n }) : t("yourStudioAnon"))}</div>
      <p style="margin:0">${esc(from)}</p>
      ${r.signedIn ? "" : `<div class="iv-warn">${esc(t("signin"))}</div>`}
      ${any ? `<div class="iv-sect">${esc(t("pick"))}</div>` : ""}
      <div class="iv-list">${rows.map((o, n) => { const [c, txt] = statusPill(o.x, t, lang); const ok = pickable(o.x.status);
        return `<label class="iv-row">${ok ? `<input type="checkbox" data-n="${n}" checked>` : `<input type="checkbox" disabled>`}<span class="g"><span class="iv-nm" style="display:block">${esc(o.label)}</span><span class="iv-pill ${c}">${esc(txt)}</span></span></label>`; }).join("")}</div>
      ${r.weekly.some(x => x.status === "slot") ? `<div class="iv-chips" role="group"><button data-ew="1" aria-pressed="true">${esc(t("everyWeek"))}</button><button data-ew="0" aria-pressed="false">${esc(t("nextOnly"))}</button></div>` : ""}
      ${any ? `<p class="iv-note">${esc(t("race"))}</p>` : `<p class="iv-note">${esc(t("nothing"))}</p>`}
      ${any ? `<button class="iv-btn" data-a="add"></button>` : ""}
      <button class="iv-btn s" data-a="close">${esc(t("close"))}</button>`;
    let everyWeek = true;
    const addBtn = box.querySelector("[data-a=add]");
    const chosen = () => [...box.querySelectorAll("input[data-n]")].filter(x => x.checked).map(x => rows[+x.dataset.n]);
    const sync = () => { if (!addBtn) return; const n = chosen().length; addBtn.textContent = t("add", { n }); addBtn.disabled = !n; };
    sync();
    box.addEventListener("change", sync);
    box.querySelectorAll("[data-ew]").forEach(b => b.onclick = () => { everyWeek = b.dataset.ew === "1"; box.querySelectorAll("[data-ew]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    box.querySelector("[data-a=close]").onclick = () => opts.onClose && opts.onClose();
    if (addBtn) addBtn.onclick = async () => {
      const c = chosen(); addBtn.disabled = true;
      const res = await opts.send({ cmd: "inviteAdd", link: opts.link, lessons: c.filter(o => o.k === "l").map(o => o.i), weekly: c.filter(o => o.k === "w").map(o => o.i), everyWeek }).catch(() => null);
      if (!res || !res.ok) { addBtn.disabled = false; box.insertAdjacentHTML("beforeend", `<div class="iv-studio bad">${esc(t("broken"))}</div>`); return; }
      const booked = res.results.filter(x => x.added && x.added.booked).length;
      const over = res.results.some(x => x.added && x.added.sameDayWarning);
      const tag = p.f ? t("withFriend", { n: p.f }) : t("withAnon");
      box.innerHTML = `<div class="iv-studio">${esc(t("added", { n: res.added }))}${booked ? " " + esc(t("addedBooked", { n: booked })) : ""}</div>
        <div class="iv-list">${res.results.map(x => `<div class="iv-row"><span class="g"><span class="iv-nm" style="display:block">${esc(x.date ? Invite.dayLabel(x.date, lang) + " · " + x.time + " " + x.className : t("lpWeekly", { wd: Invite.weekdayLabel(x.weekday, lang) }) + " · " + x.time + " " + x.className)}</span><span class="iv-pill" style="background:var(--iv-friend,#efe3ff);color:var(--iv-friend-text,#4b2a80)">${esc(tag)}</span></span></div>`).join("")}</div>
        ${over ? `<div class="iv-warn">${esc(t("dayLimit"))}</div>` : ""}
        <button class="iv-btn s" data-a="close">${esc(t("close"))}</button>`;
      box.querySelector("[data-a=close]").onclick = () => opts.onClose && opts.onClose(true);
      if (opts.onAdded) opts.onAdded(res);
    };
    return { ok: true, sameStudio: true };
  }

  // ---- compose -----------------------------------------------------------------
  // opts: { send, lang, share, lesson? {date,time,className,classId}, canNative }
  async function compose(host, opts) {
    style();
    const t = InviteWords.words(opts.lang);
    const [cand, def] = await Promise.all([opts.send({ cmd: "inviteCandidates" }), opts.send({ cmd: "inviteDefaults" })]);
    const S = { scope: opts.lesson ? "lesson" : "week", off: new Set(), name: (def && def.name) || "", mlang: (def && def.lang) || opts.lang, url: "", text: "" };
    const today = cand.today;
    const addD = (ds, n) => { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const pool = () => S.scope === "lesson" ? [opts.lesson] : S.scope === "slots" ? cand.weekly
      : cand.lessons.filter(x => x.date <= addD(today, S.scope === "week" ? 6 : 30));
    const key = (x) => x.date ? x.date + " " + x.time : "w" + x.weekday + " " + x.time;
    host.innerHTML = `<div class="iv"><p style="margin:0">${esc(t("sendLead"))}</p>
      <div class="iv-chips" data-g="scope">${(opts.lesson ? ["lesson"] : []).concat(["week", "month", "slots"]).map(k => `<button data-s="${k}">${esc(t("sc_" + k))}</button>`).join("")}</div>
      <div class="iv-list" data-g="list"></div>
      <div><label class="iv-l" for="ivName">${esc(t("name"))}</label><input class="iv-in" id="ivName" maxlength="40" autocomplete="off"><div class="iv-note">${esc(t("nameHint"))}</div></div>
      <div><div class="iv-l">${esc(t("msgLang"))}</div><div class="iv-chips" data-g="lang">${InviteWords.LANGS.map(l => `<button data-l="${l}">${esc(InviteWords.NAMES[l])}</button>`).join("")}</div></div>
      <div><label class="iv-l" for="ivText">${esc(t("preview"))}</label><textarea id="ivText" readonly></textarea></div>
      <div class="iv-btns">${opts.canNative ? `<button class="iv-btn" data-a="native">${esc(t("share"))}</button>` : ""}
        <button class="iv-btn ${opts.canNative ? "s" : ""}" data-a="copy">${esc(t("copy"))}</button>
        ${opts.canNative ? "" : `<button class="iv-btn s" data-a="wa">${esc(t("wa"))}</button><button class="iv-btn s" data-a="email">${esc(t("email"))}</button>`}</div></div>`;
    const box = host.firstElementChild;
    const $ = (s) => box.querySelector(s);
    $("#ivName").value = S.name;
    let seq = 0;
    async function remake() {
      const my = ++seq;
      const picked = pool().filter(x => x && !S.off.has(key(x)));
      const buttons = box.querySelectorAll("[data-a]");
      if (!picked.length) { S.text = ""; $("#ivText").value = ""; buttons.forEach(b => b.disabled = true); return; }
      const msg = { cmd: "inviteMake", name: S.name, lang: S.mlang };
      if (S.scope === "slots") msg.weekly = picked; else msg.lessons = picked;
      const r = await opts.send(msg);
      if (my !== seq || !r || !r.ok) return;
      S.url = r.url; S.text = r.text; $("#ivText").value = r.text;
      $("#ivText").dir = InviteWords.rtl(S.mlang) ? "rtl" : "ltr";
      buttons.forEach(b => b.disabled = false);
    }
    function drawList() {
      box.querySelectorAll("[data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === S.scope));
      box.querySelectorAll("[data-l]").forEach(b => b.setAttribute("aria-pressed", b.dataset.l === S.mlang));
      const L = pool().filter(Boolean);
      $("[data-g=list]").innerHTML = L.length ? L.map(x => `<label class="iv-row"><input type="checkbox" data-k="${esc(key(x))}" ${S.off.has(key(x)) ? "" : "checked"}><span class="g"><span class="iv-nm">${esc(
        x.date ? Invite.dayLabel(x.date, opts.lang) + " · " + x.time + " " + x.className : t("lpWeekly", { wd: Invite.weekdayLabel(x.weekday, opts.lang) }) + " · " + x.time + " " + x.className)}</span></span></label>`).join("")
        : `<p class="iv-note">${esc(t("none"))}</p>`;
      remake();
    }
    box.addEventListener("click", e => {
      const s = e.target.closest("[data-s]"); if (s) { S.scope = s.dataset.s; S.off.clear(); drawList(); return; }
      const l = e.target.closest("[data-l]"); if (l) { S.mlang = l.dataset.l; drawList(); return; }
      const a = e.target.closest("[data-a]"); if (a && S.text) opts.share(a.dataset.a, S.text, S.url, t("emailSubj"), a, t("copied"));
    });
    box.addEventListener("change", e => { const k = e.target.dataset && e.target.dataset.k; if (k) { e.target.checked ? S.off.delete(k) : S.off.add(k); remake(); } });
    $("#ivName").addEventListener("input", e => { S.name = e.target.value; remake(); });
    drawList();
  }

  const api = { receive, compose };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.InviteUI = api;
})(typeof self !== "undefined" ? self : this);
